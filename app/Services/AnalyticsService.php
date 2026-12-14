<?php

namespace App\Services;

use App\Enums\AdvanceStatus;
use App\Enums\AppointmentStatus;
use App\Enums\AttendanceStatus;
use App\Enums\BarberStatus;
use App\Enums\InventoryMovementType;
use App\Enums\OrderStatus;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Enums\SettlementStatus;
use App\Models\Appointment;
use App\Models\Attendance;
use App\Models\Barber;
use App\Models\BarberAdvance;
use App\Models\BarberSettlement;
use App\Models\InventoryMovement;
use App\Models\Order;
use App\Models\Sale;
use App\Models\SaleDiscount;
use App\Models\SaleItem;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

class AnalyticsService
{
    public function __construct(
        private readonly SettingsService $settings,
    ) {}

    /**
     * @return array{
     *     period: string,
     *     start: CarbonImmutable,
     *     end: CarbonImmutable,
     *     prev_start: CarbonImmutable,
     *     prev_end: CarbonImmutable,
     *     label: string
     * }
     */
    public function resolveDateRange(string $period = 'month', ?string $from = null, ?string $to = null, ?string $referenceDate = null): array
    {
        $ref = $referenceDate ? CarbonImmutable::parse($referenceDate) : CarbonImmutable::now();
        $normalized = in_array($period, ['day', 'week', 'month', 'custom'], true) ? $period : 'month';

        if ($normalized === 'custom') {
            $start = $from ? CarbonImmutable::parse($from)->startOfDay() : $ref->startOfMonth();
            $end = $to ? CarbonImmutable::parse($to)->endOfDay() : $ref->endOfDay();
            if ($end->lt($start)) {
                [$start, $end] = [$end->startOfDay(), $start->endOfDay()];
            }
            $days = max(1, (int) $start->diffInDays($end) + 1);
            $prevEnd = $start->subDay()->endOfDay();
            $prevStart = $prevEnd->subDays($days - 1)->startOfDay();

            return [
                'period' => 'custom',
                'start' => $start,
                'end' => $end,
                'prev_start' => $prevStart,
                'prev_end' => $prevEnd,
                'label' => $start->format('d/m/Y').' – '.$end->format('d/m/Y'),
            ];
        }

        return match ($normalized) {
            'day' => [
                'period' => 'day',
                'start' => $ref->startOfDay(),
                'end' => $ref->endOfDay(),
                'prev_start' => $ref->subDay()->startOfDay(),
                'prev_end' => $ref->subDay()->endOfDay(),
                'label' => 'Hoy ('.$ref->format('d/m/Y').')',
            ],
            'week' => [
                'period' => 'week',
                'start' => $ref->startOfWeek(),
                'end' => $ref->endOfWeek(),
                'prev_start' => $ref->subWeek()->startOfWeek(),
                'prev_end' => $ref->subWeek()->endOfWeek(),
                'label' => 'Semana ('.$ref->startOfWeek()->format('d/m').' – '.$ref->endOfWeek()->format('d/m').')',
            ],
            default => [
                'period' => 'month',
                'start' => $ref->startOfMonth(),
                'end' => $ref->endOfMonth(),
                'prev_start' => $ref->subMonthNoOverflow()->startOfMonth(),
                'prev_end' => $ref->subMonthNoOverflow()->endOfMonth(),
                'label' => ucfirst($ref->translatedFormat('F Y')),
            ],
        };
    }

    /**
     * Summary payload for the Admin Dashboard "Rendimiento" tab.
     *
     * @return array<string, mixed>
     */
    public function getPerformanceSummary(string $period = 'month', ?string $referenceDate = null): array
    {
        $range = $this->resolveDateRange($period, referenceDate: $referenceDate);
        $start = $range['start'];
        $end = $range['end'];

        $currentRevenue = $this->calculateRevenueBetween($start, $end);
        $previousRevenue = $this->calculateRevenueBetween($range['prev_start'], $range['prev_end']);

        $deltaPercent = null;
        if ($previousRevenue > 0) {
            $deltaPercent = round((($currentRevenue - $previousRevenue) / $previousRevenue) * 100, 1);
        } elseif ($currentRevenue > 0) {
            $deltaPercent = 100.0;
        }

        $monthStart = CarbonImmutable::now()->startOfMonth();
        $monthEnd = CarbonImmutable::now()->endOfMonth();
        $monthRevenue = $this->calculateRevenueBetween($monthStart, $monthEnd);
        $goalAmount = round((float) $this->settings->get('commercial.monthly_revenue_goal', 0), 2);
        $goalProgress = $goalAmount > 0 ? round(($monthRevenue / $goalAmount) * 100, 1) : 0.0;

        return [
            'period' => $range['period'],
            'period_label' => $range['label'],
            'date_from' => $start->toDateString(),
            'date_to' => $end->toDateString(),
            'revenue' => [
                'current' => round($currentRevenue, 2),
                'previous' => round($previousRevenue, 2),
                'delta_percent' => $deltaPercent,
            ],
            'monthly_goal' => [
                'goal_amount' => $goalAmount,
                'month_revenue' => round($monthRevenue, 2),
                'progress_percent' => $goalProgress,
                'bar_percent' => min(100.0, max(0.0, $goalProgress)),
            ],
            'clients_breakdown' => $this->getClientsBreakdown($start, $end),
            'top_services' => $this->getTopServices($start, $end, 5),
            'barber_performance' => $this->getBarberPerformance($start, $end),
            'pending_settlements' => $this->getPendingSettlementsSummary(),
        ];
    }

    /**
     * Full operational and financial report for /admin/reportes & exports.
     *
     * @param  array{period?: string|null, from?: string|null, to?: string|null, barber_id?: int|null, service_id?: int|null, status?: string|null}  $filters
     * @return array<string, mixed>
     */
    public function getFullReport(array $filters): array
    {
        $period = (string) ($filters['period'] ?? 'month');
        $range = $this->resolveDateRange($period, $filters['from'] ?? null, $filters['to'] ?? null);
        $start = $range['start'];
        $end = $range['end'];
        $barberId = isset($filters['barber_id']) && (int) $filters['barber_id'] > 0 ? (int) $filters['barber_id'] : null;
        $serviceId = isset($filters['service_id']) && (int) $filters['service_id'] > 0 ? (int) $filters['service_id'] : null;
        $statusFilter = isset($filters['status']) && $filters['status'] !== '' && $filters['status'] !== 'all'
            ? (string) $filters['status']
            : null;

        // 1. Revenue breakdown (POS services, POS products, Web orders not yet in POS sales)
        $paidSaleItems = SaleItem::query()
            ->with(['sale:id,barber_id,order_id,paid_at,tip_amount', 'barber.user:id,name', 'service:id,name', 'product:id,name'])
            ->whereHas('sale', function ($q) use ($start, $end, $barberId): void {
                $q->where('status', SaleStatus::Paid)
                    ->whereBetween('paid_at', [$start, $end]);
                if ($barberId !== null) {
                    $q->where('barber_id', $barberId);
                }
            })
            ->when($serviceId !== null, fn ($q) => $q->where('service_id', $serviceId))
            ->get();

        $servicesRevenue = 0.0;
        $productsRevenue = 0.0;
        $ordersRevenue = 0.0;
        $serviceMap = [];
        $productMap = [];
        $barberRevenueMap = [];

        foreach ($paidSaleItems as $item) {
            $lineTotal = (float) $item->line_total;
            $effectiveBarberId = $item->barber_id ?? $item->sale?->barber_id;
            $barberName = $item->barber?->user->name ?? 'Mostrador';

            if ($item->item_type === SaleItemType::Service) {
                $servicesRevenue += $lineTotal;
                $sKey = (int) ($item->service_id ?? 0);
                if (! isset($serviceMap[$sKey])) {
                    $serviceMap[$sKey] = [
                        'service_id' => $item->service_id,
                        'name' => $item->service->name ?? $item->item_name,
                        'count' => 0,
                        'revenue' => 0.0,
                    ];
                }
                $serviceMap[$sKey]['count'] += $item->quantity;
                $serviceMap[$sKey]['revenue'] = round($serviceMap[$sKey]['revenue'] + $lineTotal, 2);
            } else {
                if ($item->sale?->order_id !== null) {
                    $ordersRevenue += $lineTotal;
                } else {
                    $productsRevenue += $lineTotal;
                }

                $pKey = (int) ($item->product_id ?? 0);
                if (! isset($productMap[$pKey])) {
                    $productMap[$pKey] = [
                        'product_id' => $item->product_id,
                        'name' => $item->product->name ?? $item->item_name,
                        'quantity' => 0,
                        'revenue' => 0.0,
                    ];
                }
                $productMap[$pKey]['quantity'] += $item->quantity;
                $productMap[$pKey]['revenue'] = round($productMap[$pKey]['revenue'] + $lineTotal, 2);
            }

            if ($effectiveBarberId !== null) {
                if (! isset($barberRevenueMap[$effectiveBarberId])) {
                    $barberRevenueMap[$effectiveBarberId] = [
                        'barber_id' => $effectiveBarberId,
                        'name' => $barberName,
                        'services_count' => 0,
                        'revenue' => 0.0,
                        'tips_total' => 0.0,
                    ];
                }
                if ($item->item_type === SaleItemType::Service) {
                    $barberRevenueMap[$effectiveBarberId]['services_count'] += $item->quantity;
                }
                $barberRevenueMap[$effectiveBarberId]['revenue'] = round($barberRevenueMap[$effectiveBarberId]['revenue'] + $lineTotal, 2);
            }
        }

        // Completed appointments without a paid Sale (e.g. completed in agenda without POS charge)
        $unbilledCompletedAppointments = Appointment::query()
            ->where('status', AppointmentStatus::Completed)
            ->whereBetween('starts_at', [$start, $end])
            ->whereDoesntHave('sale', fn ($q) => $q->where('status', SaleStatus::Paid))
            ->when($barberId !== null, fn ($q) => $q->where('barber_id', $barberId))
            ->when($serviceId !== null, fn ($q) => $q->where('service_id', $serviceId))
            ->with(['service:id,name', 'barber.user:id,name'])
            ->get();

        foreach ($unbilledCompletedAppointments as $appt) {
            $price = (float) $appt->quoted_price;
            $servicesRevenue += $price;

            $sKey = (int) $appt->service_id;
            if (! isset($serviceMap[$sKey])) {
                $serviceMap[$sKey] = [
                    'service_id' => $appt->service_id,
                    'name' => $appt->service->name ?? 'Servicio',
                    'count' => 0,
                    'revenue' => 0.0,
                ];
            }
            $serviceMap[$sKey]['count'] += 1;
            $serviceMap[$sKey]['revenue'] = round($serviceMap[$sKey]['revenue'] + $price, 2);

            $bKey = (int) $appt->barber_id;
            if (! isset($barberRevenueMap[$bKey])) {
                $barberRevenueMap[$bKey] = [
                    'barber_id' => $bKey,
                    'name' => $appt->barber->user->name ?? 'Barbero',
                    'services_count' => 0,
                    'revenue' => 0.0,
                    'tips_total' => 0.0,
                ];
            }
            $barberRevenueMap[$bKey]['services_count'] += 1;
            $barberRevenueMap[$bKey]['revenue'] = round($barberRevenueMap[$bKey]['revenue'] + $price, 2);
        }

        // Paid web orders that have not been delivered/converted into a Sale yet
        if ($barberId === null && $serviceId === null) {
            $unlinkedPaidOrders = Order::query()
                ->whereIn('status', [OrderStatus::Paid, OrderStatus::InTransit])
                ->whereBetween('paid_at', [$start, $end])
                ->whereDoesntHave('sale')
                ->with('items')
                ->get();

            foreach ($unlinkedPaidOrders as $order) {
                $ordersRevenue += (float) $order->total;
                foreach ($order->items as $orderItem) {
                    $pKey = (int) $orderItem->product_id;
                    if (! isset($productMap[$pKey])) {
                        $productMap[$pKey] = [
                            'product_id' => $orderItem->product_id,
                            'name' => $orderItem->product_name,
                            'quantity' => 0,
                            'revenue' => 0.0,
                        ];
                    }
                    $productMap[$pKey]['quantity'] += $orderItem->quantity;
                    $productMap[$pKey]['revenue'] = round($productMap[$pKey]['revenue'] + (float) $orderItem->subtotal, 2);
                }
            }
        }

        // 2. Tips summary
        $paidSalesForTips = Sale::query()
            ->where('status', SaleStatus::Paid)
            ->whereBetween('paid_at', [$start, $end])
            ->where('tip_amount', '>', 0)
            ->when($barberId !== null, fn ($q) => $q->where('barber_id', $barberId))
            ->with('barber.user:id,name')
            ->get();

        $tipsTotal = 0.0;
        $tipsByBarberMap = [];
        foreach ($paidSalesForTips as $sale) {
            $tip = (float) $sale->tip_amount;
            $tipsTotal += $tip;
            $bKey = (int) ($sale->barber_id ?? 0);
            $bName = $sale->barber?->user->name ?? 'Mostrador';
            if (! isset($tipsByBarberMap[$bKey])) {
                $tipsByBarberMap[$bKey] = [
                    'barber_id' => $sale->barber_id,
                    'name' => $bName,
                    'tips_total' => 0.0,
                    'sales_count' => 0,
                ];
            }
            $tipsByBarberMap[$bKey]['tips_total'] = round($tipsByBarberMap[$bKey]['tips_total'] + $tip, 2);
            $tipsByBarberMap[$bKey]['sales_count'] += 1;

            if ($sale->barber_id !== null && isset($barberRevenueMap[$sale->barber_id])) {
                $barberRevenueMap[$sale->barber_id]['tips_total'] = round($barberRevenueMap[$sale->barber_id]['tips_total'] + $tip, 2);
            }
        }

        $totalRevenue = round($servicesRevenue + $productsRevenue + $ordersRevenue, 2);

        $byBarber = collect($barberRevenueMap)->sortByDesc('revenue')->values()->all();
        $byService = collect($serviceMap)->sortByDesc('revenue')->values()->all();
        $byProduct = collect($productMap)->sortByDesc('revenue')->values()->all();

        // 3. Appointments comparison
        $apptCounts = Appointment::query()
            ->whereBetween('starts_at', [$start, $end])
            ->when($barberId !== null, fn ($q) => $q->where('barber_id', $barberId))
            ->when($serviceId !== null, fn ($q) => $q->where('service_id', $serviceId))
            ->when($statusFilter !== null, fn ($q) => $q->where('status', $statusFilter))
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->all();

        $completedCount = (int) ($apptCounts[AppointmentStatus::Completed->value] ?? 0);
        $cancelledCount = (int) ($apptCounts[AppointmentStatus::Cancelled->value] ?? 0);
        $noShowCount = (int) ($apptCounts[AppointmentStatus::NoShow->value] ?? 0);
        $pendingCount = (int) ($apptCounts[AppointmentStatus::Pending->value] ?? 0);
        $confirmedCount = (int) ($apptCounts[AppointmentStatus::Confirmed->value] ?? 0);
        $inProgressCount = (int) ($apptCounts[AppointmentStatus::InProgress->value] ?? 0);
        $totalAppts = $completedCount + $cancelledCount + $noShowCount + $pendingCount + $confirmedCount + $inProgressCount;

        // 4. Clients retention
        $clientsRetention = $this->getClientsBreakdown($start, $end);

        // 5. Attendance & punctuality
        $attendances = Attendance::query()
            ->whereBetween('work_date', [$start->toDateString(), $end->toDateString()])
            ->when($barberId !== null, fn ($q) => $q->where('barber_id', $barberId))
            ->with('barber.user:id,name')
            ->get();

        $attByBarber = [];
        $attTotals = ['present' => 0, 'late' => 0, 'absent' => 0, 'excused_absence' => 0, 'total' => 0];
        foreach ($attendances as $att) {
            $bKey = (int) $att->barber_id;
            if (! isset($attByBarber[$bKey])) {
                $attByBarber[$bKey] = [
                    'barber_id' => $bKey,
                    'name' => $att->barber->user->name ?? 'Barbero',
                    'present' => 0,
                    'late' => 0,
                    'absent' => 0,
                    'excused_absence' => 0,
                    'total' => 0,
                    'punctuality_rate' => 0.0,
                ];
            }
            match ($att->status) {
                AttendanceStatus::Present => $attByBarber[$bKey]['present'] += 1,
                AttendanceStatus::Late => $attByBarber[$bKey]['late'] += 1,
                AttendanceStatus::Absent => $attByBarber[$bKey]['absent'] += 1,
                AttendanceStatus::ExcusedAbsence => $attByBarber[$bKey]['excused_absence'] += 1,
            };
            $attTotals[$att->status->value] += 1;
            $attByBarber[$bKey]['total'] += 1;
            $attTotals['total'] += 1;
        }
        foreach ($attByBarber as &$row) {
            $row['punctuality_rate'] = round(($row['present'] / $row['total']) * 100, 1);
        }
        unset($row);

        // 6. Inventory movements
        $movements = InventoryMovement::query()
            ->whereBetween('created_at', [$start, $end])
            ->with(['product:id,name,unit', 'user:id,name'])
            ->latest('created_at')
            ->get();

        $movementSummary = [];
        foreach (InventoryMovementType::cases() as $case) {
            $matching = $movements->where('type', $case);
            $movementSummary[] = [
                'type' => $case->value,
                'label' => $case->label(),
                'count' => $matching->count(),
                'units' => (int) $matching->sum('quantity'),
            ];
        }

        $movementRows = $movements->take(60)->map(static fn (InventoryMovement $m): array => [
            'id' => $m->id,
            'date_time' => $m->created_at->format('d/m/Y H:i'),
            'product_name' => $m->product->name ?? 'Producto',
            'type' => $m->type->value,
            'type_label' => $m->type->label(),
            'quantity' => $m->quantity,
            'stock_after' => $m->stock_after,
            'user_name' => $m->user->name ?? 'Sistema',
            'detail' => $m->detail ?? '—',
        ])->values()->all();

        // 7. Discounts applied by barber
        $discounts = SaleDiscount::query()
            ->whereHas('sale', function ($q) use ($start, $end, $barberId): void {
                $q->whereBetween('created_at', [$start, $end]);
                if ($barberId !== null) {
                    $q->where('barber_id', $barberId);
                }
            })
            ->with([
                'sale:id,receipt_number,barber_id,client_id,created_at',
                'sale.barber.user:id,name',
                'sale.client:id,name',
                'sale.items:id,sale_id,item_name',
                'saleItem:id,item_name',
                'promotion:id,name',
                'appliedBy:id,name',
            ])
            ->latest('id')
            ->get();

        $discountRows = $discounts->map(static function (SaleDiscount $d): array {
            $itemSummary = $d->saleItem->item_name
                ?? $d->sale->items->pluck('item_name')->implode(', ');

            $promoLabel = $d->promotion->name
                ?? ($d->coupon_code ? "Cupón {$d->coupon_code}" : 'Manual');

            return [
                'id' => $d->id,
                'date_time' => $d->created_at?->format('d/m/Y H:i') ?? '—',
                'receipt_number' => $d->sale->receipt_number ?? '—',
                'barber_name' => $d->sale->barber?->user->name ?? ($d->appliedBy->name ?? 'Mostrador'),
                'client_name' => $d->sale->client->name ?? 'Cliente de paso',
                'item_summary' => $itemSummary !== '' ? $itemSummary : 'Venta',
                'original_amount' => round((float) $d->original_amount, 2),
                'discount_amount' => round((float) $d->discount_amount, 2),
                'reason' => $d->reason_type->label().($d->reason_note ? " ({$d->reason_note})" : ''),
                'promotion_or_coupon' => $promoLabel,
                'status' => $d->status->value,
                'status_label' => $d->status->label(),
            ];
        })->values()->all();

        $discountsByBarber = collect($discountRows)
            ->groupBy('barber_name')
            ->map(static fn ($group, string $barberName): array => [
                'barber_name' => $barberName,
                'count' => $group->count(),
                'total_discounted' => round((float) $group->sum('discount_amount'), 2),
            ])
            ->sortByDesc('total_discounted')
            ->values()
            ->all();

        return [
            'range' => [
                'period' => $range['period'],
                'label' => $range['label'],
                'from' => $start->toDateString(),
                'to' => $end->toDateString(),
            ],
            'revenue_summary' => [
                'total' => $totalRevenue,
                'services_revenue' => round($servicesRevenue, 2),
                'products_revenue' => round($productsRevenue, 2),
                'orders_revenue' => round($ordersRevenue, 2),
                'by_barber' => $byBarber,
                'by_service' => $byService,
                'by_product' => $byProduct,
            ],
            'appointments_comparison' => [
                'completed' => $completedCount,
                'cancelled' => $cancelledCount,
                'no_show' => $noShowCount,
                'pending' => $pendingCount,
                'confirmed' => $confirmedCount,
                'in_progress' => $inProgressCount,
                'total' => $totalAppts,
                'completion_rate' => $totalAppts > 0 ? round(($completedCount / $totalAppts) * 100, 1) : 0.0,
                'no_show_rate' => $totalAppts > 0 ? round(($noShowCount / $totalAppts) * 100, 1) : 0.0,
            ],
            'clients_retention' => $clientsRetention,
            'tips_summary' => [
                'total_tips' => round($tipsTotal, 2),
                'by_barber' => collect($tipsByBarberMap)->sortByDesc('tips_total')->values()->all(),
            ],
            'attendance_summary' => [
                'totals' => [
                    ...$attTotals,
                    'punctuality_rate' => $attTotals['total'] > 0
                        ? round(($attTotals['present'] / $attTotals['total']) * 100, 1)
                        : 0.0,
                ],
                'by_barber' => collect($attByBarber)->sortBy('name')->values()->all(),
            ],
            'inventory_movements' => [
                'summary' => $movementSummary,
                'items' => $movementRows,
            ],
            'discounts_by_barber' => [
                'total_discounted' => round((float) collect($discountRows)->sum('discount_amount'), 2),
                'summary' => $discountsByBarber,
                'items' => $discountRows,
            ],
        ];
    }

    private function calculateRevenueBetween(CarbonImmutable $start, CarbonImmutable $end): float
    {
        $salesTotal = (float) Sale::query()
            ->where('status', SaleStatus::Paid)
            ->whereBetween('paid_at', [$start, $end])
            ->sum('total');

        $unlinkedOrdersTotal = (float) Order::query()
            ->whereIn('status', [OrderStatus::Paid, OrderStatus::InTransit])
            ->whereBetween('paid_at', [$start, $end])
            ->whereDoesntHave('sale')
            ->sum('total');

        $unbilledAppointmentsTotal = (float) Appointment::query()
            ->where('status', AppointmentStatus::Completed)
            ->whereBetween('starts_at', [$start, $end])
            ->whereDoesntHave('sale', fn ($q) => $q->where('status', SaleStatus::Paid))
            ->sum('quoted_price');

        return round($salesTotal + $unlinkedOrdersTotal + $unbilledAppointmentsTotal, 2);
    }

    /**
     * @return array{new_clients: int, returning_clients: int, total_unique: int, new_percent: float, returning_percent: float}
     */
    private function getClientsBreakdown(CarbonImmutable $start, CarbonImmutable $end): array
    {
        $saleClientIds = Sale::query()
            ->where('status', SaleStatus::Paid)
            ->whereBetween('paid_at', [$start, $end])
            ->whereNotNull('client_id')
            ->distinct()
            ->pluck('client_id')
            ->all();

        $apptClientIds = Appointment::query()
            ->where('status', AppointmentStatus::Completed)
            ->whereBetween('starts_at', [$start, $end])
            ->distinct()
            ->pluck('client_id')
            ->all();

        $orderClientIds = Order::query()
            ->whereIn('status', [OrderStatus::Paid, OrderStatus::InTransit, OrderStatus::Delivered])
            ->whereBetween('paid_at', [$start, $end])
            ->distinct()
            ->pluck('client_id')
            ->all();

        $activeClientIds = array_values(array_unique(array_merge($saleClientIds, $apptClientIds, $orderClientIds)));
        $totalUnique = count($activeClientIds);

        if ($totalUnique === 0) {
            return [
                'new_clients' => 0,
                'returning_clients' => 0,
                'total_unique' => 0,
                'new_percent' => 0.0,
                'returning_percent' => 0.0,
            ];
        }

        $priorSaleIds = Sale::query()
            ->where('status', SaleStatus::Paid)
            ->where('paid_at', '<', $start)
            ->whereIn('client_id', $activeClientIds)
            ->distinct()
            ->pluck('client_id')
            ->all();

        $priorApptIds = Appointment::query()
            ->where('status', AppointmentStatus::Completed)
            ->where('starts_at', '<', $start)
            ->whereIn('client_id', $activeClientIds)
            ->distinct()
            ->pluck('client_id')
            ->all();

        $priorOrderIds = Order::query()
            ->whereIn('status', [OrderStatus::Paid, OrderStatus::InTransit, OrderStatus::Delivered])
            ->where('paid_at', '<', $start)
            ->whereIn('client_id', $activeClientIds)
            ->distinct()
            ->pluck('client_id')
            ->all();

        $returningIds = array_unique(array_merge($priorSaleIds, $priorApptIds, $priorOrderIds));
        $returningCount = count(array_intersect($activeClientIds, $returningIds));
        $newCount = max(0, $totalUnique - $returningCount);

        return [
            'new_clients' => $newCount,
            'returning_clients' => $returningCount,
            'total_unique' => $totalUnique,
            'new_percent' => round(($newCount / $totalUnique) * 100, 1),
            'returning_percent' => round(($returningCount / $totalUnique) * 100, 1),
        ];
    }

    /**
     * @return array<int, array{service_id: int, name: string, count: int, revenue: float}>
     */
    private function getTopServices(CarbonImmutable $start, CarbonImmutable $end, int $limit = 5): array
    {
        $map = [];

        $saleItems = SaleItem::query()
            ->where('item_type', SaleItemType::Service)
            ->whereNotNull('service_id')
            ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid)->whereBetween('paid_at', [$start, $end]))
            ->with('service:id,name')
            ->get();

        foreach ($saleItems as $item) {
            $sid = (int) $item->service_id;
            if (! isset($map[$sid])) {
                $map[$sid] = [
                    'service_id' => $sid,
                    'name' => $item->service->name ?? $item->item_name,
                    'count' => 0,
                    'revenue' => 0.0,
                ];
            }
            $map[$sid]['count'] += $item->quantity;
            $map[$sid]['revenue'] = round($map[$sid]['revenue'] + (float) $item->line_total, 2);
        }

        $unbilledAppts = Appointment::query()
            ->where('status', AppointmentStatus::Completed)
            ->whereBetween('starts_at', [$start, $end])
            ->whereDoesntHave('sale', fn ($q) => $q->where('status', SaleStatus::Paid))
            ->with('service:id,name')
            ->get();

        foreach ($unbilledAppts as $appt) {
            $sid = (int) $appt->service_id;
            if (! isset($map[$sid])) {
                $map[$sid] = [
                    'service_id' => $sid,
                    'name' => $appt->service->name ?? 'Servicio',
                    'count' => 0,
                    'revenue' => 0.0,
                ];
            }
            $map[$sid]['count'] += 1;
            $map[$sid]['revenue'] = round($map[$sid]['revenue'] + (float) $appt->quoted_price, 2);
        }

        return collect($map)
            ->sort(static fn (array $a, array $b): int => [$b['count'], $b['revenue']] <=> [$a['count'], $a['revenue']])
            ->take($limit)
            ->values()
            ->all();
    }

    /**
     * @return array<int, array{barber_id: int, name: string, services_count: int, revenue: float, tips_total: float, is_top_earner: bool}>
     */
    private function getBarberPerformance(CarbonImmutable $start, CarbonImmutable $end): array
    {
        $barbers = Barber::query()
            ->whereIn('status', [BarberStatus::Active->value, BarberStatus::OnLeave->value])
            ->with('user:id,name')
            ->orderBy('display_order')
            ->get();

        $rows = [];
        foreach ($barbers as $barber) {
            $saleItems = SaleItem::query()
                ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid)->whereBetween('paid_at', [$start, $end]))
                ->where(function ($q) use ($barber): void {
                    $q->where('barber_id', $barber->id)
                        ->orWhere(function (Builder $sq) use ($barber): void {
                            $sq->whereNull('barber_id')
                                ->whereHas('sale', fn ($ssq) => $ssq->where('barber_id', $barber->id));
                        });
                })
                ->get();

            $servicesCount = (int) $saleItems->where('item_type', SaleItemType::Service)->sum('quantity');
            $revenue = (float) $saleItems->sum('line_total');

            $unbilledAppts = Appointment::query()
                ->where('barber_id', $barber->id)
                ->where('status', AppointmentStatus::Completed)
                ->whereBetween('starts_at', [$start, $end])
                ->whereDoesntHave('sale', fn ($q) => $q->where('status', SaleStatus::Paid))
                ->get();

            $servicesCount += $unbilledAppts->count();
            $revenue += (float) $unbilledAppts->sum('quoted_price');

            $tipsTotal = (float) Sale::query()
                ->where('barber_id', $barber->id)
                ->where('status', SaleStatus::Paid)
                ->whereBetween('paid_at', [$start, $end])
                ->sum('tip_amount');

            $rows[] = [
                'barber_id' => $barber->id,
                'name' => $barber->user->name ?? 'Barbero',
                'services_count' => $servicesCount,
                'revenue' => round($revenue, 2),
                'tips_total' => round($tipsTotal, 2),
                'is_top_earner' => false,
            ];
        }

        usort($rows, static fn (array $a, array $b): int => [$b['revenue'], $b['services_count']] <=> [$a['revenue'], $a['services_count']]);

        if (count($rows) > 0 && $rows[0]['revenue'] > 0) {
            $rows[0]['is_top_earner'] = true;
        }

        return $rows;
    }

    /**
     * @return array{barbers_pending_count: int, total_pending_amount: float}
     */
    private function getPendingSettlementsSummary(): array
    {
        $barbers = Barber::query()
            ->where('status', '!=', BarberStatus::Inactive->value)
            ->get(['id']);

        $pendingBarbersCount = 0;
        $totalPendingAmount = 0.0;

        foreach ($barbers as $barber) {
            $pendingSettlementSum = (float) BarberSettlement::query()
                ->where('barber_id', $barber->id)
                ->where('status', SettlementStatus::Pending)
                ->sum('final_amount');

            $unsettledCommissions = (float) SaleItem::query()
                ->where('barber_id', $barber->id)
                ->where('item_type', SaleItemType::Service)
                ->whereNull('settlement_id')
                ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid))
                ->sum('commission_amount');

            $unsettledTips = (float) Sale::query()
                ->where('barber_id', $barber->id)
                ->where('status', SaleStatus::Paid)
                ->whereNull('tip_settlement_id')
                ->sum('tip_amount');

            $pendingAdvances = (float) BarberAdvance::query()
                ->where('barber_id', $barber->id)
                ->where('status', AdvanceStatus::Pending)
                ->whereNull('settlement_id')
                ->sum('amount');

            $unsettledNet = max(0.0, round($unsettledCommissions + $unsettledTips - $pendingAdvances, 2));
            $barberPending = round($pendingSettlementSum + $unsettledNet, 2);

            if ($barberPending > 0) {
                $pendingBarbersCount++;
                $totalPendingAmount += $barberPending;
            }
        }

        return [
            'barbers_pending_count' => $pendingBarbersCount,
            'total_pending_amount' => round($totalPendingAmount, 2),
        ];
    }
}
