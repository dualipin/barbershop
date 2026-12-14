<?php

namespace App\Http\Controllers\Admin;

use App\Enums\BarberStatus;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\Client;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Service;
use App\Services\SaleService;
use Carbon\CarbonImmutable;
use Inertia\Inertia;
use Inertia\Response;

class WalkInController extends Controller
{
    public function __construct(
        private readonly SaleService $saleService,
    ) {}

    public function index(): Response
    {
        $popularCounts = SaleItem::query()
            ->where('item_type', SaleItemType::Service)
            ->whereNotNull('service_id')
            ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid))
            ->selectRaw('service_id, SUM(quantity) as total')
            ->groupBy('service_id')
            ->pluck('total', 'service_id');

        $services = Service::query()
            ->where('is_active', true)
            ->orderBy('display_order')
            ->get(['id', 'name', 'duration_minutes', 'walk_in_price', 'appointment_price', 'category'])
            ->sortByDesc(fn (Service $s): int => (int) ($popularCounts[$s->id] ?? 0))
            ->values()
            ->map(static fn (Service $s): array => [
                'id' => $s->id,
                'name' => $s->name,
                'duration_minutes' => $s->duration_minutes,
                'walk_in_price' => (float) $s->walk_in_price,
                'category' => $s->category,
            ]);

        $barbers = Barber::query()
            ->where('status', BarberStatus::Active)
            ->with('user:id,name')
            ->orderBy('display_order')
            ->get()
            ->map(static fn (Barber $b): array => [
                'id' => $b->id,
                'name' => $b->user?->name ?? 'Barbero',
                'availability_label' => $b->availability_status->label(),
            ])
            ->values();

        $clients = Client::query()
            ->whereNull('merged_into_client_id')
            ->orderBy('name')
            ->limit(200)
            ->get(['id', 'name', 'phone', 'is_provisional']);

        $todayWalkIns = Sale::query()
            ->whereNull('appointment_id')
            ->whereDate('created_at', CarbonImmutable::now()->toDateString())
            ->with(['client:id,name', 'barber.user:id,name', 'items', 'payments'])
            ->latest('id')
            ->limit(15)
            ->get()
            ->map(static fn (Sale $s): array => [
                'id' => $s->id,
                'receipt_number' => $s->receipt_number,
                'client_name' => $s->client?->name ?? 'Cliente de paso',
                'barber_name' => $s->barber?->user?->name ?? 'Mostrador',
                'items_summary' => $s->items->pluck('item_name')->implode(', '),
                'total' => (float) $s->total,
                'status' => $s->status->value,
                'status_label' => $s->status->label(),
                'created_at' => $s->created_at?->format('H:i'),
            ])
            ->values();

        return Inertia::render('admin/walk-in', [
            'services' => $services,
            'barbers' => $barbers,
            'clients' => $clients,
            'quickChargeConfig' => $this->saleService->getQuickChargeConfig(),
            'todayWalkIns' => $todayWalkIns,
        ]);
    }
}
