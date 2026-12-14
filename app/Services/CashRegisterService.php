<?php

namespace App\Services;

use App\Enums\CashMovementDirection;
use App\Enums\CashMovementType;
use App\Enums\CashRegisterStatus;
use App\Enums\DiscountStatus;
use App\Enums\PaymentMethod;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Models\Barber;
use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Models\Sale;
use App\Models\SaleDiscount;
use App\Models\User;
use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Support\Facades\DB;

class CashRegisterService
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function getCurrentOpen(): ?CashRegister
    {
        return CashRegister::query()
            ->where('status', CashRegisterStatus::Open)
            ->latest('opened_at')
            ->first();
    }

    public function open(float $openingBalance, User $actor, ?string $notes = null): CashRegister
    {
        return DB::transaction(function () use ($openingBalance, $actor, $notes): CashRegister {
            if ($this->getCurrentOpen() !== null) {
                throw new DomainException('Ya existe una caja abierta en curso.');
            }

            $now = CarbonImmutable::now();
            $balance = round(max(0.0, $openingBalance), 2);

            $register = CashRegister::create([
                'opened_by_user_id' => $actor->id,
                'opened_at' => $now,
                'opening_balance' => $balance,
                'status' => CashRegisterStatus::Open,
                'notes' => filled($notes) ? trim((string) $notes) : null,
            ]);

            CashMovement::create([
                'cash_register_id' => $register->id,
                'user_id' => $actor->id,
                'type' => CashMovementType::Opening,
                'direction' => CashMovementDirection::In,
                'payment_method' => PaymentMethod::Cash,
                'amount' => $balance,
                'description' => 'Fondo inicial de apertura de caja',
                'reference_type' => CashRegister::class,
                'reference_id' => $register->id,
                'occurred_at' => $now,
                'created_at' => $now,
            ]);

            // Auto-integrate unlinked paid sales and cash movements made before opening
            $unlinkedSalesCount = Sale::query()
                ->whereNull('cash_register_id')
                ->where('status', SaleStatus::Paid)
                ->update(['cash_register_id' => $register->id]);

            $unlinkedMovementsCount = CashMovement::query()
                ->whereNull('cash_register_id')
                ->update(['cash_register_id' => $register->id]);

            $this->auditLog->record(
                action: 'cash_register.opened',
                description: "Caja #{$register->id} abierta con fondo inicial de \${$balance}."
                    .($unlinkedSalesCount > 0 ? " Se integraron {$unlinkedSalesCount} cobros previos." : ''),
                auditable: $register,
                newValues: [
                    'opening_balance' => $balance,
                    'integrated_sales' => $unlinkedSalesCount,
                    'integrated_movements' => $unlinkedMovementsCount,
                ],
                actor: $actor,
            );

            return $register->fresh();
        });
    }

    public function recordExpense(
        float $amount,
        PaymentMethod $method,
        string $category,
        string $description,
        User $actor,
    ): CashMovement {
        return DB::transaction(function () use ($amount, $method, $category, $description, $actor): CashMovement {
            $register = $this->getCurrentOpen();
            if ($register === null) {
                throw new DomainException('Debes abrir la caja antes de registrar un gasto.');
            }

            $now = CarbonImmutable::now();
            $cleanAmount = round(max(0.01, $amount), 2);

            $movement = CashMovement::create([
                'cash_register_id' => $register->id,
                'user_id' => $actor->id,
                'type' => CashMovementType::Expense,
                'direction' => CashMovementDirection::Out,
                'payment_method' => $method,
                'amount' => $cleanAmount,
                'category' => trim($category),
                'description' => trim($description),
                'occurred_at' => $now,
                'created_at' => $now,
            ]);

            $this->auditLog->record(
                action: 'cash_register.expense_recorded',
                description: "Gasto registrado ({$category}): \${$cleanAmount} ({$method->label()}) — {$description}.",
                auditable: $movement,
                newValues: ['amount' => $cleanAmount, 'method' => $method->value, 'category' => $category],
                actor: $actor,
            );

            return $movement;
        });
    }

    public function recordTip(
        float $amount,
        PaymentMethod $method,
        ?Barber $barber,
        string $description,
        User $actor,
    ): CashMovement {
        return DB::transaction(function () use ($amount, $method, $barber, $description, $actor): CashMovement {
            $register = $this->getCurrentOpen();
            $now = CarbonImmutable::now();
            $cleanAmount = round(max(0.01, $amount), 2);

            $barberLabel = $barber?->user?->name ? " ({$barber->user->name})" : '';
            $movement = CashMovement::create([
                'cash_register_id' => $register?->id,
                'user_id' => $actor->id,
                'type' => CashMovementType::TipIn,
                'direction' => CashMovementDirection::In,
                'payment_method' => $method,
                'amount' => $cleanAmount,
                'description' => trim($description).$barberLabel,
                'reference_type' => $barber ? Barber::class : null,
                'reference_id' => $barber?->id,
                'occurred_at' => $now,
                'created_at' => $now,
            ]);

            $this->auditLog->record(
                action: 'cash_register.tip_recorded',
                description: "Propina registrada{$barberLabel}: \${$cleanAmount} ({$method->label()}).",
                auditable: $movement,
                newValues: ['amount' => $cleanAmount, 'method' => $method->value, 'barber_id' => $barber?->id],
                actor: $actor,
            );

            return $movement;
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function buildSummary(?CashRegister $register = null): array
    {
        $movementsQuery = CashMovement::query();
        $salesQuery = Sale::query()->where('status', SaleStatus::Paid);

        if ($register !== null) {
            $movementsQuery->where('cash_register_id', $register->id);
            $salesQuery->where('cash_register_id', $register->id);
        } else {
            // Unlinked movements/sales before register opening
            $movementsQuery->whereNull('cash_register_id');
            $salesQuery->whereNull('cash_register_id');
        }

        $movements = $movementsQuery->with('user:id,name')->orderByDesc('occurred_at')->get();
        $sales = $salesQuery->with(['items', 'payments', 'barber.user:id,name', 'discounts.appliedBy:id,name', 'client:id,name'])->get();

        $openingBalance = $register ? (float) $register->opening_balance : 0.0;

        $cashIn = 0.0;
        $cashOut = 0.0;
        $transferIn = 0.0;
        $transferOut = 0.0;
        $salesCash = 0.0;
        $salesTransfer = 0.0;
        $tipsTotal = 0.0;
        $expensesTotal = 0.0;
        $advancesTotal = 0.0;
        $settlementsTotal = 0.0;
        $refundsTotal = 0.0;

        foreach ($movements as $m) {
            $amt = (float) $m->amount;
            $isIn = $m->direction === CashMovementDirection::In;
            if ($m->payment_method === PaymentMethod::Cash) {
                $isIn ? $cashIn += $amt : $cashOut += $amt;
            } else {
                $isIn ? $transferIn += $amt : $transferOut += $amt;
            }

            match ($m->type) {
                CashMovementType::SaleIncome => $m->payment_method === PaymentMethod::Cash
                    ? $salesCash += $amt
                    : $salesTransfer += $amt,
                CashMovementType::TipIn => $tipsTotal += $amt,
                CashMovementType::Expense => $expensesTotal += $amt,
                CashMovementType::BarberAdvance => $advancesTotal += $amt,
                CashMovementType::BarberSettlement => $settlementsTotal += $amt,
                CashMovementType::Refund => $refundsTotal += $amt,
                default => null,
            };
        }

        $servicesTotal = 0.0;
        $productsTotal = 0.0;
        $byBarber = [];
        $discountsApplied = [];

        foreach ($sales as $sale) {
            $bId = $sale->barber_id ?? 0;
            $bName = $sale->barber?->user?->name ?? 'Mostrador / Sin barbero';
            if (! isset($byBarber[$bId])) {
                $byBarber[$bId] = [
                    'barber_id' => $bId ?: null,
                    'barber_name' => $bName,
                    'services_count' => 0,
                    'services_total' => 0.0,
                    'products_total' => 0.0,
                    'tips_total' => 0.0,
                    'discounts_total' => 0.0,
                    'total' => 0.0,
                ];
            }

            $byBarber[$bId]['tips_total'] = round($byBarber[$bId]['tips_total'] + (float) $sale->tip_amount, 2);
            $byBarber[$bId]['discounts_total'] = round($byBarber[$bId]['discounts_total'] + (float) $sale->discount_total, 2);
            $byBarber[$bId]['total'] = round($byBarber[$bId]['total'] + (float) $sale->total, 2);

            foreach ($sale->items as $item) {
                $lineTotal = (float) $item->line_total;
                if ($item->item_type === SaleItemType::Service) {
                    $servicesTotal += $lineTotal;
                    $byBarber[$bId]['services_count'] += $item->quantity;
                    $byBarber[$bId]['services_total'] = round($byBarber[$bId]['services_total'] + $lineTotal, 2);
                } else {
                    $productsTotal += $lineTotal;
                    $byBarber[$bId]['products_total'] = round($byBarber[$bId]['products_total'] + $lineTotal, 2);
                }
            }

            foreach ($sale->discounts as $disc) {
                if ($disc->status === DiscountStatus::Rejected) {
                    continue;
                }
                $discountsApplied[] = [
                    'id' => $disc->id,
                    'receipt_number' => $sale->receipt_number,
                    'barber_name' => $bName,
                    'applied_by' => $disc->appliedBy?->name ?? 'Usuario',
                    'client_name' => $sale->client?->name ?? 'Cliente de paso',
                    'original_amount' => (float) $disc->original_amount,
                    'discount_amount' => (float) $disc->discount_amount,
                    'reason_label' => $disc->reason_type->label(),
                    'reason_note' => $disc->reason_note,
                    'status' => $disc->status->value,
                    'status_label' => $disc->status->label(),
                    'created_at' => $disc->created_at?->format('d/m/Y H:i'),
                ];
            }
        }

        // Also include pending-approval discounts in audit list if they occurred today/in register window
        if ($register !== null) {
            $pendingDiscounts = SaleDiscount::query()
                ->where('status', DiscountStatus::PendingApproval)
                ->where('created_at', '>=', $register->opened_at)
                ->with(['sale.barber.user:id,name', 'sale.client:id,name', 'appliedBy:id,name'])
                ->get();

            foreach ($pendingDiscounts as $disc) {
                $discountsApplied[] = [
                    'id' => $disc->id,
                    'receipt_number' => $disc->sale?->receipt_number ?? '-',
                    'barber_name' => $disc->sale?->barber?->user?->name ?? 'Barbero',
                    'applied_by' => $disc->appliedBy?->name ?? 'Usuario',
                    'client_name' => $disc->sale?->client?->name ?? 'Cliente de paso',
                    'original_amount' => (float) $disc->original_amount,
                    'discount_amount' => (float) $disc->discount_amount,
                    'reason_label' => $disc->reason_type->label(),
                    'reason_note' => $disc->reason_note,
                    'status' => $disc->status->value,
                    'status_label' => $disc->status->label(),
                    'created_at' => $disc->created_at?->format('d/m/Y H:i'),
                ];
            }
        }

        $grossSales = round($salesCash + $salesTransfer, 2);
        $expectedCashBalance = round($cashIn - $cashOut, 2);
        $netIncome = round($grossSales - $expensesTotal - $refundsTotal, 2);

        return [
            'opening_balance' => round($openingBalance, 2),
            'sales_cash' => round($salesCash, 2),
            'sales_transfer' => round($salesTransfer, 2),
            'gross_sales' => $grossSales,
            'services_total' => round($servicesTotal, 2),
            'products_total' => round($productsTotal, 2),
            'tips_total' => round($tipsTotal, 2),
            'expenses_total' => round($expensesTotal, 2),
            'advances_total' => round($advancesTotal, 2),
            'settlements_total' => round($settlementsTotal, 2),
            'refunds_total' => round($refundsTotal, 2),
            'expected_cash_balance' => $expectedCashBalance,
            'transfer_net' => round($transferIn - $transferOut, 2),
            'net_income' => $netIncome,
            'by_barber' => array_values($byBarber),
            'discounts' => $discountsApplied,
            'movements' => $movements->map(static fn (CashMovement $m): array => [
                'id' => $m->id,
                'type' => $m->type->value,
                'type_label' => $m->type->label(),
                'direction' => $m->direction->value,
                'payment_method' => $m->payment_method->value,
                'payment_method_label' => $m->payment_method->label(),
                'amount' => (float) $m->amount,
                'category' => $m->category,
                'description' => $m->description,
                'user_name' => $m->user?->name ?? 'Sistema',
                'occurred_at' => $m->occurred_at->format('d/m H:i'),
            ])->values()->all(),
        ];
    }

    public function close(
        CashRegister $register,
        float $actualCashBalance,
        User $actor,
        ?string $notes = null,
    ): CashRegister {
        return DB::transaction(function () use ($register, $actualCashBalance, $actor, $notes): CashRegister {
            /** @var CashRegister $locked */
            $locked = CashRegister::query()->lockForUpdate()->findOrFail($register->id);

            if ($locked->status === CashRegisterStatus::Closed) {
                throw new DomainException('Esta caja ya fue cerrada.');
            }

            $summary = $this->buildSummary($locked);
            $expected = (float) $summary['expected_cash_balance'];
            $actual = round(max(0.0, $actualCashBalance), 2);
            $difference = round($actual - $expected, 2);
            $now = CarbonImmutable::now();

            $locked->forceFill([
                'closed_by_user_id' => $actor->id,
                'closed_at' => $now,
                'expected_cash_balance' => $expected,
                'actual_cash_balance' => $actual,
                'difference' => $difference,
                'status' => CashRegisterStatus::Closed,
                'notes' => filled($notes) ? trim((string) $notes) : $locked->notes,
            ])->save();

            $this->auditLog->record(
                action: 'cash_register.closed',
                description: "Caja #{$locked->id} cerrada. Esperado: \${$expected}, Contado: \${$actual}, Diferencia: \${$difference}.",
                auditable: $locked,
                newValues: [
                    'expected_cash_balance' => $expected,
                    'actual_cash_balance' => $actual,
                    'difference' => $difference,
                ],
                actor: $actor,
            );

            return $locked->fresh();
        });
    }
}
