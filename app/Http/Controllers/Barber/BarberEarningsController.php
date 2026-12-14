<?php

namespace App\Http\Controllers\Barber;

use App\Http\Controllers\Controller;
use App\Services\SettlementService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BarberEarningsController extends Controller
{
    public function __construct(
        private readonly SettlementService $settlementService,
    ) {}

    public function index(Request $request): Response
    {
        $barber = $request->user()->barber()->firstOrFail();
        $filter = in_array($request->query('filter'), ['all', 'appointment', 'walk_in'], true)
            ? (string) $request->query('filter')
            : 'all';

        $earnings = $this->settlementService->getBarberEarnings($barber, $filter);

        return Inertia::render('barber/earnings', [
            'commissionRate' => (float) $barber->commission_rate,
            'filter' => $filter,
            'summaries' => $earnings['summaries'],
            'services' => $earnings['services'],
            'settlements' => $earnings['settlements'],
            'advances' => $earnings['advances'],
        ]);
    }
}
