<?php

namespace App\Http\Controllers\Barber;

use App\Enums\ScheduleBlockStatus;
use App\Enums\ScheduleBlockType;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\ScheduleBlock;
use App\Models\User;
use App\Notifications\BarberAbsenceReportedNotification;
use App\Services\AuditLogService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;
use Inertia\Inertia;
use Inertia\Response;

class BarberAbsenceController extends Controller
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function index(Request $request): Response
    {
        $barber = $request->user()->barber()->firstOrFail();

        $blocks = ScheduleBlock::query()
            ->where('barber_id', $barber->id)
            ->orderByDesc('starts_at')
            ->limit(20)
            ->get()
            ->map(static fn (ScheduleBlock $b): array => [
                'id' => $b->id,
                'type' => $b->type->label(),
                'status' => $b->status->value,
                'status_label' => $b->status->label(),
                'starts_at' => $b->starts_at->toDateString(),
                'ends_at' => $b->ends_at?->toDateString(),
                'reason' => $b->reason,
            ])
            ->values();

        return Inertia::render('barber/absences', [
            'absences' => $blocks,
        ]);
    }

    public function affectedAppointments(Request $request): JsonResponse
    {
        $barber = $request->user()->barber()->firstOrFail();

        $validated = $request->validate([
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
        ]);

        $start = CarbonImmutable::parse((string) $validated['start_date'])->startOfDay();
        $end = CarbonImmutable::parse((string) ($validated['end_date'] ?? $validated['start_date']))->endOfDay();

        $appointments = Appointment::query()
            ->where('barber_id', $barber->id)
            ->whereIn('status', Appointment::activeStatusValues())
            ->where('starts_at', '<', $end)
            ->where('ends_at', '>', $start)
            ->with(['client:id,name', 'service:id,name'])
            ->orderBy('starts_at')
            ->get();

        return response()->json([
            'count' => $appointments->count(),
            'appointments' => $appointments->map(static fn (Appointment $a): array => [
                'id' => $a->id,
                'attendee' => $a->attendeeDisplayForBarber(),
                'service' => $a->service->name ?? 'Servicio',
                'date_time' => $a->starts_at->format('d/m/Y H:i'),
            ])->values(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        $barber = $user->barber()->firstOrFail();

        $validated = $request->validate([
            'start_date' => ['required', 'date', 'after_or_equal:today'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $start = CarbonImmutable::parse((string) $validated['start_date'])->startOfDay();
        $end = CarbonImmutable::parse((string) ($validated['end_date'] ?? $validated['start_date']))->endOfDay();

        $affectedCount = Appointment::query()
            ->where('barber_id', $barber->id)
            ->whereIn('status', Appointment::activeStatusValues())
            ->where('starts_at', '<', $end)
            ->where('ends_at', '>', $start)
            ->count();

        $block = ScheduleBlock::create([
            'barber_id' => $barber->id,
            'type' => ScheduleBlockType::AbsenceNotice,
            'status' => ScheduleBlockStatus::Pending,
            'starts_at' => $start,
            'ends_at' => $end,
            'reason' => filled($validated['reason'] ?? null) ? trim((string) $validated['reason']) : null,
            'reported_by_user_id' => $user->id,
        ]);

        $this->auditLog->record(
            action: 'barber.absence_reported',
            description: "El barbero {$user->name} reportó ausencia del {$start->format('d/m/Y')} al {$end->format('d/m/Y')} ({$affectedCount} citas afectadas).",
            auditable: $block,
            newValues: [
                'starts_at' => $start->toISOString(),
                'ends_at' => $end->toISOString(),
                'affected_count' => $affectedCount,
            ],
            actor: $user,
        );

        $admins = User::query()
            ->where('role', UserRole::Admin)
            ->where('is_active', true)
            ->get();

        if ($admins->isNotEmpty()) {
            Notification::send($admins, new BarberAbsenceReportedNotification($block, $affectedCount));
        }

        return back()->with('success', 'Aviso de ausencia enviado al administrador.');
    }
}
