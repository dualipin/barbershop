<?php

namespace App\Http\Controllers\Admin;

use App\Enums\AdvanceStatus;
use App\Enums\BarberStatus;
use App\Enums\PaymentMethod;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Enums\SettlementStatus;
use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\BarberAdvance;
use App\Models\BarberSettlement;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Services\AuditLogService;
use App\Services\ReportExportService;
use App\Services\SettlementService;
use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SettlementController extends Controller
{
    public function __construct(
        private readonly SettlementService $settlementService,
        private readonly ReportExportService $exporter,
        private readonly AuditLogService $auditLog,
    ) {}

    public function index(Request $request): Response
    {
        $period = in_array($request->query('period'), ['day', 'week', 'month'], true)
            ? (string) $request->query('period')
            : 'day';
        $dateStr = is_string($request->query('date')) && $request->query('date') !== ''
            ? (string) $request->query('date')
            : CarbonImmutable::now()->toDateString();

        $selectedDate = CarbonImmutable::parse($dateStr)->startOfDay();
        [$rangeStart, $rangeEnd] = match ($period) {
            'week' => [$selectedDate->startOfWeek(), $selectedDate->endOfWeek()],
            'month' => [$selectedDate->startOfMonth(), $selectedDate->endOfMonth()],
            default => [$selectedDate->startOfDay(), $selectedDate->endOfDay()],
        };

        $barbers = Barber::query()
            ->where('status', '!=', BarberStatus::Inactive->value)
            ->with('user:id,name')
            ->orderBy('display_order')
            ->get();

        $barberRows = $barbers->map(function (Barber $barber) use ($selectedDate, $rangeStart, $rangeEnd): array {
            $pendingSettlement = BarberSettlement::query()
                ->where('barber_id', $barber->id)
                ->whereDate('settlement_date', $selectedDate->toDateString())
                ->where('status', SettlementStatus::Pending)
                ->first();

            $paidTodaySettlement = BarberSettlement::query()
                ->where('barber_id', $barber->id)
                ->whereDate('settlement_date', $selectedDate->toDateString())
                ->where('status', SettlementStatus::Paid)
                ->latest('id')
                ->first();

            $unsettledCommissions = (float) SaleItem::query()
                ->where('barber_id', $barber->id)
                ->where('item_type', SaleItemType::Service)
                ->whereNull('settlement_id')
                ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid)->where('paid_at', '<=', $selectedDate->endOfDay()))
                ->sum('commission_amount');

            $unsettledTips = (float) Sale::query()
                ->where('barber_id', $barber->id)
                ->where('status', SaleStatus::Paid)
                ->whereNull('tip_settlement_id')
                ->where('paid_at', '<=', $selectedDate->endOfDay())
                ->sum('tip_amount');

            $pendingAdvances = (float) BarberAdvance::query()
                ->where('barber_id', $barber->id)
                ->where('status', AdvanceStatus::Pending)
                ->whereDate('advance_date', '<=', $selectedDate->toDateString())
                ->sum('amount');

            $periodCommissions = (float) SaleItem::query()
                ->where('barber_id', $barber->id)
                ->where('item_type', SaleItemType::Service)
                ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid)->whereBetween('paid_at', [$rangeStart, $rangeEnd]))
                ->sum('commission_amount');

            $periodTips = (float) Sale::query()
                ->where('barber_id', $barber->id)
                ->where('status', SaleStatus::Paid)
                ->whereBetween('paid_at', [$rangeStart, $rangeEnd])
                ->sum('tip_amount');

            $periodServices = (int) SaleItem::query()
                ->where('barber_id', $barber->id)
                ->where('item_type', SaleItemType::Service)
                ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid)->whereBetween('paid_at', [$rangeStart, $rangeEnd]))
                ->sum('quantity');

            $activeSettlement = $pendingSettlement ?? $paidTodaySettlement;

            return [
                'barber_id' => $barber->id,
                'barber_name' => $barber->user?->name ?? 'Barbero',
                'commission_rate' => (float) $barber->commission_rate,
                'period_services' => $periodServices,
                'period_commissions' => round($periodCommissions, 2),
                'period_tips' => round($periodTips, 2),
                'live_commissions' => round($unsettledCommissions, 2),
                'live_tips' => round($unsettledTips, 2),
                'live_advances' => round($pendingAdvances, 2),
                'live_net' => round($unsettledCommissions + $unsettledTips - $pendingAdvances, 2),
                'settlement' => $activeSettlement ? [
                    'id' => $activeSettlement->id,
                    'status' => $activeSettlement->status->value,
                    'status_label' => $activeSettlement->status->label(),
                    'commissions_total' => (float) $activeSettlement->commissions_total,
                    'tips_total' => (float) $activeSettlement->tips_total,
                    'advances_deducted' => (float) $activeSettlement->advances_deducted,
                    'calculated_amount' => (float) $activeSettlement->calculated_amount,
                    'final_amount' => (float) $activeSettlement->final_amount,
                    'adjustment_note' => $activeSettlement->adjustment_note,
                    'paid_at' => $activeSettlement->paid_at?->format('d/m/Y H:i'),
                ] : null,
            ];
        })->values();

        $history = BarberSettlement::query()
            ->with(['barber.user:id,name', 'paidBy:id,name'])
            ->latest('settlement_date')
            ->latest('id')
            ->limit(40)
            ->get()
            ->map(static fn (BarberSettlement $s): array => [
                'id' => $s->id,
                'barber_id' => $s->barber_id,
                'barber_name' => $s->barber?->user?->name ?? 'Barbero',
                'date' => $s->settlement_date->format('d/m/Y'),
                'commissions_total' => (float) $s->commissions_total,
                'tips_total' => (float) $s->tips_total,
                'advances_deducted' => (float) $s->advances_deducted,
                'calculated_amount' => (float) $s->calculated_amount,
                'final_amount' => (float) $s->final_amount,
                'adjustment_note' => $s->adjustment_note,
                'status' => $s->status->value,
                'status_label' => $s->status->label(),
                'paid_by' => $s->paidBy?->name,
                'paid_at' => $s->paid_at?->format('d/m/Y H:i'),
            ])
            ->values();

        $advances = BarberAdvance::query()
            ->with(['barber.user:id,name', 'recordedBy:id,name'])
            ->latest('advance_date')
            ->latest('id')
            ->limit(30)
            ->get()
            ->map(static fn (BarberAdvance $a): array => [
                'id' => $a->id,
                'barber_id' => $a->barber_id,
                'barber_name' => $a->barber?->user?->name ?? 'Barbero',
                'amount' => (float) $a->amount,
                'advance_date' => $a->advance_date->format('d/m/Y'),
                'notes' => $a->notes,
                'status' => $a->status->value,
                'status_label' => $a->status->label(),
                'recorded_by' => $a->recordedBy?->name ?? 'Admin',
            ])
            ->values();

        return Inertia::render('admin/settlements', [
            'period' => $period,
            'selectedDate' => $selectedDate->toDateString(),
            'barberRows' => $barberRows,
            'history' => $history,
            'advances' => $advances,
        ]);
    }

    public function calculate(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'barber_id' => ['required', 'integer', 'exists:barbers,id'],
            'date' => ['required', 'date'],
        ]);

        $barber = Barber::query()->with('user')->findOrFail((int) $validated['barber_id']);
        $date = CarbonImmutable::parse((string) $validated['date']);

        $this->settlementService->calculateForBarber($barber, $date, $request->user());

        return back()->with('success', "Liquidación calculada para {$barber->user?->name}.");
    }

    public function adjustAmount(Request $request, BarberSettlement $settlement): RedirectResponse
    {
        $validated = $request->validate([
            'final_amount' => ['required', 'numeric'],
            'adjustment_note' => ['nullable', 'string', 'max:250'],
        ]);

        try {
            $this->settlementService->adjustAmount(
                $settlement,
                (float) $validated['final_amount'],
                $validated['adjustment_note'] ?? null,
                $request->user(),
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Monto de liquidación actualizado.');
    }

    public function markPaid(Request $request, BarberSettlement $settlement): RedirectResponse
    {
        $validated = $request->validate([
            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
        ]);

        try {
            $this->settlementService->markPaid(
                $settlement,
                PaymentMethod::from((string) $validated['payment_method']),
                $request->user(),
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Liquidación marcada como pagada y notificada al barbero.');
    }

    public function storeAdvance(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'barber_id' => ['required', 'integer', 'exists:barbers,id'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'advance_date' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:250'],
            'payment_method' => ['required', Rule::enum(PaymentMethod::class)],
        ]);

        $barber = Barber::query()->with('user')->findOrFail((int) $validated['barber_id']);

        $this->settlementService->recordAdvance(
            $barber,
            (float) $validated['amount'],
            (string) $validated['advance_date'],
            $validated['notes'] ?? null,
            PaymentMethod::from((string) $validated['payment_method']),
            $request->user(),
        );

        return back()->with('success', "Adelanto registrado para {$barber->user?->name} y descontado en caja.");
    }

    public function export(Request $request, string $format): HttpResponse|StreamedResponse
    {
        abort_unless(in_array($format, ['pdf', 'xlsx'], true), 404);

        $dateStr = is_string($request->query('date')) && $request->query('date') !== ''
            ? (string) $request->query('date')
            : CarbonImmutable::now()->toDateString();
        $selectedDate = CarbonImmutable::parse($dateStr)->startOfDay();

        $settlements = BarberSettlement::query()
            ->with('barber.user:id,name')
            ->orderByDesc('settlement_date')
            ->limit(100)
            ->get();

        $columns = ['Fecha', 'Barbero', 'Comisiones', 'Propinas', 'Adelantos', 'Total final', 'Estado'];
        $rows = $settlements->map(static fn (BarberSettlement $s): array => [
            $s->settlement_date->format('d/m/Y'),
            $s->barber->user->name ?? 'Barbero',
            round((float) $s->commissions_total, 2),
            round((float) $s->tips_total, 2),
            round((float) $s->advances_deducted, 2),
            round((float) $s->final_amount, 2),
            $s->status->label(),
        ])->values()->all();

        $this->auditLog->record(
            action: 'settlements.exported',
            description: "Exportó liquidaciones ({$format}) con fecha base {$selectedDate->format('d/m/Y')}.",
            newValues: ['format' => $format, 'count' => count($rows)],
            actor: $request->user(),
        );

        if ($format === 'xlsx') {
            return $this->exporter->exportTableExcel('Liquidaciones', 'liquidaciones-'.now()->format('Ymd-His').'.xlsx', $columns, $rows, [2, 3, 4, 5]);
        }

        $pdfRows = array_map(static function (array $r): array {
            foreach ([2, 3, 4, 5] as $idx) {
                $r[$idx] = '$'.number_format((float) $r[$idx], 2);
            }

            return $r;
        }, $rows);

        return $this->exporter->exportTablePdf('Liquidaciones del equipo', 'liquidaciones-'.now()->format('Ymd-His').'.pdf', ["Fecha corte: {$selectedDate->format('d/m/Y')}"], $columns, $pdfRows, [
            'Registros' => (string) count($rows),
        ]);
    }
}
