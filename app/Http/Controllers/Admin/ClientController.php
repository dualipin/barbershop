<?php

namespace App\Http\Controllers\Admin;

use App\Enums\AppointmentStatus;
use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Client;
use App\Services\AuditLogService;
use App\Services\ClientMergeService;
use App\Services\NoShowPolicyService;
use App\Services\ReportExportService;
use App\Services\SettingsService;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ClientController extends Controller
{
    public function __construct(
        private readonly NoShowPolicyService $noShowPolicy,
        private readonly SettingsService $settings,
        private readonly ReportExportService $exporter,
        private readonly AuditLogService $auditLog,
        private readonly ClientMergeService $clientMerge,
    ) {}

    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $onlySuspended = $request->boolean('suspended');

        $clients = Client::query()
            ->whereNull('merged_into_client_id')
            ->when($onlySuspended, fn ($q) => $q->whereNotNull('booking_suspended_at'))
            ->when($search !== '', function ($q) use ($search): void {
                $like = '%'.mb_strtolower($search).'%';
                $q->where(function ($sq) use ($like, $search): void {
                    $sq->whereRaw('LOWER(name) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(COALESCE(email, \'\')) LIKE ?', [$like])
                        ->orWhere('phone', 'LIKE', "%{$search}%");
                });
            })
            ->withCount([
                'appointments as total_appointments_count',
                'appointments as active_no_shows_count' => fn ($q) => $q
                    ->where('status', AppointmentStatus::NoShow)
                    ->whereNull('no_show_waived_at'),
            ])
            ->orderByRaw('CASE WHEN booking_suspended_at IS NOT NULL THEN 0 ELSE 1 END')
            ->orderBy('name')
            ->limit(100)
            ->get()
            ->map(static fn (Client $c): array => [
                'id' => $c->id,
                'name' => $c->name,
                'phone' => $c->phone,
                'email' => $c->email,
                'is_provisional' => $c->is_provisional,
                'is_suspended' => $c->isBookingSuspended(),
                'suspension_reason' => $c->booking_suspended_reason,
                'total_appointments' => (int) $c->getAttribute('total_appointments_count'),
                'active_no_shows' => (int) $c->getAttribute('active_no_shows_count'),
            ])
            ->values();

        return Inertia::render('admin/clients', [
            'clients' => $clients,
            'search' => $search,
            'onlySuspended' => $onlySuspended,
        ]);
    }

    public function show(Client $client): Response
    {
        $appointments = Appointment::query()
            ->where('client_id', $client->id)
            ->with(['service:id,name', 'barber.user:id,name'])
            ->orderByDesc('starts_at')
            ->limit(50)
            ->get()
            ->map(static fn (Appointment $a): array => [
                'id' => $a->id,
                'service_name' => $a->service->name ?? 'Servicio',
                'barber_name' => $a->barber->user->name ?? 'Barbero',
                'guest_name' => $a->guest_name,
                'date_time' => $a->starts_at->format('d/m/Y H:i'),
                'status' => $a->status->value,
                'status_label' => $a->status->label(),
                'quoted_price' => $a->quoted_price,
                'no_show_waived' => $a->no_show_waived_at !== null,
                'no_show_waived_reason' => $a->no_show_waived_reason,
            ])
            ->values();

        $phone = $client->phone ?: (string) $this->settings->get('business.phone', '9361033091');
        $digits = preg_replace('/\D+/', '', $phone);

        return Inertia::render('admin/client-show', [
            'client' => [
                'id' => $client->id,
                'name' => $client->name,
                'phone' => $client->phone,
                'email' => $client->email,
                'notes' => $client->notes,
                'is_provisional' => $client->is_provisional,
                'is_suspended' => $client->isBookingSuspended(),
                'suspension_reason' => $client->booking_suspended_reason,
                'suspended_at' => $client->booking_suspended_at?->format('d/m/Y H:i'),
                'whatsapp_url' => $digits !== '' ? "https://wa.me/52{$digits}" : null,
            ],
            'suspension' => $this->noShowPolicy->getSuspensionSummary($client),
            'appointments' => $appointments,
        ]);
    }

    public function reactivate(Request $request, Client $client): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:250'],
        ]);

        $this->noShowPolicy->reactivateClient($client, $request->user(), $validated['reason'] ?? null);

        return back()->with('success', "Reservas en línea reactivadas para {$client->name}.");
    }

    public function merge(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'source_client_id' => ['required', 'integer', 'exists:clients,id'],
            'target_client_id' => ['required', 'integer', 'exists:clients,id', 'different:source_client_id'],
        ], [
            'target_client_id.different' => 'Selecciona dos perfiles distintos para fusionar.',
        ]);

        $source = Client::query()->findOrFail((int) $validated['source_client_id']);
        $target = Client::query()->findOrFail((int) $validated['target_client_id']);

        try {
            $unified = $this->clientMerge->mergeClients($source, $target, $request->user());
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Perfiles fusionados en \"{$unified->name}\" conservando todo el historial.");
    }

    public function export(Request $request, string $format): HttpResponse|StreamedResponse
    {
        abort_unless(in_array($format, ['pdf', 'xlsx'], true), 404);

        $search = trim((string) $request->query('search', ''));
        $onlySuspended = $request->boolean('suspended');

        $clients = Client::query()
            ->whereNull('merged_into_client_id')
            ->when($onlySuspended, fn ($q) => $q->whereNotNull('booking_suspended_at'))
            ->when($search !== '', function ($q) use ($search): void {
                $like = '%'.mb_strtolower($search).'%';
                $q->where(function ($sq) use ($like, $search): void {
                    $sq->whereRaw('LOWER(name) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(COALESCE(email, \'\')) LIKE ?', [$like])
                        ->orWhere('phone', 'LIKE', "%{$search}%");
                });
            })
            ->withCount([
                'appointments as total_appointments_count',
                'appointments as active_no_shows_count' => fn ($q) => $q
                    ->where('status', AppointmentStatus::NoShow)
                    ->whereNull('no_show_waived_at'),
            ])
            ->orderBy('name')
            ->get();

        $columns = ['Nombre', 'Teléfono', 'Correo', 'Tipo', 'Citas', 'Faltas', 'Estado reservas'];
        $rows = $clients->map(static fn (Client $c): array => [
            $c->name,
            $c->phone ?? '—',
            $c->email ?? '—',
            $c->is_provisional ? 'Provisional' : 'Registrado',
            (int) $c->getAttribute('total_appointments_count'),
            (int) $c->getAttribute('active_no_shows_count'),
            $c->isBookingSuspended() ? 'Suspendido' : 'Activo',
        ])->values()->all();

        $this->auditLog->record(
            action: 'clients.exported',
            description: "Exportó directorio de clientes ({$format}).",
            newValues: ['format' => $format, 'count' => count($rows)],
            actor: $request->user(),
        );

        if ($format === 'xlsx') {
            return $this->exporter->exportTableExcel('Clientes', 'clientes-'.now()->format('Ymd-His').'.xlsx', $columns, $rows);
        }

        $filtersSummary = [];
        if ($search !== '') {
            $filtersSummary[] = "Búsqueda: {$search}";
        }
        if ($onlySuspended) {
            $filtersSummary[] = 'Solo suspendidos';
        }

        return $this->exporter->exportTablePdf('Directorio de clientes', 'clientes-'.now()->format('Ymd-His').'.pdf', $filtersSummary, $columns, $rows, [
            'Total clientes' => (string) count($rows),
        ]);
    }
}
