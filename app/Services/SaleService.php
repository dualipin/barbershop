<?php

namespace App\Services;

use App\Enums\AppointmentStatus;
use App\Enums\BarberAvailability;
use App\Enums\CashMovementDirection;
use App\Enums\CashMovementType;
use App\Enums\CashRegisterStatus;
use App\Enums\DiscountReason;
use App\Enums\DiscountStatus;
use App\Enums\InventoryMovementType;
use App\Enums\PaymentMethod;
use App\Enums\PricingTier;
use App\Enums\ProductType;
use App\Enums\PromotionType;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\Barber;
use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Models\Client;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\Sale;
use App\Models\SaleDiscount;
use App\Models\SaleItem;
use App\Models\SalePayment;
use App\Models\Service;
use App\Models\User;
use App\Notifications\BarberDiscountThresholdExceededNotification;
use App\Notifications\DiscountApprovalRequestedNotification;
use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

class SaleService
{
    public const UNDO_WINDOW_SECONDS = 300;

    public function __construct(
        private readonly SettingsService $settings,
        private readonly AuditLogService $auditLog,
        private readonly PromotionService $promotionService,
        private readonly ReviewService $reviewService,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function getQuickChargeConfig(): array
    {
        $salesByProduct = SaleItem::query()
            ->where('item_type', SaleItemType::Product)
            ->whereNotNull('product_id')
            ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid))
            ->selectRaw('product_id, SUM(quantity) as sold_qty')
            ->groupBy('product_id')
            ->pluck('sold_qty', 'product_id');

        $products = Product::query()
            ->where('type', ProductType::Retail)
            ->where('is_active', true)
            ->whereRaw('(stock - stock_reserved) > 0')
            ->get(['id', 'name', 'category', 'photo_path', 'price', 'stock', 'stock_reserved', 'unit'])
            ->sortByDesc(fn (Product $p): int => (int) ($salesByProduct[$p->id] ?? 0))
            ->values()
            ->map(static fn (Product $p): array => [
                'id' => $p->id,
                'name' => $p->name,
                'category' => $p->category,
                'photo_path' => $p->photo_path,
                'price' => (float) $p->price,
                'available_stock' => $p->availableStock(),
                'unit' => $p->unit,
                'sold_count' => (int) ($salesByProduct[$p->id] ?? 0),
            ])
            ->all();

        $today = CarbonImmutable::now()->toDateString();
        $activePromotions = Promotion::query()
            ->where('is_active', true)
            ->whereNull('coupon_code')
            ->whereDate('starts_at', '<=', $today)
            ->whereDate('ends_at', '>=', $today)
            ->where(function ($q): void {
                $q->whereNull('max_uses')->orWhereColumn('uses_count', '<', 'max_uses');
            })
            ->with('items')
            ->get()
            ->map(static fn (Promotion $promo): array => [
                'id' => $promo->id,
                'name' => $promo->name,
                'type' => $promo->type->value,
                'value' => (float) $promo->value,
                'applies_to_all' => $promo->applies_to_all,
                'service_ids' => $promo->items
                    ->where('promotable_type', Service::class)
                    ->pluck('promotable_id')
                    ->values()
                    ->all(),
                'product_ids' => $promo->items
                    ->where('promotable_type', Product::class)
                    ->pluck('promotable_id')
                    ->values()
                    ->all(),
            ])
            ->values()
            ->all();

        return [
            'products' => $products,
            'quick_discounts' => $this->settings->get('discounts.quick_options', [
                ['label' => '10%', 'type' => 'percentage', 'value' => 10],
                ['label' => '20%', 'type' => 'percentage', 'value' => 20],
                ['label' => '$20', 'type' => 'fixed', 'value' => 20],
                ['label' => '$50', 'type' => 'fixed', 'value' => 50],
            ]),
            'barber_max_percent' => (float) $this->settings->get('discounts.barber_max_percent', 20),
            'daily_alert_threshold' => (int) $this->settings->get('discounts.daily_alert_threshold', 3),
            'discount_reasons' => array_map(
                static fn (DiscountReason $r): array => ['value' => $r->value, 'label' => $r->label()],
                DiscountReason::cases(),
            ),
            'bank_clabe' => (string) $this->settings->get('store.bank_clabe', ''),
            'bank_qr_path' => (string) $this->settings->get('store.bank_qr_path', ''),
            'active_promotions' => $activePromotions,
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function createQuickCharge(array $payload, User $actor, bool $isAdmin = false): Sale
    {
        return DB::transaction(function () use ($payload, $actor, $isAdmin): Sale {
            $now = CarbonImmutable::now();
            $appointment = null;
            $barber = null;
            $client = null;

            if (! empty($payload['appointment_id'])) {
                /** @var Appointment $appointment */
                $appointment = Appointment::query()
                    ->with(['service', 'barber.user', 'client'])
                    ->lockForUpdate()
                    ->findOrFail((int) $payload['appointment_id']);

                if ($appointment->sale()->exists()) {
                    throw new DomainException('Esta cita ya cuenta con un cobro registrado.');
                }

                if (! $appointment->isActive() && $appointment->status !== AppointmentStatus::Completed) {
                    throw new DomainException('Esta cita no se puede cobrar en su estado actual.');
                }

                $barber = $appointment->barber;
                if (! $isAdmin && $actor->barber?->id !== $barber->id) {
                    throw new DomainException('No tienes permiso para cobrar citas de otro barbero.');
                }
                $client = $appointment->client;
            } else {
                if ($isAdmin) {
                    if (! empty($payload['barber_id'])) {
                        $barber = Barber::query()->with('user')->findOrFail((int) $payload['barber_id']);
                    }
                } else {
                    $barber = $actor->barber()->with('user')->firstOrFail();
                }

                if (! empty($payload['client_id'])) {
                    $client = Client::query()->findOrFail((int) $payload['client_id']);
                } elseif (filled($payload['new_client_name'] ?? null)) {
                    $cleanPhone = filled($payload['new_client_phone'] ?? null)
                        ? preg_replace('/\D+/', '', (string) $payload['new_client_phone'])
                        : null;
                    $client = Client::create([
                        'name' => trim((string) $payload['new_client_name']),
                        'phone' => $cleanPhone !== '' ? $cleanPhone : null,
                        'is_provisional' => true,
                    ]);
                }
            }

            $lines = [];
            $subtotal = 0.0;

            if ($appointment !== null) {
                $service = $appointment->service;
                $unitPrice = round((float) $appointment->quoted_price, 2);
                $promoDiscount = $this->resolveAutomaticPromotionDiscount($service, null, $unitPrice, $now);
                $lines[] = [
                    'item_type' => SaleItemType::Service,
                    'service_id' => $service->id,
                    'product_id' => null,
                    'barber_id' => $barber?->id,
                    'pricing_tier' => PricingTier::Appointment,
                    'item_name' => $service->name,
                    'quantity' => 1,
                    'unit_price' => $unitPrice,
                    'auto_discount' => $promoDiscount['amount'],
                    'promotion' => $promoDiscount['promotion'],
                    'commission_rate' => (float) ($barber?->commission_rate ?? 0),
                ];
                $subtotal += $unitPrice;
            } elseif (! empty($payload['service_id'])) {
                $service = Service::query()->findOrFail((int) $payload['service_id']);
                if ($barber === null) {
                    throw new DomainException('Selecciona el barbero que realizó el servicio.');
                }
                $unitPrice = round((float) $service->walk_in_price, 2);
                $promoDiscount = $this->resolveAutomaticPromotionDiscount($service, null, $unitPrice, $now);
                $lines[] = [
                    'item_type' => SaleItemType::Service,
                    'service_id' => $service->id,
                    'product_id' => null,
                    'barber_id' => $barber->id,
                    'pricing_tier' => PricingTier::WalkIn,
                    'item_name' => $service->name,
                    'quantity' => 1,
                    'unit_price' => $unitPrice,
                    'auto_discount' => $promoDiscount['amount'],
                    'promotion' => $promoDiscount['promotion'],
                    'commission_rate' => (float) $barber->commission_rate,
                ];
                $subtotal += $unitPrice;
            }

            $productRequests = is_array($payload['products'] ?? null) ? $payload['products'] : [];
            foreach ($productRequests as $prodInput) {
                $productId = (int) ($prodInput['product_id'] ?? 0);
                $qty = max(1, (int) ($prodInput['quantity'] ?? 1));
                if ($productId <= 0) {
                    continue;
                }

                /** @var Product $product */
                $product = Product::query()->lockForUpdate()->findOrFail($productId);
                if (! $product->is_active || $product->type !== ProductType::Retail) {
                    throw new DomainException("El producto {$product->name} no está disponible para venta.");
                }
                if ($product->availableStock() < $qty) {
                    throw new DomainException("Stock insuficiente para {$product->name} (disponible: {$product->availableStock()}).");
                }

                $unitPrice = round((float) $product->price, 2);
                $lineGross = round($unitPrice * $qty, 2);
                $promoDiscount = $this->resolveAutomaticPromotionDiscount(null, $product, $lineGross, $now);

                $lines[] = [
                    'item_type' => SaleItemType::Product,
                    'service_id' => null,
                    'product_id' => $product->id,
                    'barber_id' => $barber?->id,
                    'pricing_tier' => PricingTier::Retail,
                    'item_name' => $product->name,
                    'quantity' => $qty,
                    'unit_price' => $unitPrice,
                    'auto_discount' => $promoDiscount['amount'],
                    'promotion' => $promoDiscount['promotion'],
                    'commission_rate' => 0.0,
                ];
                $subtotal += $lineGross;
            }

            if (count($lines) === 0) {
                throw new DomainException('Debes seleccionar al menos un servicio o producto para cobrar.');
            }

            $subtotal = round($subtotal, 2);
            $autoDiscountTotal = round(array_sum(array_column($lines, 'auto_discount')), 2);

            // Optional coupon code
            $couponDiscountAmount = 0.0;
            $couponPromotion = null;
            if (filled($payload['coupon_code'] ?? null)) {
                $couponResult = $this->promotionService->validateCoupon(
                    (string) $payload['coupon_code'],
                    $lines,
                    $now,
                );
                $couponPromotion = $couponResult['promotion'];
                $couponDiscountAmount = $couponResult['discount_amount'];
            }

            $afterAutoSubtotal = max(0.0, round($subtotal - $autoDiscountTotal - $couponDiscountAmount, 2));

            // Manual discount
            $manualDiscountAmount = 0.0;
            $manualDiscountInput = $payload['discount'] ?? null;
            $exceedsBarberCap = false;
            $discountReason = null;
            $discountNote = null;

            if (is_array($manualDiscountInput) && (float) ($manualDiscountInput['value'] ?? 0) > 0) {
                $discType = (string) ($manualDiscountInput['type'] ?? 'percentage');
                $discValue = (float) $manualDiscountInput['value'];
                $reasonRaw = (string) ($manualDiscountInput['reason_type'] ?? '');
                $discountReason = DiscountReason::tryFrom($reasonRaw);
                if ($discountReason === null) {
                    throw new DomainException('Debes seleccionar un motivo válido para el descuento.');
                }
                $discountNote = filled($manualDiscountInput['reason_note'] ?? null)
                    ? trim((string) $manualDiscountInput['reason_note'])
                    : null;

                if ($discountReason === DiscountReason::Other && $discountNote === null) {
                    throw new DomainException('Debes escribir una nota breve cuando el motivo es "Otro".');
                }

                $manualDiscountAmount = $discType === 'percentage'
                    ? round($afterAutoSubtotal * (min(100.0, max(0.0, $discValue)) / 100), 2)
                    : round(min($afterAutoSubtotal, max(0.0, $discValue)), 2);

                $effectivePercent = $afterAutoSubtotal > 0
                    ? ($manualDiscountAmount / $afterAutoSubtotal) * 100
                    : 0.0;

                $barberMaxPercent = (float) $this->settings->get('discounts.barber_max_percent', 20);
                if (! $isAdmin && $effectivePercent > ($barberMaxPercent + 0.001)) {
                    $exceedsBarberCap = true;
                }
            }

            $totalDiscount = round($autoDiscountTotal + $couponDiscountAmount + $manualDiscountAmount, 2);
            $total = max(0.0, round($subtotal - $totalDiscount, 2));
            $tipAmount = round(max(0.0, (float) ($payload['tip_amount'] ?? 0)), 2);

            // Payments validation
            $leavePending = (bool) ($payload['leave_pending'] ?? false);
            $rawPayments = is_array($payload['payments'] ?? null) ? $payload['payments'] : [];
            $normalizedPayments = [];
            foreach ($rawPayments as $p) {
                $method = PaymentMethod::tryFrom((string) ($p['method'] ?? ''));
                if ($method === null) {
                    throw new DomainException('Método de pago no permitido. Solo se acepta Efectivo o Transferencia.');
                }
                $amount = round(max(0.0, (float) ($p['amount'] ?? 0)), 2);
                if ($amount > 0 || ($total === 0.0 && count($rawPayments) === 1)) {
                    $normalizedPayments[] = [
                        'method' => $method,
                        'amount' => $amount,
                        'reference' => filled($p['reference'] ?? null) ? trim((string) $p['reference']) : null,
                    ];
                }
            }

            if (! $isAdmin && count($normalizedPayments) > 1) {
                // Split payments require admin review -> leave pending
                $leavePending = true;
            }

            $saleStatus = SaleStatus::Paid;
            if ($exceedsBarberCap) {
                $saleStatus = SaleStatus::PendingDiscountApproval;
            } elseif ($leavePending || count($normalizedPayments) === 0) {
                $saleStatus = SaleStatus::PendingPayment;
            } else {
                $paidSum = round(array_sum(array_column($normalizedPayments, 'amount')), 2);
                if (abs($paidSum - $total) > 0.01) {
                    throw new DomainException('La suma de los pagos debe coincidir con el total a cobrar.');
                }
            }

            $openRegister = $saleStatus === SaleStatus::Paid
                ? CashRegister::query()->where('status', CashRegisterStatus::Open)->latest('opened_at')->first()
                : null;

            $sale = Sale::create([
                'receipt_number' => $this->generateReceiptNumber($now),
                'cash_register_id' => $openRegister?->id,
                'appointment_id' => $appointment?->id,
                'client_id' => $client?->id,
                'barber_id' => $barber?->id,
                'created_by_user_id' => $actor->id,
                'status' => $saleStatus,
                'subtotal' => $subtotal,
                'discount_total' => $totalDiscount,
                'tip_amount' => $tipAmount,
                'total' => $total,
                'paid_at' => $saleStatus === SaleStatus::Paid ? $now : null,
            ]);

            // Distribute manual discount proportionally across items
            $remainingManual = $manualDiscountAmount;
            $itemCount = count($lines);
            $createdItems = [];

            foreach ($lines as $idx => $line) {
                $gross = round($line['unit_price'] * $line['quantity'], 2);
                $afterAuto = max(0.0, round($gross - $line['auto_discount'], 2));
                $manualShare = 0.0;

                if ($manualDiscountAmount > 0 && $afterAutoSubtotal > 0) {
                    $manualShare = $idx === $itemCount - 1
                        ? min($afterAuto, round($remainingManual, 2))
                        : min($afterAuto, round($manualDiscountAmount * ($afterAuto / $afterAutoSubtotal), 2));
                    $remainingManual = round($remainingManual - $manualShare, 2);
                }

                $itemDiscount = round($line['auto_discount'] + $manualShare, 2);
                $lineTotal = max(0.0, round($gross - $itemDiscount, 2));
                $commissionAmount = $line['item_type'] === SaleItemType::Service
                    ? round($lineTotal * ($line['commission_rate'] / 100), 2)
                    : 0.0;

                $saleItem = SaleItem::create([
                    'sale_id' => $sale->id,
                    'item_type' => $line['item_type'],
                    'service_id' => $line['service_id'],
                    'product_id' => $line['product_id'],
                    'barber_id' => $line['barber_id'],
                    'pricing_tier' => $line['pricing_tier'],
                    'item_name' => $line['item_name'],
                    'quantity' => $line['quantity'],
                    'unit_price' => $line['unit_price'],
                    'discount_amount' => $itemDiscount,
                    'line_total' => $lineTotal,
                    'commission_rate' => $line['commission_rate'],
                    'commission_amount' => $commissionAmount,
                ]);
                $createdItems[] = [$saleItem, $line];

                if ($line['auto_discount'] > 0 && $line['promotion'] instanceof Promotion) {
                    $line['promotion']->increment('uses_count');
                    SaleDiscount::create([
                        'sale_id' => $sale->id,
                        'sale_item_id' => $saleItem->id,
                        'promotion_id' => $line['promotion']->id,
                        'coupon_code' => $line['promotion']->coupon_code,
                        'applied_by_user_id' => $actor->id,
                        'approved_by_user_id' => $actor->id,
                        'original_amount' => $gross,
                        'discount_amount' => $line['auto_discount'],
                        'reason_type' => DiscountReason::Promotion,
                        'reason_note' => $line['promotion']->name,
                        'status' => DiscountStatus::Applied,
                    ]);
                }
            }

            if ($couponDiscountAmount > 0 && $couponPromotion instanceof Promotion) {
                $couponPromotion->increment('uses_count');
                SaleDiscount::create([
                    'sale_id' => $sale->id,
                    'sale_item_id' => null,
                    'promotion_id' => $couponPromotion->id,
                    'coupon_code' => $couponPromotion->coupon_code,
                    'applied_by_user_id' => $actor->id,
                    'approved_by_user_id' => $actor->id,
                    'original_amount' => max(0.0, round($subtotal - $autoDiscountTotal, 2)),
                    'discount_amount' => $couponDiscountAmount,
                    'reason_type' => DiscountReason::Promotion,
                    'reason_note' => "Cupón {$couponPromotion->coupon_code}: {$couponPromotion->name}",
                    'status' => DiscountStatus::Applied,
                ]);
            }

            if ($manualDiscountAmount > 0 && $discountReason !== null) {
                $discountStatus = $exceedsBarberCap
                    ? DiscountStatus::PendingApproval
                    : DiscountStatus::Applied;

                $saleDiscount = SaleDiscount::create([
                    'sale_id' => $sale->id,
                    'sale_item_id' => null,
                    'applied_by_user_id' => $actor->id,
                    'approved_by_user_id' => $exceedsBarberCap ? null : $actor->id,
                    'original_amount' => $afterAutoSubtotal,
                    'discount_amount' => $manualDiscountAmount,
                    'reason_type' => $discountReason,
                    'reason_note' => $discountNote,
                    'status' => $discountStatus,
                ]);

                $this->auditLog->record(
                    action: $exceedsBarberCap ? 'discount.pending_approval' : 'discount.applied',
                    description: ($exceedsBarberCap ? 'Descuento sobre tope pendiente de autorización' : 'Descuento aplicado')
                        ." en {$sale->receipt_number}: -\${$manualDiscountAmount} ({$discountReason->label()}).",
                    auditable: $saleDiscount,
                    newValues: [
                        'sale_id' => $sale->id,
                        'barber_id' => $barber?->id,
                        'client_id' => $client?->id,
                        'original_amount' => $afterAutoSubtotal,
                        'discount_amount' => $manualDiscountAmount,
                        'reason_type' => $discountReason->value,
                        'reason_note' => $discountNote,
                        'status' => $discountStatus->value,
                    ],
                    actor: $actor,
                );

                if ($exceedsBarberCap) {
                    $this->notifyAdmins(new DiscountApprovalRequestedNotification($sale->load('barber.user'), $saleDiscount));
                }

                if (! $isAdmin && $barber !== null) {
                    $threshold = (int) $this->settings->get('discounts.daily_alert_threshold', 3);
                    $todayDiscountCount = SaleDiscount::query()
                        ->where('applied_by_user_id', $actor->id)
                        ->whereDate('created_at', $now->toDateString())
                        ->where('status', '!=', DiscountStatus::Rejected->value)
                        ->count();

                    if ($todayDiscountCount > $threshold) {
                        $this->notifyAdmins(new BarberDiscountThresholdExceededNotification($barber->load('user'), $todayDiscountCount, $threshold));
                        $this->auditLog->record(
                            action: 'discount.daily_threshold_exceeded',
                            description: "Alerta: {$actor->name} registró {$todayDiscountCount} descuentos hoy (umbral: {$threshold}).",
                            auditable: $barber,
                            newValues: ['today_count' => $todayDiscountCount, 'threshold' => $threshold],
                            actor: $actor,
                        );
                    }
                }
            }

            if ($saleStatus === SaleStatus::Paid) {
                $this->finalizePaymentsAndInventory($sale, $normalizedPayments, $openRegister, $actor, $now);
                $this->reviewService->requestReviewForSale($sale);
            }

            if ($appointment !== null) {
                $appointment->forceFill([
                    'status' => AppointmentStatus::Completed,
                    'active_slot_key' => null,
                    'started_at' => $appointment->started_at ?? $now,
                    'completed_at' => $now,
                ])->save();

                $barber?->forceFill(['availability_status' => BarberAvailability::Available])->save();
            }

            $this->auditLog->record(
                action: 'sale.created',
                description: "Cobro {$sale->receipt_number} registrado ({$saleStatus->label()}) por \${$total}"
                    .($tipAmount > 0 ? " + propina \${$tipAmount}" : '').'.',
                auditable: $sale,
                newValues: [
                    'status' => $saleStatus->value,
                    'subtotal' => $subtotal,
                    'discount_total' => $totalDiscount,
                    'tip_amount' => $tipAmount,
                    'total' => $total,
                    'cash_register_id' => $openRegister?->id,
                ],
                actor: $actor,
            );

            return $sale->fresh(['items', 'payments', 'discounts', 'client', 'barber.user']);
        });
    }

    public function undoSale(Sale $sale, User $actor): Sale
    {
        return DB::transaction(function () use ($sale, $actor): Sale {
            /** @var Sale $lockedSale */
            $lockedSale = Sale::query()
                ->with(['items', 'payments', 'appointment'])
                ->lockForUpdate()
                ->findOrFail($sale->id);

            $isAdmin = $actor->role === UserRole::Admin;
            if (! $isAdmin && $lockedSale->created_by_user_id !== $actor->id) {
                throw new DomainException('No tienes permiso para deshacer este cobro.');
            }

            if ($lockedSale->status === SaleStatus::Cancelled) {
                throw new DomainException('Este cobro ya fue cancelado.');
            }

            if (! $isAdmin) {
                if ($lockedSale->paid_at === null) {
                    throw new DomainException('Solo los cobros pagados pueden deshacerse desde aquí.');
                }

                $elapsed = $lockedSale->paid_at->diffInSeconds(CarbonImmutable::now());
                if ($elapsed > self::UNDO_WINDOW_SECONDS) {
                    throw new DomainException('El plazo de 5 minutos para deshacer expiró. Solicita al administrador editar o cancelar el movimiento.');
                }
            }

            $hasSettledItems = $lockedSale->items()->whereNotNull('settlement_id')->exists();
            if ($hasSettledItems || $lockedSale->tip_settlement_id !== null) {
                throw new DomainException('No se puede deshacer un cobro ya incluido en una liquidación.');
            }

            $this->reverseInventoryAndCash($lockedSale, $actor, 'Deshacer cobro dentro de ventana de 5 min', 'sale.undone');

            if ($lockedSale->appointment !== null) {
                $appt = $lockedSale->appointment;
                $appt->forceFill([
                    'status' => AppointmentStatus::InProgress,
                    'active_slot_key' => Appointment::buildActiveSlotKey($appt->barber_id, $appt->starts_at),
                    'completed_at' => null,
                ])->save();
            }

            return $lockedSale->fresh();
        });
    }

    public function cancelSale(Sale $sale, User $admin, string $reason): Sale
    {
        return DB::transaction(function () use ($sale, $admin, $reason): Sale {
            /** @var Sale $lockedSale */
            $lockedSale = Sale::query()
                ->with(['items', 'payments'])
                ->lockForUpdate()
                ->findOrFail($sale->id);

            if ($lockedSale->status === SaleStatus::Cancelled) {
                throw new DomainException('Este ticket ya está cancelado.');
            }

            if ($lockedSale->items()->whereNotNull('settlement_id')->exists() || $lockedSale->tip_settlement_id !== null) {
                throw new DomainException('No se puede cancelar una venta que ya fue liquidada.');
            }

            $this->reverseInventoryAndCash($lockedSale, $admin, trim($reason) ?: 'Cancelación administrativa', 'sale.cancelled');

            return $lockedSale->fresh();
        });
    }

    /**
     * @param  array<int, array{method: string, amount: float|string, reference?: string|null}>  $rawPayments
     */
    public function approveDiscountAndPay(Sale $sale, User $admin, array $rawPayments): Sale
    {
        return DB::transaction(function () use ($sale, $admin, $rawPayments): Sale {
            /** @var Sale $lockedSale */
            $lockedSale = Sale::query()->with(['items', 'discounts'])->lockForUpdate()->findOrFail($sale->id);

            if ($lockedSale->status !== SaleStatus::PendingDiscountApproval) {
                throw new DomainException('Esta venta no tiene un descuento pendiente de autorización.');
            }

            $now = CarbonImmutable::now();
            $payments = $this->parseAndValidatePayments($rawPayments, (float) $lockedSale->total);

            $lockedSale->discounts()
                ->where('status', DiscountStatus::PendingApproval)
                ->update([
                    'status' => DiscountStatus::Applied->value,
                    'approved_by_user_id' => $admin->id,
                ]);

            $openRegister = CashRegister::query()->where('status', CashRegisterStatus::Open)->latest('opened_at')->first();
            $lockedSale->forceFill([
                'status' => SaleStatus::Paid,
                'cash_register_id' => $openRegister?->id,
                'paid_at' => $now,
            ])->save();

            $this->finalizePaymentsAndInventory($lockedSale, $payments, $openRegister, $admin, $now);
            $this->reviewService->requestReviewForSale($lockedSale);

            $this->auditLog->record(
                action: 'discount.approved',
                description: "El administrador autorizó el descuento y cobró el ticket {$lockedSale->receipt_number}.",
                auditable: $lockedSale,
                newValues: ['status' => SaleStatus::Paid->value, 'total' => $lockedSale->total],
                actor: $admin,
            );

            return $lockedSale->fresh(['items', 'payments', 'discounts']);
        });
    }

    public function rejectDiscount(Sale $sale, User $admin, ?string $note = null): Sale
    {
        return DB::transaction(function () use ($sale, $admin, $note): Sale {
            /** @var Sale $lockedSale */
            $lockedSale = Sale::query()->with(['items', 'discounts'])->lockForUpdate()->findOrFail($sale->id);

            if ($lockedSale->status !== SaleStatus::PendingDiscountApproval) {
                throw new DomainException('Esta venta no tiene un descuento pendiente de autorización.');
            }

            $rejectedSum = (float) $lockedSale->discounts()
                ->where('status', DiscountStatus::PendingApproval)
                ->sum('discount_amount');

            $lockedSale->discounts()
                ->where('status', DiscountStatus::PendingApproval)
                ->update([
                    'status' => DiscountStatus::Rejected->value,
                    'approved_by_user_id' => $admin->id,
                    'reason_note' => filled($note) ? trim((string) $note) : null,
                ]);

            $appliedAutoDiscount = (float) $lockedSale->discounts()
                ->where('status', DiscountStatus::Applied)
                ->sum('discount_amount');

            // Reset item discounts to only applied promotions
            foreach ($lockedSale->items as $item) {
                $gross = round((float) $item->unit_price * $item->quantity, 2);
                $promoSum = (float) $lockedSale->discounts()
                    ->where('sale_item_id', $item->id)
                    ->where('status', DiscountStatus::Applied)
                    ->sum('discount_amount');
                $lineTotal = max(0.0, round($gross - $promoSum, 2));
                $commissionAmount = $item->item_type === SaleItemType::Service
                    ? round($lineTotal * ((float) $item->commission_rate / 100), 2)
                    : 0.0;

                $item->forceFill([
                    'discount_amount' => $promoSum,
                    'line_total' => $lineTotal,
                    'commission_amount' => $commissionAmount,
                ])->save();
            }

            $newTotal = max(0.0, round((float) $lockedSale->subtotal - $appliedAutoDiscount, 2));
            $lockedSale->forceFill([
                'discount_total' => $appliedAutoDiscount,
                'total' => $newTotal,
                'status' => SaleStatus::PendingPayment,
            ])->save();

            $this->auditLog->record(
                action: 'discount.rejected',
                description: "El administrador rechazó el descuento (\${$rejectedSum}) del ticket {$lockedSale->receipt_number}. Nuevo total: \${$newTotal}.",
                auditable: $lockedSale,
                newValues: ['status' => SaleStatus::PendingPayment->value, 'total' => $newTotal],
                actor: $admin,
            );

            return $lockedSale->fresh(['items', 'discounts']);
        });
    }

    /**
     * @param  array<int, array{method: string, amount: float|string, reference?: string|null}>  $rawPayments
     */
    public function settlePendingSale(Sale $sale, User $admin, array $rawPayments): Sale
    {
        return DB::transaction(function () use ($sale, $admin, $rawPayments): Sale {
            /** @var Sale $lockedSale */
            $lockedSale = Sale::query()->with(['items'])->lockForUpdate()->findOrFail($sale->id);

            if ($lockedSale->status !== SaleStatus::PendingPayment) {
                throw new DomainException('Solo se pueden cobrar ventas en estado pendiente de pago.');
            }

            $now = CarbonImmutable::now();
            $payments = $this->parseAndValidatePayments($rawPayments, (float) $lockedSale->total);
            $openRegister = CashRegister::query()->where('status', CashRegisterStatus::Open)->latest('opened_at')->first();

            $lockedSale->forceFill([
                'status' => SaleStatus::Paid,
                'cash_register_id' => $openRegister?->id,
                'paid_at' => $now,
            ])->save();

            $this->finalizePaymentsAndInventory($lockedSale, $payments, $openRegister, $admin, $now);
            $this->reviewService->requestReviewForSale($lockedSale);

            $this->auditLog->record(
                action: 'sale.settled',
                description: "Cobro pendiente {$lockedSale->receipt_number} liquidado por \${$lockedSale->total}.",
                auditable: $lockedSale,
                newValues: ['status' => SaleStatus::Paid->value],
                actor: $admin,
            );

            return $lockedSale->fresh(['items', 'payments']);
        });
    }

    /**
     * @param  array<int, array{method: PaymentMethod, amount: float, reference: string|null}>  $payments
     */
    private function finalizePaymentsAndInventory(
        Sale $sale,
        array $payments,
        ?CashRegister $openRegister,
        User $actor,
        CarbonImmutable $now,
    ): void {
        foreach ($payments as $index => $p) {
            $payment = SalePayment::create([
                'sale_id' => $sale->id,
                'method' => $p['method'],
                'amount' => $p['amount'],
                'reference' => $p['reference'],
                'paid_at' => $now,
            ]);

            if ($p['amount'] > 0) {
                CashMovement::create([
                    'cash_register_id' => $openRegister?->id,
                    'user_id' => $actor->id,
                    'type' => CashMovementType::SaleIncome,
                    'direction' => CashMovementDirection::In,
                    'payment_method' => $p['method'],
                    'amount' => $p['amount'],
                    'description' => "Venta {$sale->receipt_number}",
                    'reference_type' => SalePayment::class,
                    'reference_id' => $payment->id,
                    'occurred_at' => $now,
                    'created_at' => $now,
                ]);
            }

            if ($index === 0 && (float) $sale->tip_amount > 0) {
                CashMovement::create([
                    'cash_register_id' => $openRegister?->id,
                    'user_id' => $actor->id,
                    'type' => CashMovementType::TipIn,
                    'direction' => CashMovementDirection::In,
                    'payment_method' => $p['method'],
                    'amount' => (float) $sale->tip_amount,
                    'description' => "Propina {$sale->receipt_number}",
                    'reference_type' => Sale::class,
                    'reference_id' => $sale->id,
                    'occurred_at' => $now,
                    'created_at' => $now,
                ]);
            }
        }

        // Deduct retail product stock
        $sale->loadMissing('items');
        foreach ($sale->items as $item) {
            if ($item->item_type !== SaleItemType::Product || $item->product_id === null) {
                continue;
            }

            /** @var Product $product */
            $product = Product::query()->lockForUpdate()->findOrFail($item->product_id);
            if ($product->availableStock() < $item->quantity) {
                throw new DomainException("Stock insuficiente para {$product->name} (disponible: {$product->availableStock()}).");
            }

            $product->decrement('stock', $item->quantity);
            $product->refresh();

            InventoryMovement::create([
                'product_id' => $product->id,
                'user_id' => $actor->id,
                'type' => InventoryMovementType::SaleDeduction,
                'quantity' => -$item->quantity,
                'stock_after' => $product->stock,
                'reference_type' => Sale::class,
                'reference_id' => $sale->id,
                'detail' => "Venta directa {$sale->receipt_number}",
                'created_at' => $now,
            ]);
        }
    }

    private function reverseInventoryAndCash(Sale $sale, User $actor, string $reason, string $auditAction): void
    {
        $now = CarbonImmutable::now();
        $wasPaid = $sale->status === SaleStatus::Paid;

        if ($wasPaid) {
            foreach ($sale->items as $item) {
                if ($item->item_type !== SaleItemType::Product || $item->product_id === null) {
                    continue;
                }

                /** @var Product|null $product */
                $product = Product::query()->lockForUpdate()->find($item->product_id);
                if ($product !== null) {
                    $product->increment('stock', $item->quantity);
                    $product->refresh();

                    InventoryMovement::create([
                        'product_id' => $product->id,
                        'user_id' => $actor->id,
                        'type' => InventoryMovementType::Adjustment,
                        'quantity' => $item->quantity,
                        'stock_after' => $product->stock,
                        'reference_type' => Sale::class,
                        'reference_id' => $sale->id,
                        'detail' => "Reversión {$sale->receipt_number}: {$reason}",
                        'created_at' => $now,
                    ]);
                }
            }

            $openRegister = CashRegister::query()->where('status', CashRegisterStatus::Open)->latest('opened_at')->first();
            $registerId = $openRegister?->id ?? $sale->cash_register_id;

            foreach ($sale->payments as $payment) {
                if ((float) $payment->amount <= 0) {
                    continue;
                }
                CashMovement::create([
                    'cash_register_id' => $registerId,
                    'user_id' => $actor->id,
                    'type' => CashMovementType::Refund,
                    'direction' => CashMovementDirection::Out,
                    'payment_method' => $payment->method,
                    'amount' => (float) $payment->amount,
                    'description' => "Reversión {$sale->receipt_number}: {$reason}",
                    'reference_type' => Sale::class,
                    'reference_id' => $sale->id,
                    'occurred_at' => $now,
                    'created_at' => $now,
                ]);
            }

            if ((float) $sale->tip_amount > 0) {
                $tipMethod = $sale->payments->first()?->method ?? PaymentMethod::Cash;
                CashMovement::create([
                    'cash_register_id' => $registerId,
                    'user_id' => $actor->id,
                    'type' => CashMovementType::Refund,
                    'direction' => CashMovementDirection::Out,
                    'payment_method' => $tipMethod,
                    'amount' => (float) $sale->tip_amount,
                    'description' => "Reversión propina {$sale->receipt_number}",
                    'reference_type' => Sale::class,
                    'reference_id' => $sale->id,
                    'occurred_at' => $now,
                    'created_at' => $now,
                ]);
            }
        }

        $oldStatus = $sale->status->value;
        $sale->forceFill([
            'status' => SaleStatus::Cancelled,
            'cancelled_at' => $now,
            'cancelled_by_user_id' => $actor->id,
            'cancellation_reason' => $reason,
        ])->save();

        $this->auditLog->record(
            action: $auditAction,
            description: "Ticket {$sale->receipt_number} revertido/cancelado. Motivo: {$reason}.",
            auditable: $sale,
            oldValues: ['status' => $oldStatus],
            newValues: ['status' => SaleStatus::Cancelled->value, 'reason' => $reason],
            actor: $actor,
        );
    }

    /**
     * @param  array<int, array{method: string, amount: float|string, reference?: string|null}>  $rawPayments
     * @return array<int, array{method: PaymentMethod, amount: float, reference: string|null}>
     */
    private function parseAndValidatePayments(array $rawPayments, float $expectedTotal): array
    {
        $parsed = [];
        foreach ($rawPayments as $p) {
            $method = PaymentMethod::tryFrom((string) ($p['method'] ?? ''));
            if ($method === null) {
                throw new DomainException('Método de pago no permitido. Solo se acepta Efectivo o Transferencia.');
            }
            $amount = round(max(0.0, (float) ($p['amount'] ?? 0)), 2);
            if ($amount > 0 || ($expectedTotal === 0.0 && count($rawPayments) === 1)) {
                $parsed[] = [
                    'method' => $method,
                    'amount' => $amount,
                    'reference' => filled($p['reference'] ?? null) ? trim((string) $p['reference']) : null,
                ];
            }
        }

        if (count($parsed) === 0) {
            throw new DomainException('Debes indicar al menos un pago en Efectivo o Transferencia.');
        }

        $sum = round(array_sum(array_column($parsed, 'amount')), 2);
        if (abs($sum - $expectedTotal) > 0.01) {
            throw new DomainException('La suma de los pagos no coincide con el total a cobrar.');
        }

        return $parsed;
    }

    /**
     * @return array{amount: float, promotion: Promotion|null}
     */
    private function resolveAutomaticPromotionDiscount(?Service $service, ?Product $product, float $baseAmount, CarbonImmutable $now): array
    {
        $today = $now->toDateString();
        $promotions = Promotion::query()
            ->where('is_active', true)
            ->whereNull('coupon_code')
            ->whereDate('starts_at', '<=', $today)
            ->whereDate('ends_at', '>=', $today)
            ->where(function ($q): void {
                $q->whereNull('max_uses')->orWhereColumn('uses_count', '<', 'max_uses');
            })
            ->with('items')
            ->get();

        $bestAmount = 0.0;
        $bestPromo = null;

        foreach ($promotions as $promo) {
            $matches = $promo->applies_to_all;
            if (! $matches && $service !== null) {
                $matches = $promo->items->contains(
                    fn ($pi) => $pi->promotable_type === Service::class && (int) $pi->promotable_id === $service->id
                );
            }
            if (! $matches && $product !== null) {
                $matches = $promo->items->contains(
                    fn ($pi) => $pi->promotable_type === Product::class && (int) $pi->promotable_id === $product->id
                );
            }

            if (! $matches) {
                continue;
            }

            $discount = match ($promo->type) {
                PromotionType::Percentage => round($baseAmount * ((float) $promo->value / 100), 2),
                PromotionType::FixedAmount => round(min($baseAmount, (float) $promo->value), 2),
                PromotionType::TwoForOne, PromotionType::Bundle => $this->promotionService->calculateDiscountForLines($promo, [[
                    'service_id' => $service?->id,
                    'product_id' => $product?->id,
                    'quantity' => 1,
                    'unit_price' => $baseAmount,
                ]]),
            };

            if ($discount > $bestAmount) {
                $bestAmount = $discount;
                $bestPromo = $promo;
            }
        }

        return ['amount' => $bestAmount, 'promotion' => $bestPromo];
    }

    private function generateReceiptNumber(CarbonImmutable $now): string
    {
        $prefix = 'VTA-'.$now->format('Y').'-';
        $last = Sale::query()
            ->where('receipt_number', 'like', $prefix.'%')
            ->orderByDesc('id')
            ->value('receipt_number');

        $next = 1;
        if (is_string($last) && preg_match('/(\d+)$/', $last, $matches)) {
            $next = ((int) $matches[1]) + 1;
        }

        return $prefix.str_pad((string) $next, 4, '0', STR_PAD_LEFT);
    }

    private function notifyAdmins(object $notification): void
    {
        $admins = User::query()
            ->where('role', UserRole::Admin)
            ->where('is_active', true)
            ->get();

        if ($admins->isNotEmpty()) {
            Notification::send($admins, $notification);
        }
    }
}
