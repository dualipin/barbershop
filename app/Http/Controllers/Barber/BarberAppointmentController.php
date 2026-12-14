<?php

namespace App\Http\Controllers\Barber;

use App\Enums\AppointmentStatus;
use App\Enums\BarberAvailability;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Barber;
use App\Models\User;
use App\Notifications\AppointmentRescheduleRequestedNotification;
use App\Services\AuditLogService;
use App\Services\NoShowPolicyService;
use App\Services\ReviewService;
use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;

class BarberAppointmentController extends Controller
{
    public function __construct(
        private readonly NoShowPolicyService $noShowPolicy,
        private readonly AuditLogService $auditLog,
        private readonly ReviewService $reviewService,
    ) {}

    public function start(Request $request, Appointment $appointment): RedirectResponse
    {
        $barber = $this->assertBarberOwnsAppointment($request->user(), $appointment);

        if (! in_array($appointment->status, [AppointmentStatus::Confirmed, AppointmentStatus::Pending], true)) {
            return back()->with('error', 'Esta cita no puede iniciarse en su estado actual.');
        }

        $now = CarbonImmutable::now();

        $appointment->forceFill([
            'status' => AppointmentStatus::InProgress,
            'started_at' => $now,
        ])->save();

        $barber->forceFill(['availability_status' => BarberAvailability::Busy])->save();

        $this->auditLog->record(
            action: 'appointment.started',
            description: "El barbero {$request->user()->name} inició la cita #{$appointment->id}.",
            auditable: $appointment,
            newValues: ['status' => AppointmentStatus::InProgress->value, 'barber_availability' => BarberAvailability::Busy->value],
            actor: $request->user(),
        );

        return back()->with('success', 'Servicio iniciado. Estado: Ocupado.');
    }

    public function complete(Request $request, Appointment $appointment): RedirectResponse
    {
        $barber = $this->assertBarberOwnsAppointment($request->user(), $appointment);

        if (! in_array($appointment->status, [AppointmentStatus::InProgress, AppointmentStatus::Confirmed], true)) {
            return back()->with('error', 'Esta cita no puede completarse en su estado actual.');
        }

        $now = CarbonImmutable::now();

        $appointment->forceFill([
            'status' => AppointmentStatus::Completed,
            'active_slot_key' => null,
            'started_at' => $appointment->started_at ?? $now,
            'completed_at' => $now,
        ])->save();

        $barber->forceFill(['availability_status' => BarberAvailability::Available])->save();

        $this->reviewService->requestReviewForAppointment($appointment);

        $this->auditLog->record(
            action: 'appointment.completed',
            description: "El barbero {$request->user()->name} completó la cita #{$appointment->id}.",
            auditable: $appointment,
            newValues: ['status' => AppointmentStatus::Completed->value, 'barber_availability' => BarberAvailability::Available->value],
            actor: $request->user(),
        );

        return back()->with('success', 'Servicio completado. Estado: Disponible.');
    }

    public function markNoShow(Request $request, Appointment $appointment): RedirectResponse
    {
        $this->assertBarberOwnsAppointment($request->user(), $appointment);

        try {
            $this->noShowPolicy->markNoShow($appointment, $request->user(), enforceTolerance: true);
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', 'Cita marcada como "No asistió".');
    }

    public function requestReschedule(Request $request, Appointment $appointment): RedirectResponse
    {
        $this->assertBarberOwnsAppointment($request->user(), $appointment);

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:250'],
        ]);

        if (! $appointment->isActive()) {
            return back()->with('error', 'Solo se puede solicitar reprogramación en citas activas.');
        }

        $reason = filled($validated['reason'] ?? null) ? trim((string) $validated['reason']) : null;

        $appointment->forceFill([
            'reschedule_requested_at' => CarbonImmutable::now(),
            'reschedule_request_reason' => $reason,
        ])->save();

        $this->auditLog->record(
            action: 'appointment.reschedule_requested',
            description: "El barbero {$request->user()->name} solicitó reprogramar la cita #{$appointment->id}."
                .($reason ? " Motivo: {$reason}" : ''),
            auditable: $appointment,
            newValues: ['reason' => $reason],
            actor: $request->user(),
        );

        $admins = User::query()
            ->where('role', UserRole::Admin)
            ->where('is_active', true)
            ->get();

        if ($admins->isNotEmpty()) {
            Notification::send($admins, new AppointmentRescheduleRequestedNotification($appointment, $reason));
        }

        return back()->with('success', 'Solicitud de reprogramación enviada al administrador.');
    }

    private function assertBarberOwnsAppointment(User $user, Appointment $appointment): Barber
    {
        $barber = $user->barber()->firstOrFail();

        if ($appointment->barber_id !== $barber->id) {
            abort(403, 'No tienes permiso para operar citas de otro barbero.');
        }

        return $barber;
    }
}
