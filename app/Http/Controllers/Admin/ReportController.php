<?php

namespace App\Http\Controllers\Admin;

use App\Enums\BarberStatus;
use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\Service;
use App\Services\AnalyticsService;
use App\Services\AuditLogService;
use App\Services\ReportExportService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function __construct(
        private readonly AnalyticsService $analytics,
        private readonly ReportExportService $exporter,
        private readonly AuditLogService $auditLog,
    ) {}

    public function index(Request $request): InertiaResponse
    {
        $filters = $this->extractFilters($request);
        $report = $this->analytics->getFullReport($filters);

        return Inertia::render('admin/reports', [
            'report' => $report,
            'filters' => [
                'period' => $filters['period'],
                'from' => $report['range']['from'],
                'to' => $report['range']['to'],
                'barber_id' => $filters['barber_id'] ? (string) $filters['barber_id'] : '',
                'service_id' => $filters['service_id'] ? (string) $filters['service_id'] : '',
                'status' => $filters['status'] ?? 'all',
            ],
            'barbers' => Barber::query()
                ->where('status', '!=', BarberStatus::Inactive->value)
                ->with('user:id,name')
                ->orderBy('display_order')
                ->get()
                ->map(static fn (Barber $b): array => [
                    'id' => $b->id,
                    'name' => $b->user->name ?? 'Barbero',
                ])
                ->values(),
            'services' => Service::query()
                ->orderBy('name')
                ->get(['id', 'name']),
        ]);
    }

    public function exportPdf(Request $request): Response
    {
        $filters = $this->extractFilters($request);
        $report = $this->analytics->getFullReport($filters);
        $summary = $this->buildFiltersSummary($filters, $report);

        $this->auditLog->record(
            action: 'report.exported',
            description: "Exportó reporte integral a PDF ({$report['range']['label']}).",
            newValues: ['format' => 'pdf', 'filters' => $filters],
            actor: $request->user(),
        );

        return $this->exporter->exportFullReportPdf($report, $summary);
    }

    public function exportExcel(Request $request): StreamedResponse
    {
        $filters = $this->extractFilters($request);
        $report = $this->analytics->getFullReport($filters);
        $summary = $this->buildFiltersSummary($filters, $report);

        $this->auditLog->record(
            action: 'report.exported',
            description: "Exportó reporte integral a Excel ({$report['range']['label']}).",
            newValues: ['format' => 'xlsx', 'filters' => $filters],
            actor: $request->user(),
        );

        return $this->exporter->exportFullReportExcel($report, $summary);
    }

    /**
     * @return array{period: string, from: string|null, to: string|null, barber_id: int|null, service_id: int|null, status: string|null}
     */
    private function extractFilters(Request $request): array
    {
        $period = in_array($request->query('period'), ['day', 'week', 'month', 'custom'], true)
            ? (string) $request->query('period')
            : 'month';

        return [
            'period' => $period,
            'from' => is_string($request->query('from')) && $request->query('from') !== '' ? (string) $request->query('from') : null,
            'to' => is_string($request->query('to')) && $request->query('to') !== '' ? (string) $request->query('to') : null,
            'barber_id' => $request->integer('barber_id') ?: null,
            'service_id' => $request->integer('service_id') ?: null,
            'status' => is_string($request->query('status')) && $request->query('status') !== '' ? (string) $request->query('status') : null,
        ];
    }

    /**
     * @param  array{period: string, from: string|null, to: string|null, barber_id: int|null, service_id: int|null, status: string|null}  $filters
     * @param  array<string, mixed>  $report
     * @return array<int, string>
     */
    private function buildFiltersSummary(array $filters, array $report): array
    {
        $summary = ["Rango: {$report['range']['from']} a {$report['range']['to']}"];
        if ($filters['barber_id']) {
            $barberName = Barber::query()->with('user:id,name')->find($filters['barber_id'])?->user?->name;
            if ($barberName) {
                $summary[] = "Barbero: {$barberName}";
            }
        }
        if ($filters['service_id']) {
            $serviceName = Service::query()->find($filters['service_id'])?->name;
            if ($serviceName) {
                $summary[] = "Servicio: {$serviceName}";
            }
        }
        if ($filters['status'] && $filters['status'] !== 'all') {
            $summary[] = "Estado cita: {$filters['status']}";
        }

        return $summary;
    }
}
