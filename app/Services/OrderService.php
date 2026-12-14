<?php

namespace App\Services;

use App\Enums\CashMovementDirection;
use App\Enums\CashMovementType;
use App\Enums\CashRegisterStatus;
use App\Enums\DeliveryType;
use App\Enums\InventoryMovementType;
use App\Enums\OrderPaymentOption;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PricingTier;
use App\Enums\ProductType;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Enums\UserRole;
use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Models\Client;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\SalePayment;
use App\Models\ShippingZone;
use App\Models\User;
use App\Notifications\NewWebOrderNotification;
use App\Notifications\OrderExpiredNotification;
use App\Notifications\OrderStatusUpdatedNotification;
use App\Notifications\TransferReceiptReceivedNotification;
use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

class OrderService
{
    public function __construct(
        private readonly SettingsService $settings,
        private readonly AuditLogService $auditLog,
        private readonly InventoryService $inventoryService,
    ) {}

    /**
     * @param  array{items: array<int, array{product_id: int, quantity: int}>, delivery_type: string, shipping_zone_id?: int|null, shipping_address?: string|null, payment_option: string}  $payload
     */
    public function createOrder(Client $client, array $payload, ?UploadedFile $receipt, User $actor): Order
    {
        return DB::transaction(function () use ($client, $payload, $receipt, $actor): Order {
            $now = CarbonImmutable::now();
            $deliveryType = DeliveryType::from((string) $payload['delivery_type']);
            $paymentOption = OrderPaymentOption::from((string) $payload['payment_option']);
            $shippingMode = (string) $this->settings->get('store.shipping_mode', 'pickup_only');

            if ($deliveryType === DeliveryType::Delivery && $shippingMode === 'pickup_only') {
                throw new DomainException('El envío a domicilio no está habilitado actualmente.');
            }

            $shippingZone = null;
            $shippingCost = 0.0;
            $shippingAddress = null;

            if ($deliveryType === DeliveryType::Delivery) {
                $shippingAddress = trim((string) ($payload['shipping_address'] ?? ''));
                if ($shippingAddress === '') {
                    throw new DomainException('Ingresa la dirección de entrega para el envío a domicilio.');
                }

                if ($shippingMode === 'zones') {
                    $zoneId = (int) ($payload['shipping_zone_id'] ?? 0);
                    $shippingZone = ShippingZone::query()
                        ->where('is_active', true)
                        ->find($zoneId);

                    if ($shippingZone === null) {
                        throw new DomainException('Selecciona una colonia o zona de envío válida.');
                    }

                    $shippingCost = round((float) $shippingZone->cost, 2);
                } else {
                    $shippingCost = round((float) $this->settings->get('store.flat_shipping_rate', 0), 2);
                }
            }

            $rawItems = $payload['items'];
            if (count($rawItems) === 0) {
                throw new DomainException('Tu carrito está vacío.');
            }

            // Consolidate duplicate product IDs
            $requestedQty = [];
            foreach ($rawItems as $item) {
                $pid = (int) $item['product_id'];
                $qty = max(1, (int) $item['quantity']);
                if ($pid > 0) {
                    $requestedQty[$pid] = ($requestedQty[$pid] ?? 0) + $qty;
                }
            }

            if (count($requestedQty) === 0) {
                throw new DomainException('Selecciona al menos un producto válido.');
            }

            $subtotal = 0.0;
            $lockedProducts = [];

            foreach ($requestedQty as $productId => $qty) {
                /** @var Product $product */
                $product = Product::query()->lockForUpdate()->findOrFail($productId);

                if (! $product->is_active || $product->type !== ProductType::Retail) {
                    throw new DomainException("El producto {$product->name} no está disponible en tienda.");
                }

                if ($product->availableStock() < $qty) {
                    throw new DomainException("Stock insuficiente para {$product->name} (disponible: {$product->availableStock()}).");
                }

                $unitPrice = round((float) $product->price, 2);
                $lineSubtotal = round($unitPrice * $qty, 2);
                $subtotal += $lineSubtotal;

                $lockedProducts[] = [
                    'product' => $product,
                    'quantity' => $qty,
                    'unit_price' => $unitPrice,
                    'subtotal' => $lineSubtotal,
                ];
            }

            $subtotal = round($subtotal, 2);
            $total = round($subtotal + $shippingCost, 2);
            $expiryHours = max(1, (int) $this->settings->get('store.unpaid_order_expiry_hours', 48));

            $receiptPath = null;
            if ($paymentOption === OrderPaymentOption::TransferUpfront && $receipt !== null) {
                $receiptPath = '/storage/'.$receipt->store('receipts', 'public');
            }

            $order = Order::create([
                'order_number' => $this->generateOrderNumber($now),
                'client_id' => $client->id,
                'shipping_zone_id' => $shippingZone?->id,
                'status' => OrderStatus::Pending,
                'delivery_type' => $deliveryType,
                'shipping_address' => $shippingAddress,
                'payment_option' => $paymentOption,
                'transfer_receipt_path' => $receiptPath,
                'subtotal' => $subtotal,
                'shipping_cost' => $shippingCost,
                'discount_total' => 0,
                'total' => $total,
                'expires_at' => $now->addHours($expiryHours),
            ]);

            foreach ($lockedProducts as $row) {
                /** @var Product $product */
                $product = $row['product'];
                $qty = (int) $row['quantity'];

                OrderItem::create([
                    'order_id' => $order->id,
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'quantity' => $qty,
                    'unit_price' => $row['unit_price'],
                    'subtotal' => $row['subtotal'],
                ]);

                $product->increment('stock_reserved', $qty);
                $product->refresh();

                InventoryMovement::create([
                    'product_id' => $product->id,
                    'user_id' => $actor->id,
                    'type' => InventoryMovementType::Reservation,
                    'quantity' => -$qty,
                    'stock_after' => $product->stock,
                    'reference_type' => Order::class,
                    'reference_id' => $order->id,
                    'detail' => "Apartado por pedido {$order->order_number}",
                    'created_at' => $now,
                ]);
            }

            $this->auditLog->record(
                action: 'order.created',
                description: "Pedido web {$order->order_number} creado por {$client->name} por \${$total}.",
                auditable: $order,
                newValues: [
                    'order_number' => $order->order_number,
                    'status' => OrderStatus::Pending->value,
                    'delivery_type' => $deliveryType->value,
                    'payment_option' => $paymentOption->value,
                    'total' => $total,
                    'has_receipt' => $receiptPath !== null,
                ],
                actor: $actor,
            );

            $admins = $this->activeAdmins();
            if ($admins->isNotEmpty()) {
                Notification::send($admins, new NewWebOrderNotification($order));
                if ($receiptPath !== null) {
                    Notification::send($admins, new TransferReceiptReceivedNotification($order));
                }
            }

            return $order->fresh(['items', 'shippingZone', 'client']);
        });
    }

    public function uploadReceipt(Order $order, UploadedFile $receipt, User $actor): Order
    {
        if ($order->status !== OrderStatus::Pending) {
            throw new DomainException('Solo se puede adjuntar comprobante en pedidos pendientes.');
        }

        if ($order->payment_option !== OrderPaymentOption::TransferUpfront) {
            throw new DomainException('Este pedido está configurado para pagarse al recoger o recibir.');
        }

        $path = '/storage/'.$receipt->store('receipts', 'public');
        $oldPath = $order->transfer_receipt_path;

        $order->forceFill(['transfer_receipt_path' => $path])->save();

        $this->auditLog->record(
            action: 'order.receipt_uploaded',
            description: "Comprobante de transferencia adjuntado al pedido {$order->order_number}.",
            auditable: $order,
            oldValues: ['transfer_receipt_path' => $oldPath],
            newValues: ['transfer_receipt_path' => $path],
            actor: $actor,
        );

        $admins = $this->activeAdmins();
        if ($admins->isNotEmpty()) {
            Notification::send($admins, new TransferReceiptReceivedNotification($order));
        }

        return $order->fresh();
    }

    public function markPaid(Order $order, User $admin): Order
    {
        return DB::transaction(function () use ($order, $admin): Order {
            /** @var Order $locked */
            $locked = Order::query()->with(['client.user'])->lockForUpdate()->findOrFail($order->id);

            if ($locked->status !== OrderStatus::Pending) {
                throw new DomainException('Solo los pedidos pendientes pueden marcarse como pagados.');
            }

            $now = CarbonImmutable::now();
            $oldStatus = $locked->status->value;

            $locked->forceFill([
                'status' => OrderStatus::Paid,
                'payment_method' => PaymentMethod::Transfer,
                'paid_at' => $now,
                'receipt_validated_by' => $admin->id,
                'receipt_validated_at' => $now,
                'expires_at' => null,
            ])->save();

            $this->auditLog->record(
                action: 'order.paid',
                description: "Pago validado para pedido {$locked->order_number}.",
                auditable: $locked,
                oldValues: ['status' => $oldStatus],
                newValues: ['status' => OrderStatus::Paid->value, 'paid_at' => $now->toISOString()],
                actor: $admin,
            );

            $this->notifyClient($locked, new OrderStatusUpdatedNotification($locked));

            return $locked->fresh(['items', 'shippingZone', 'client']);
        });
    }

    public function markInTransit(Order $order, User $admin): Order
    {
        return DB::transaction(function () use ($order, $admin): Order {
            /** @var Order $locked */
            $locked = Order::query()->with(['client.user'])->lockForUpdate()->findOrFail($order->id);

            if ($locked->delivery_type !== DeliveryType::Delivery) {
                throw new DomainException('Solo los pedidos con envío a domicilio pueden pasar a "En camino".');
            }

            if (! in_array($locked->status, [OrderStatus::Pending, OrderStatus::Paid], true)) {
                throw new DomainException('Este pedido no puede pasar a "En camino" en su estado actual.');
            }

            $oldStatus = $locked->status->value;
            $locked->forceFill(['status' => OrderStatus::InTransit])->save();

            $this->auditLog->record(
                action: 'order.in_transit',
                description: "Pedido {$locked->order_number} marcado como En camino.",
                auditable: $locked,
                oldValues: ['status' => $oldStatus],
                newValues: ['status' => OrderStatus::InTransit->value],
                actor: $admin,
            );

            $this->notifyClient($locked, new OrderStatusUpdatedNotification($locked));

            return $locked->fresh(['items', 'shippingZone', 'client']);
        });
    }

    public function markDelivered(Order $order, User $admin, ?PaymentMethod $paymentMethod = null): Order
    {
        return DB::transaction(function () use ($order, $admin, $paymentMethod): Order {
            /** @var Order $locked */
            $locked = Order::query()->with(['items', 'client.user', 'shippingZone'])->lockForUpdate()->findOrFail($order->id);

            if (! in_array($locked->status, [OrderStatus::Pending, OrderStatus::Paid, OrderStatus::InTransit], true)) {
                throw new DomainException('Este pedido no puede marcarse como entregado en su estado actual.');
            }

            $now = CarbonImmutable::now();
            $oldStatus = $locked->status->value;

            $resolvedMethod = $locked->payment_option === OrderPaymentOption::TransferUpfront
                ? ($locked->payment_method ?? PaymentMethod::Transfer)
                : ($paymentMethod ?? $locked->payment_method ?? PaymentMethod::Cash);

            // Deduct real stock & reserved stock permanently
            foreach ($locked->items as $item) {
                /** @var Product $product */
                $product = Product::query()->lockForUpdate()->findOrFail($item->product_id);
                $newStock = max(0, $product->stock - $item->quantity);
                $newReserved = max(0, $product->stock_reserved - $item->quantity);

                $product->forceFill([
                    'stock' => $newStock,
                    'stock_reserved' => $newReserved,
                ])->save();

                InventoryMovement::create([
                    'product_id' => $product->id,
                    'user_id' => $admin->id,
                    'type' => InventoryMovementType::OrderDelivery,
                    'quantity' => -$item->quantity,
                    'stock_after' => $newStock,
                    'reference_type' => Order::class,
                    'reference_id' => $locked->id,
                    'detail' => "Entrega de pedido {$locked->order_number}",
                    'created_at' => $now,
                ]);

                $this->inventoryService->notifyLowStockIfNeeded($product);
            }

            $locked->forceFill([
                'status' => OrderStatus::Delivered,
                'payment_method' => $resolvedMethod,
                'paid_at' => $locked->paid_at ?? $now,
                'delivered_at' => $now,
                'expires_at' => null,
            ])->save();

            // Record revenue in Ventas y caja
            if (! $locked->sale()->exists()) {
                $openRegister = CashRegister::query()->where('status', CashRegisterStatus::Open)->latest('opened_at')->first();
                $sale = Sale::create([
                    'receipt_number' => $this->generateOrderSaleReceiptNumber($now),
                    'cash_register_id' => $openRegister?->id,
                    'order_id' => $locked->id,
                    'client_id' => $locked->client_id,
                    'barber_id' => null,
                    'created_by_user_id' => $admin->id,
                    'status' => SaleStatus::Paid,
                    'subtotal' => (float) $locked->subtotal + (float) $locked->shipping_cost,
                    'discount_total' => (float) $locked->discount_total,
                    'tip_amount' => 0,
                    'total' => (float) $locked->total,
                    'paid_at' => $now,
                ]);

                foreach ($locked->items as $item) {
                    SaleItem::create([
                        'sale_id' => $sale->id,
                        'item_type' => SaleItemType::Product,
                        'product_id' => $item->product_id,
                        'pricing_tier' => PricingTier::Retail,
                        'item_name' => $item->product_name,
                        'quantity' => $item->quantity,
                        'unit_price' => (float) $item->unit_price,
                        'discount_amount' => 0,
                        'line_total' => (float) $item->subtotal,
                        'commission_rate' => 0,
                        'commission_amount' => 0,
                    ]);
                }

                $payment = SalePayment::create([
                    'sale_id' => $sale->id,
                    'method' => $resolvedMethod,
                    'amount' => (float) $locked->total,
                    'reference' => $locked->order_number,
                    'paid_at' => $now,
                ]);

                CashMovement::create([
                    'cash_register_id' => $openRegister?->id,
                    'user_id' => $admin->id,
                    'type' => CashMovementType::SaleIncome,
                    'direction' => CashMovementDirection::In,
                    'payment_method' => $resolvedMethod,
                    'amount' => (float) $locked->total,
                    'description' => "Pedido web {$locked->order_number}",
                    'reference_type' => SalePayment::class,
                    'reference_id' => $payment->id,
                    'occurred_at' => $now,
                    'created_at' => $now,
                ]);
            }

            $this->auditLog->record(
                action: 'order.delivered',
                description: "Pedido {$locked->order_number} entregado y registrado en caja ({$resolvedMethod->label()}) por \${$locked->total}.",
                auditable: $locked,
                oldValues: ['status' => $oldStatus],
                newValues: ['status' => OrderStatus::Delivered->value, 'payment_method' => $resolvedMethod->value],
                actor: $admin,
            );

            $this->notifyClient($locked, new OrderStatusUpdatedNotification($locked));

            return $locked->fresh(['items', 'shippingZone', 'client', 'sale']);
        });
    }

    public function cancelOrder(Order $order, ?User $actor, string $reason, bool $isSystemExpiry = false): Order
    {
        return DB::transaction(function () use ($order, $actor, $reason, $isSystemExpiry): Order {
            /** @var Order $locked */
            $locked = Order::query()->with(['items', 'client.user'])->lockForUpdate()->findOrFail($order->id);

            if (in_array($locked->status, [OrderStatus::Delivered, OrderStatus::Cancelled], true)) {
                throw new DomainException('Este pedido ya no puede cancelarse.');
            }

            if ($actor !== null && $actor->isClient()) {
                if ($locked->status !== OrderStatus::Pending || $locked->paid_at !== null) {
                    throw new DomainException('Los pedidos ya pagados solo pueden cancelarse directamente con el administrador.');
                }
            }

            $now = CarbonImmutable::now();
            $oldStatus = $locked->status->value;
            $movementActorId = $actor->id ?? User::query()->where('role', UserRole::Admin)->value('id') ?? 1;

            foreach ($locked->items as $item) {
                /** @var Product|null $product */
                $product = Product::query()->lockForUpdate()->find($item->product_id);
                if ($product === null) {
                    continue;
                }

                $newReserved = max(0, $product->stock_reserved - $item->quantity);
                $product->forceFill(['stock_reserved' => $newReserved])->save();

                InventoryMovement::create([
                    'product_id' => $product->id,
                    'user_id' => $movementActorId,
                    'type' => InventoryMovementType::Release,
                    'quantity' => $item->quantity,
                    'stock_after' => $product->stock,
                    'reference_type' => Order::class,
                    'reference_id' => $locked->id,
                    'detail' => $isSystemExpiry
                        ? "Liberación por vencimiento {$locked->order_number}"
                        : "Liberación por cancelación {$locked->order_number}",
                    'created_at' => $now,
                ]);
            }

            $cleanReason = trim($reason) ?: ($isSystemExpiry ? 'Vencimiento automático de pedido pendiente' : 'Cancelado');

            $locked->forceFill([
                'status' => OrderStatus::Cancelled,
                'cancelled_at' => $now,
                'cancelled_by_user_id' => $actor?->id,
                'cancellation_reason' => $cleanReason,
                'expires_at' => null,
            ])->save();

            $this->auditLog->record(
                action: $isSystemExpiry ? 'order.expired' : 'order.cancelled',
                description: "Pedido {$locked->order_number} cancelado. Motivo: {$cleanReason}.",
                auditable: $locked,
                oldValues: ['status' => $oldStatus],
                newValues: ['status' => OrderStatus::Cancelled->value, 'reason' => $cleanReason],
                actor: $actor,
            );

            if ($isSystemExpiry) {
                $this->notifyClient($locked, new OrderExpiredNotification($locked, 'client'));
                $admins = $this->activeAdmins();
                if ($admins->isNotEmpty()) {
                    Notification::send($admins, new OrderExpiredNotification($locked, 'admin'));
                }
            } else {
                $this->notifyClient($locked, new OrderStatusUpdatedNotification($locked));
            }

            return $locked->fresh(['items', 'shippingZone', 'client']);
        });
    }

    private function generateOrderNumber(CarbonImmutable $now): string
    {
        $prefix = 'PED-'.$now->format('Y').'-';
        $last = Order::query()
            ->where('order_number', 'like', $prefix.'%')
            ->orderByDesc('id')
            ->value('order_number');

        $next = 1;
        if (is_string($last) && preg_match('/(\d+)$/', $last, $matches)) {
            $next = ((int) $matches[1]) + 1;
        }

        return $prefix.str_pad((string) $next, 4, '0', STR_PAD_LEFT);
    }

    private function generateOrderSaleReceiptNumber(CarbonImmutable $now): string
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

    private function notifyClient(Order $order, object $notification): void
    {
        if ($order->client?->user !== null) {
            $order->client->user->notify($notification);
        }
    }

    /**
     * @return Collection<int, User>
     */
    private function activeAdmins()
    {
        return User::query()
            ->where('role', UserRole::Admin)
            ->where('is_active', true)
            ->get();
    }
}
