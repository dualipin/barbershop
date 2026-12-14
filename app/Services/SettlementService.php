<?php

namespace App\Services;

use App\Enums\AdvanceStatus;
use App\Enums\CashMovementDirection;
use App\Enums\CashMovementType;
use App\Enums\CashRegisterStatus;
use App\Enums\PaymentMethod;
use App\Enums\PricingTier;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Enums\SettlementStatus;
use App\Models\Barber;
use App\Models\BarberAdvance;
use App\Models\BarberSettlement;
use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\User;
use App\Notifications\SettlementPaidNotification;
use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Support\Facades\DB;

class SettlementService
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function recordAdvance(
        Barber $barber,
        float $amount,
        string $advanceDate,
        ?string $notes,
        PaymentMethod $method,
        User $admin,
    ): BarberAdvance {
        return DB::transaction(function () use ($barber, $amount, $advanceDate, $notes, $method, $admin): BarberAdvance {
            $cleanAmount = round(max(0.01, $amount), 2);
            $date = CarbonImmutable::parse($advanceDate)->toDateString();
            $now = CarbonImmutable::now();

            $advance = BarberAdvance::create([
                'barber_id' => $barber->id,
                'recorded_by_user_id' => $admin->id,
                'amount' => $cleanAmount,
                'advance_date' => $date,
                'notes' => filled($notes) ? trim((string) $notes) : null,
                'status' => AdvanceStatus::Pending,
            ]);

            $openRegister = CashRegister::query()->where('status', CashRegisterStatus::Open)->latest('opened_at')->first();
            $barberName = $barber->user?->name ?? "Barbero #{$barber->id}";

            CashMovement::create([
                'cash_register_id' => $openRegister?->id,
                'user_id' => $admin->id,
                'type' => CashMovementType::BarberAdvance,
                'direction' => CashMovementDirection::Out,
                'payment_method' => $method,
                'amount' => $cleanAmount,
                'description' => "Adelanto a {$barberName}".($advance->notes ? ": {$advance->notes}" : ''),
                'reference_type' => BarberAdvance::class,
                'reference_id' => $advance->id,
                'occurred_at' => $now,
                'created_at' => $now,
            ]);

            $this->auditLog->record(
                action: 'barber_advance.recorded',
                description: "Adelanto de \${$cleanAmount} registrado para {$barberName} ({$date}).",
                auditable: $advance,
                newValues: ['barber_id' => $barber->id, 'amount' => $cleanAmount, 'advance_date' => $date],
                actor: $admin,
            );

            return $advance;
        });
    }

    public function calculateForBarber(Barber $barber, CarbonImmutable $date, ?User $actor = null): BarberSettlement
    {
        return DB::transaction(function () use ($barber, $date, $actor): BarberSettlement {
            $endOfDay = $date->endOfDay();

            $commissions = (float) SaleItem::query()
                ->where('barber_id', $barber->id)
                ->where('item_type', SaleItemType::Service)
                ->whereNull('settlement_id')
                ->whereHas('sale', function ($q) use ($endOfDay): void {
                    $q->where('status', SaleStatus::Paid)
                        ->where('paid_at', '<=', $endOfDay);
                })
                ->sum('commission_amount');

            $tips = (float) Sale::query()
                ->where('barber_id', $barber->id)
                ->where('status', SaleStatus::Paid)
                ->whereNull('tip_settlement_id')
                ->where('paid_at', '<=', $endOfDay)
                ->sum('tip_amount');

            $advances = (float) BarberAdvance::query()
                ->where('barber_id', $barber->id)
                ->where('status', AdvanceStatus::Pending)
                ->whereDate('advance_date', '<=', $date->toDateString())
                ->sum('amount');

            $calculated = round($commissions + $tips - $advances, 2);

            $settlement = BarberSettlement::query()
                ->where('barber_id', $barber->id)
                ->whereDate('settlement_date', $date->toDateString())
                ->where('status', SettlementStatus::Pending)
                ->first();

            if ($settlement === null) {
                $settlement = BarberSettlement::create([
                    'barber_id' => $barber->id,
                    'settlement_date' => $date->toDateString(),
                    'commissions_total' => round($commissions, 2),
                    'tips_total' => round($tips, 2),
                    'advances_deducted' => round($advances, 2),
                    'calculated_amount' => $calculated,
                    'final_amount' => $calculated,
                    'status' => SettlementStatus::Pending,
                ]);
            } else {
                $settlement->forceFill([
                    'commissions_total' => round($commissions, 2),
                    'tips_total' => round($tips, 2),
                    'advances_deducted' => round($advances, 2),
                    'calculated_amount' => $calculated,
                    'final_amount' => $settlement->adjustment_note === null ? $calculated : $settlement->final_amount,
                ])->save();
            }

            if ($actor !== null) {
                $this->auditLog->record(
                    action: 'settlement.calculated',
                    description: "Liquidación calculada para {$barber->user?->name} ({$date->toDateString()}): \${$calculated}.",
                    auditable: $settlement,
                    newValues: [
                        'commissions_total' => $settlement->commissions_total,
                        'tips_total' => $settlement->tips_total,
                        'advances_deducted' => $settlement->advances_deducted,
                        'calculated_amount' => $calculated,
                    ],
                    actor: $actor,
                );
            }

            return $settlement->fresh();
        });
    }

    public function adjustAmount(BarberSettlement $settlement, float $finalAmount, ?string $note, User $admin): BarberSettlement
    {
        if ($settlement->status === SettlementStatus::Paid) {
            throw new DomainException('No se puede editar una liquidación ya pagada.');
        }

        $oldFinal = (float) $settlement->final_amount;
        $newFinal = round($finalAmount, 2);

        $settlement->forceFill([
            'final_amount' => $newFinal,
            'adjustment_note' => filled($note) ? trim((string) $note) : 'Ajuste manual del administrador',
        ])->save();

        $this->auditLog->record(
            action: 'settlement.adjusted',
            description: "Liquidación #{$settlement->id} ajustada de \${$oldFinal} a \${$newFinal} (calculado original: \${$settlement->calculated_amount}).",
            auditable: $settlement,
            oldValues: ['final_amount' => $oldFinal],
            newValues: ['final_amount' => $newFinal, 'adjustment_note' => $settlement->adjustment_note],
            actor: $admin,
        );

        return $settlement->fresh();
    }

    public function markPaid(BarberSettlement $settlement, PaymentMethod $method, User $admin): BarberSettlement
    {
        return DB::transaction(function () use ($settlement, $method, $admin): BarberSettlement {
            /** @var BarberSettlement $locked */
            $locked = BarberSettlement::query()->with('barber.user')->lockForUpdate()->findOrFail($settlement->id);

            if ($locked->status === SettlementStatus::Paid) {
                throw new DomainException('Esta liquidación ya fue marcada como pagada.');
            }

            $now = CarbonImmutable::now();
            $endOfDay = CarbonImmutable::parse($locked->settlement_date)->endOfDay();

            SaleItem::query()
                ->where('barber_id', $locked->barber_id)
                ->where('item_type', SaleItemType::Service)
                ->whereNull('settlement_id')
                ->whereHas('sale', function ($q) use ($endOfDay): void {
                    $q->where('status', SaleStatus::Paid)
                        ->where('paid_at', '<=', $endOfDay);
                })
                ->update(['settlement_id' => $locked->id]);

            Sale::query()
                ->where('barber_id', $locked->barber_id)
                ->where('status', SaleStatus::Paid)
                ->whereNull('tip_settlement_id')
                ->where('paid_at', '<=', $endOfDay)
                ->update(['tip_settlement_id' => $locked->id]);

            BarberAdvance::query()
                ->where('barber_id', $locked->barber_id)
                ->where('status', AdvanceStatus::Pending)
                ->whereDate('advance_date', '<=', $locked->settlement_date->toDateString())
                ->update([
                    'status' => AdvanceStatus::Deducted->value,
                    'settlement_id' => $locked->id,
                ]);

            $locked->forceFill([
                'status' => SettlementStatus::Paid,
                'paid_by_user_id' => $admin->id,
                'paid_at' => $now,
            ])->save();

            $paidAmount = (float) $locked->final_amount;
            if ($paidAmount > 0) {
                $openRegister = CashRegister::query()->where('status', CashRegisterStatus::Open)->latest('opened_at')->first();
                $barberName = $locked->barber?->user?->name ?? 'Barbero';

                CashMovement::create([
                    'cash_register_id' => $openRegister?->id,
                    'user_id' => $admin->id,
                    'type' => CashMovementType::BarberSettlement,
                    'direction' => CashMovementDirection::Out,
                    'payment_method' => $method,
                    'amount' => $paidAmount,
                    'description' => "Liquidación {$barberName} ({$locked->settlement_date->format('d/m/Y')})",
                    'reference_type' => BarberSettlement::class,
                    'reference_id' => $locked->id,
                    'occurred_at' => $now,
                    'created_at' => $now,
                ]);
            }

            if ($locked->barber?->user) {
                $locked->barber->user->notify(new SettlementPaidNotification($locked));
            }

            $this->auditLog->record(
                action: 'settlement.paid',
                description: "Liquidación #{$locked->id} pagada a {$locked->barber?->user?->name}. Calculado: \${$locked->calculated_amount}, Pagado: \${$locked->final_amount}.",
                auditable: $locked,
                newValues: [
                    'status' => SettlementStatus::Paid->value,
                    'calculated_amount' => $locked->calculated_amount,
                    'final_amount' => $locked->final_amount,
                    'payment_method' => $method->value,
                ],
                actor: $admin,
            );

            return $locked->fresh();
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function getBarberEarnings(Barber $barber, string $serviceFilter = 'all'): array
    {
        $now = CarbonImmutable::now();
        $periods = [
            'today' => [$now->startOfDay(), $now->endOfDay()],
            'week' => [$now->startOfWeek(), $now->endOfWeek()],
            'month' => [$now->startOfMonth(), $now->endOfMonth()],
        ];

        $summaries = [];
        foreach ($periods as $key => [$start, $end]) {
            $commissions = (float) SaleItem::query()
                ->where('barber_id', $barber->id)
                ->where('item_type', SaleItemType::Service)
                ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid)->whereBetween('paid_at', [$start, $end]))
                ->sum('commission_amount');

            $tips = (float) Sale::query()
                ->where('barber_id', $barber->id)
                ->where('status', SaleStatus::Paid)
                ->whereBetween('paid_at', [$start, $end])
                ->sum('tip_amount');

            $advances = (float) BarberAdvance::query()
                ->where('barber_id', $barber->id)
                ->where('status', '!=', AdvanceStatus::Cancelled->value)
                ->whereBetween('advance_date', [$start->toDateString(), $end->toDateString()])
                ->sum('amount');

            $servicesCount = (int) SaleItem::query()
                ->where('barber_id', $barber->id)
                ->where('item_type', SaleItemType::Service)
                ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid)->whereBetween('paid_at', [$start, $end]))
                ->sum('quantity');

            $summaries[$key] = [
                'services_count' => $servicesCount,
                'commissions' => round($commissions, 2),
                'tips' => round($tips, 2),
                'advances' => round($advances, 2),
                'net' => round($commissions + $tips - $advances, 2),
            ];
        }

        $itemsQuery = SaleItem::query()
            ->where('barber_id', $barber->id)
            ->where('item_type', SaleItemType::Service)
            ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid))
            ->with(['sale.client:id,name', 'settlement:id,status'])
            ->latest('id')
            ->limit(50);

        if ($serviceFilter === 'appointment') {
            $itemsQuery->where('pricing_tier', PricingTier::Appointment);
        } elseif ($serviceFilter === 'walk_in') {
            $itemsQuery->where('pricing_tier', PricingTier::WalkIn);
        }

        $servicesList = $itemsQuery->get()->map(static fn (SaleItem $item): array => [
            'id' => $item->id,
            'receipt_number' => $item->sale?->receipt_number ?? '-',
            'service_name' => $item->item_name,
            'pricing_tier' => $item->pricing_tier?->label() ?? 'Servicio',
            'client_name' => $item->sale?->client?->name ?? 'Cliente de paso',
            'line_total' => (float) $item->line_total,
            'commission_amount' => (float) $item->commission_amount,
            'paid_at' => $item->sale?->paid_at?->format('d/m/Y H:i'),
            'settled' => $item->settlement?->status === SettlementStatus::Paid,
        ])->values()->all();

        $settlements = BarberSettlement::query()
            ->where('barber_id', $barber->id)
            ->orderByDesc('settlement_date')
            ->limit(20)
            ->get()
            ->map(static fn (BarberSettlement $s): array => [
                'id' => $s->id,
                'date' => $s->settlement_date->format('d/m/Y'),
                'commissions_total' => (float) $s->commissions_total,
                'tips_total' => (float) $s->tips_total,
                'advances_deducted' => (float) $s->advances_deducted,
                'calculated_amount' => (float) $s->calculated_amount,
                'final_amount' => (float) $s->final_amount,
                'adjustment_note' => $s->adjustment_note,
                'status' => $s->status->value,
                'status_label' => $s->status->label(),
                'paid_at' => $s->paid_at?->format('d/m/Y H:i'),
            ])->values()->all();

        $advancesList = BarberAdvance::query()
            ->where('barber_id', $barber->id)
            ->orderByDesc('advance_date')
            ->limit(15)
            ->get()
            ->map(static fn (BarberAdvance $a): array => [
                'id' => $a->id,
                'amount' => (float) $a->amount,
                'date' => $a->advance_date->format('d/m/Y'),
                'notes' => $a->notes,
                'status_label' => $a->status->label(),
            ])->values()->all();

        return [
            'summaries' => $summaries,
            'services' => $servicesList,
            'settlements' => $settlements,
            'advances' => $advancesList,
        ];
    }
}
