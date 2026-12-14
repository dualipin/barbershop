<?php

namespace App\Http\Controllers\Barber;

use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Service;
use App\Services\SaleService;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BarberWalkInController extends Controller
{
    public function __construct(
        private readonly SaleService $saleService,
    ) {}

    public function index(Request $request): Response
    {
        $user = $request->user();
        $barber = $user->barber()->firstOrFail();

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
            ->get(['id', 'name', 'duration_minutes', 'walk_in_price', 'category'])
            ->sortByDesc(fn (Service $s): int => (int) ($popularCounts[$s->id] ?? 0))
            ->values()
            ->map(static fn (Service $s): array => [
                'id' => $s->id,
                'name' => $s->name,
                'duration_minutes' => $s->duration_minutes,
                'walk_in_price' => (float) $s->walk_in_price,
                'category' => $s->category,
            ]);

        $clients = Client::query()
            ->whereNull('merged_into_client_id')
            ->orderBy('name')
            ->limit(150)
            ->get(['id', 'name', 'phone', 'is_provisional']);

        $undoDeadline = CarbonImmutable::now()->subSeconds(SaleService::UNDO_WINDOW_SECONDS);
        $recentSale = Sale::query()
            ->where('created_by_user_id', $user->id)
            ->where('status', SaleStatus::Paid)
            ->where('paid_at', '>=', $undoDeadline)
            ->with('payments')
            ->latest('paid_at')
            ->first();

        return Inertia::render('barber/walk-in', [
            'barberId' => $barber->id,
            'services' => $services,
            'clients' => $clients,
            'quickChargeConfig' => $this->saleService->getQuickChargeConfig(),
            'recentUndoableSale' => $recentSale ? [
                'id' => $recentSale->id,
                'receipt_number' => $recentSale->receipt_number,
                'total' => (float) $recentSale->total,
                'payment_label' => $recentSale->payments->map(fn ($p) => $p->method->label())->implode(' + '),
                'expires_at' => $recentSale->paid_at->addSeconds(SaleService::UNDO_WINDOW_SECONDS)->toISOString(),
            ] : null,
        ]);
    }
}
