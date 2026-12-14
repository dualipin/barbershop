<?php

namespace App\Http\Controllers\Admin;

use App\Enums\AppointmentStatus;
use App\Enums\BarberStatus;
use App\Enums\ScheduleBlockStatus;
use App\Enums\ScheduleBlockType;
use App\Exceptions\SlotConflictException;
use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Barber;
use App\Models\Client;
use App\Models\ScheduleBlock;
use App\Models\Service;
use App\Services\AppointmentBookingService;
use App\Services\AuditLogService;
use App\Services\NoShowPolicyService;
use App\Services\ReportExportService;
use App\Services\ReviewService;
use App\Services\SaleService;
use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AgendaController extends Controller
{
    public function __construct(
        private readonly AppointmentBookingService $bookingService,
        private readonly NoShowPolicyService $noShowPolicy,
        private readonly AuditLogService $auditLog,
        private readonly SaleService $saleService,
        private readonly ReviewService $reviewService,
        private readonly ReportExportService $exporter,
    ) {}

    public function index(Request $request): Response
    {
        $view = in_array($request->query('view'), ['day', 'week', 'month', 'list'], true)
            ? (string) $request->query('view')
            : 'day';

        $dateParam = is_string($request->query('date')) && $request->query('date') !== ''
            ? (string) $request->query('date')
            : CarbonImmutable::now()->toDateString();

        $selectedDate = CarbonImmutable::parse($dateParam)->startOfDay();
        $fromParam = is_string($request->query('from')) && $request->query('from') !== ''
            ? CarbonImmutable::parse((string) $request->query('from'))->startOfDay()
            : null;
        $toParam = is_string($request->query('to')) && $request->query('to') !== ''
            ? CarbonImmutable::parse((string) $request->query('to'))->endOfDay()
            : null;

        [$rangeStart, $rangeEnd] = match ($view) {
            'week' => [$selectedDate->startOfWeek(), $selectedDate->endOfWeek()],
            'month' => [$selectedDate->startOfMonth(), $selectedDate->endOfMonth()],
            'list' => [
                $fromParam ?? $selectedDate->startOfDay(),
                $toParam ?? $selectedDate->addDays(14)->endOfDay(),
            ],
            default => [$selectedDate->startOfDay(), $selectedDate->endOfDay()],
        };

        $barberFilter = $request->integer('barber_id') ?: null;
        $serviceFilter = $request->integer('service_id') ?: null;
        $statusFilter = is_string($request->query('status')) ? $request->query('status') : 'all';
        $search = trim((string) $request->query('search', ''));

        $appointments = Appointment::query()
            ->whereBetween('starts_at', [$rangeStart, $rangeEnd])
            ->when($barberFilter !== null, fn ($q) => $q->where('barber_id', $barberFilter))
            ->when($serviceFilter !== null, fn ($q) => $q->where('service_id', $serviceFilter))
            ->when($statusFilter !== 'all' && $statusFilter !== '', fn ($q) => $q->where('status', $statusFilter))
            ->when($search !== '', function ($q) use ($search): void {
                $like = '%'.mb_strtolower($search).'%';
                $q->where(function ($sq) use ($like): void {
                    $sq->whereRaw('LOWER(COALESCE(guest_name, \'\')) LIKE ?', [$like])
                        ->orWhereHas('client', fn ($cq) => $cq->whereRaw('LOWER(name) LIKE ?', [$like]));
                });
            })
            ->with([
                'client:id,name,phone',
                'barber.user:id,name',
                'service:id,name,duration_minutes',
                'sale:id,appointment_id,status',
            ])
            ->orderBy('starts_at')
            ->get()
            ->map(static fn (Appointment $a): array => [
                'id' => $a->id,
                'client_id' => $a->client_id,
                'client_name' => $a->client->name ?? 'Cliente',
                'guest_name' => $a->guest_name,
                'attendee_display' => $a->attendeeDisplayForBarber(),
                'barber_id' => $a->barber_id,
                'barber_name' => $a->barber->user->name ?? 'Barbero',
                'service_id' => $a->service_id,
                'service_name' => $a->service->name ?? 'Servicio',
                'duration_minutes' => $a->service->duration_minutes ?? 30,
                'starts_at' => $a->starts_at->toISOString(),
                'date' => $a->starts_at->toDateString(),
                'time' => $a->starts_at->format('H:i'),
                'status' => $a->status->value,
                'status_label' => $a->status->label(),
                'quoted_price' => (float) $a->quoted_price,
                'has_sale' => $a->sale !== null,
                'notes' => $a->notes,
                'no_show_waived' => $a->no_show_waived_at !== null,
                'reschedule_requested' => $a->reschedule_requested_at !== null,
                'reschedule_request_reason' => $a->reschedule_request_reason,
            ])
            ->values();

        $blocks = ScheduleBlock::query()
            ->where('status', ScheduleBlockStatus::Approved)
            ->where('starts_at', '<=', $rangeEnd)
            ->where(function ($q) use ($rangeStart): void {
                $q->whereNull('ends_at')->orWhere('ends_at', '>=', $rangeStart);
            })
            ->with('barber.user:id,name')
            ->orderBy('starts_at')
            ->get()
            ->map(static fn (ScheduleBlock $b): array => [
                'id' => $b->id,
                'barber_name' => $b->barber?->user->name ?? 'Todo el local',
                'type_label' => $b->type->label(),
                'starts_at' => $b->starts_at->format('d/m/Y H:i'),
                'ends_at' => $b->ends_at?->format('d/m/Y H:i'),
                'reason' => $b->reason,
            ])
            ->values();

        return Inertia::render('admin/agenda', [
            'view' => $view,
            'selectedDate' => $selectedDate->toDateString(),
            'filters' => [
                'barber_id' => $barberFilter,
                'service_id' => $serviceFilter,
                'status' => $statusFilter,
                'search' => $search,
            ],
            'appointments' => $appointments,
            'blocks' => $blocks,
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
                ->where('is_active', true)
                ->orderBy('display_order')
                ->get(['id', 'name', 'duration_minutes', 'appointment_price']),
            'clients' => Client::query()
                ->whereNull('merged_into_client_id')
                ->orderBy('name')
                ->limit(150)
                ->get(['id', 'name', 'phone']),
            'quickChargeConfig' => $this->saleService->getQuickChargeConfig(),
        ]);
    }

    public function storeAppointment(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'client_id' => ['nullable', 'integer', 'exists:clients,id'],
            'new_client_name' => ['nullable', 'string', 'max:120'],
            'new_client_phone' => ['nullable', 'string', 'max:20'],
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'barber_id' => ['required', 'integer', 'exists:barbers,id'],
            'starts_at' => ['required', 'date'],
            'guest_name' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:500'],
            'status' => ['nullable', Rule::in([AppointmentStatus::Confirmed->value, AppointmentStatus::Pending->value])],
        ]);

        if (! empty($validated['client_id'])) {
            $client = Client::query()->findOrFail((int) $validated['client_id']);
        } elseif (filled($validated['new_client_name'] ?? null)) {
            $client = Client::create([
                'name' => trim((string) $validated['new_client_name']),
                'phone' => filled($validated['new_client_phone'] ?? null)
                    ? preg_replace('/\D+/', '', (string) $validated['new_client_phone'])
                    : null,
                'is_provisional' => true,
            ]);
        } else {
            return back()->with('error', 'Selecciona un cliente o escribe el nombre del cliente nuevo.');
        }

        $service = Service::query()->findOrFail((int) $validated['service_id']);
        $barber = Barber::query()->findOrFail((int) $validated['barber_id']);
        $startsAt = CarbonImmutable::parse((string) $validated['starts_at']);
        $initialStatus = ($validated['status'] ?? AppointmentStatus::Confirmed->value) === AppointmentStatus::Pending->value
            ? AppointmentStatus::Pending
            : AppointmentStatus::Confirmed;

        try {
            $this->bookingService->confirmBooking(
                client: $client,
                service: $service,
                barber: $barber,
                startsAt: $startsAt,
                guestName: $validated['guest_name'] ?? null,
                notes: $validated['notes'] ?? null,
                actor: $request->user(),
                isAdminManual: true,
                initialStatus: $initialStatus,
            );
        } catch (SlotConflictException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Cita registrada en la agenda.');
    }

    public function updateAppointment(Request $request, Appointment $appointment): RedirectResponse
    {
        $validated = $request->validate([
            'barber_id' => ['required', 'integer', 'exists:barbers,id'],
            'starts_at' => ['required', 'date'],
            'notes' => ['nullable', 'string', 'max:500'],
            'status' => ['nullable', Rule::in([AppointmentStatus::Confirmed->value, AppointmentStatus::Pending->value])],
        ]);

        $newBarber = Barber::query()->findOrFail((int) $validated['barber_id']);
        $newStartsAt = CarbonImmutable::parse((string) $validated['starts_at']);

        try {
            $updated = $this->bookingService->reschedule(
                appointment: $appointment,
                newBarber: $newBarber,
                newStartsAt: $newStartsAt,
                actor: $request->user(),
                isAdmin: true,
            );

            $updated->forceFill([
                'notes' => filled($validated['notes'] ?? null) ? trim((string) $validated['notes']) : null,
                'status' => isset($validated['status'])
                    ? AppointmentStatus::from((string) $validated['status'])
                    : $updated->status,
            ])->save();
        } catch (SlotConflictException|DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Cita actualizada.');
    }

    public function cancelAppointment(Request $request, Appointment $appointment): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:250'],
        ]);

        try {
            $this->bookingService->cancel(
                appointment: $appointment,
                actor: $request->user(),
                reason: $validated['reason'] ?? 'Cancelada por el administrador',
                isAdmin: true,
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Cita cancelada.');
    }

    public function completeAppointment(Request $request, Appointment $appointment): RedirectResponse
    {
        if (! $appointment->isActive()) {
            return back()->with('error', 'Solo se pueden completar citas activas.');
        }

        $now = CarbonImmutable::now();
        $oldStatus = $appointment->status->value;

        $appointment->forceFill([
            'status' => AppointmentStatus::Completed,
            'active_slot_key' => null,
            'started_at' => $appointment->started_at ?? $now,
            'completed_at' => $now,
        ])->save();

        $this->auditLog->record(
            action: 'appointment.completed',
            description: "El administrador marcó la cita #{$appointment->id} como completada.",
            auditable: $appointment,
            oldValues: ['status' => $oldStatus],
            newValues: ['status' => AppointmentStatus::Completed->value],
            actor: $request->user(),
        );

        $this->reviewService->requestReviewForAppointment($appointment);

        return back()->with('success', 'Cita marcada como completada.');
    }

    public function markNoShow(Request $request, Appointment $appointment): RedirectResponse
    {
        try {
            $this->noShowPolicy->markNoShow($appointment, $request->user(), enforceTolerance: false);
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Cita marcada como "No asistió".');
    }

    public function waiveNoShow(Request $request, Appointment $appointment): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:250'],
        ]);

        try {
            $this->noShowPolicy->waiveNoShow($appointment, $request->user(), $validated['reason'] ?? null);
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Falta anulada correctamente.');
    }

    public function storeBlock(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'barber_id' => ['nullable', 'integer', 'exists:barbers,id'],
            'type' => ['required', Rule::enum(ScheduleBlockType::class)],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $startsAt = CarbonImmutable::parse((string) $validated['starts_at']);
        $endsAt = filled($validated['ends_at'] ?? null)
            ? CarbonImmutable::parse((string) $validated['ends_at'])
            : null;

        $block = ScheduleBlock::create([
            'barber_id' => ! empty($validated['barber_id']) ? (int) $validated['barber_id'] : null,
            'type' => ScheduleBlockType::from((string) $validated['type']),
            'status' => ScheduleBlockStatus::Approved,
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
            'reason' => filled($validated['reason'] ?? null) ? trim((string) $validated['reason']) : null,
            'reported_by_user_id' => $request->user()->id,
            'approved_by_user_id' => $request->user()->id,
        ]);

        $this->auditLog->record(
            action: 'schedule_block.created',
            description: "Bloqueo manual #{$block->id} creado ({$block->type->label()}).",
            auditable: $block,
            actor: $request->user(),
        );

        if ($block->barber_id !== null) {
            $hasAffected = Appointment::query()
                ->where('barber_id', $block->barber_id)
                ->whereIn('status', Appointment::activeStatusValues())
                ->where('starts_at', '<', $endsAt ?? $startsAt->addYear())
                ->where('ends_at', '>', $startsAt)
                ->exists();

            if ($hasAffected) {
                return redirect()->route('admin.absences.show', $block)
                    ->with('status', 'Bloqueo creado. Reasigna las citas afectadas.');
            }
        }

        return back()->with('success', 'Bloqueo registrado.');
    }

    public function destroyBlock(Request $request, ScheduleBlock $scheduleBlock): RedirectResponse
    {
        $id = $scheduleBlock->id;
        $scheduleBlock->delete();

        $this->auditLog->record(
            action: 'schedule_block.deleted',
            description: "Bloqueo manual #{$id} eliminado.",
            actor: $request->user(),
        );

        return back()->with('success', 'Bloqueo eliminado.');
    }

    public function export(Request $request, string $format): HttpResponse|StreamedResponse
    {
        abort_unless(in_array($format, ['pdf', 'xlsx'], true), 404);

        $view = in_array($request->query('view'), ['day', 'week', 'month', 'list'], true)
            ? (string) $request->query('view')
            : 'day';
        $dateParam = is_string($request->query('date')) && $request->query('date') !== ''
            ? (string) $request->query('date')
            : CarbonImmutable::now()->toDateString();
        $selectedDate = CarbonImmutable::parse($dateParam)->startOfDay();
        $fromParam = is_string($request->query('from')) && $request->query('from') !== ''
            ? CarbonImmutable::parse((string) $request->query('from'))->startOfDay()
            : null;
        $toParam = is_string($request->query('to')) && $request->query('to') !== ''
            ? CarbonImmutable::parse((string) $request->query('to'))->endOfDay()
            : null;

        [$rangeStart, $rangeEnd] = match ($view) {
            'week' => [$selectedDate->startOfWeek(), $selectedDate->endOfWeek()],
            'month' => [$selectedDate->startOfMonth(), $selectedDate->endOfMonth()],
            'list' => [
                $fromParam ?? $selectedDate->startOfDay(),
                $toParam ?? $selectedDate->addDays(14)->endOfDay(),
            ],
            default => [$selectedDate->startOfDay(), $selectedDate->endOfDay()],
        };

        $barberFilter = $request->integer('barber_id') ?: null;
        $serviceFilter = $request->integer('service_id') ?: null;
        $statusFilter = is_string($request->query('status')) ? $request->query('status') : 'all';

        $appointments = Appointment::query()
            ->whereBetween('starts_at', [$rangeStart, $rangeEnd])
            ->when($barberFilter !== null, fn ($q) => $q->where('barber_id', $barberFilter))
            ->when($serviceFilter !== null, fn ($q) => $q->where('service_id', $serviceFilter))
            ->when($statusFilter !== 'all' && $statusFilter !== '', fn ($q) => $q->where('status', $statusFilter))
            ->with(['client:id,name', 'barber.user:id,name', 'service:id,name'])
            ->orderBy('starts_at')
            ->get();

        $columns = ['Fecha', 'Hora', 'Cliente', 'Barbero', 'Servicio', 'Estado', 'Precio'];
        $rows = $appointments->map(static fn (Appointment $a): array => [
            $a->starts_at->format('d/m/Y'),
            $a->starts_at->format('H:i'),
            $a->attendeeDisplayForBarber(),
            $a->barber->user->name ?? 'Barbero',
            $a->service->name ?? 'Servicio',
            $a->status->label(),
            round((float) $a->quoted_price, 2),
        ])->values()->all();

        $this->auditLog->record(
            action: 'agenda.exported',
            description: "Exportó agenda ({$format}) del {$rangeStart->format('d/m/Y')} al {$rangeEnd->format('d/m/Y')}.",
            newValues: ['format' => $format, 'count' => count($rows)],
            actor: $request->user(),
        );

        $filtersSummary = ["Rango: {$rangeStart->format('d/m/Y')} - {$rangeEnd->format('d/m/Y')}"];
        if ($format === 'xlsx') {
            return $this->exporter->exportTableExcel('Agenda', 'agenda-'.now()->format('Ymd-His').'.xlsx', $columns, $rows, [6]);
        }

        $pdfRows = array_map(static function (array $r): array {
            $r[6] = '$'.number_format((float) $r[6], 2);

            return $r;
        }, $rows);

        return $this->exporter->exportTablePdf('Agenda de citas', 'agenda-'.now()->format('Ymd-His').'.pdf', $filtersSummary, $columns, $pdfRows, [
            'Total citas' => (string) count($rows),
        ]);
    }
}
