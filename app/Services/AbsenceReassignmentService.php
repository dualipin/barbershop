<?php

namespace App\Services;

use App\Enums\AppointmentStatus;
use App\Enums\BarberStatus;
use App\Enums\ScheduleBlockStatus;
use App\Models\Appointment;
use App\Models\Barber;
use App\Models\ScheduleBlock;
use App\Models\User;
use App\Notifications\AppointmentUpdatedNotification;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class AbsenceReassignmentService
{
    public function __construct(
        private readonly AvailabilityService $availability,
        private readonly AuditLogService $auditLog,
    ) {}

    /**
     * @return Collection<int, Appointment>
     */
    public function getAffectedAppointments(ScheduleBlock $block): Collection
    {
        if ($block->barber_id === null) {
            return new Collection;
        }

        $start = CarbonImmutable::instance($block->starts_at);
        $end = $block->ends_at
            ? CarbonImmutable::instance($block->ends_at)
            : $start->addYear();

        return Appointment::query()
            ->where('barber_id', $block->barber_id)
            ->whereIn('status', Appointment::activeStatusValues())
            ->where('starts_at', '<', $end)
            ->where('ends_at', '>', $start)
            ->with(['client.user:id,name,email', 'service:id,name,duration_minutes', 'barber.user:id,name'])
            ->orderBy('starts_at')
            ->get();
    }

    /**
     * Build automatic reassignment suggestions for all affected appointments.
     *
     * @return array<int, array{
     *     appointment: array<string, mixed>,
     *     strategy: 'reassign_same_time'|'move_same_day'|'cancel_saturated',
     *     suggested_barber_id: int|null,
     *     suggested_barber_name: string|null,
     *     suggested_starts_at: string|null,
     *     suggested_time: string|null,
     *     alternative_barbers: array<int, array{id: int, name: string}>,
     *     same_day_options: array<int, array<string, mixed>>,
     *     rebook_url: string
     * }>
     */
    public function buildReassignmentPlan(ScheduleBlock $block): array
    {
        $affected = $this->getAffectedAppointments($block);
        $plan = [];

        foreach ($affected as $appointment) {
            $service = $appointment->service;
            $startsAt = CarbonImmutable::instance($appointment->starts_at);
            $endsAt = CarbonImmutable::instance($appointment->ends_at);
            $absentBarberId = $appointment->barber_id;

            // Find all active barbers able to perform the service at the exact same time
            $candidates = Barber::query()
                ->where('id', '!=', $absentBarberId)
                ->where('status', BarberStatus::Active)
                ->whereHas('user', fn ($q) => $q->where('is_active', true))
                ->whereHas('services', fn ($q) => $q->where('services.id', $service->id))
                ->with('user:id,name')
                ->withCount([
                    'appointments as day_load' => fn ($q) => $q
                        ->whereIn('status', Appointment::activeStatusValues())
                        ->whereDate('starts_at', $startsAt->toDateString()),
                ])
                ->orderBy('day_load')
                ->orderBy('display_order')
                ->get();

            $sameTimeBarbers = [];
            foreach ($candidates as $candidate) {
                if ($this->availability->isBarberAvailableForSlot(
                    $candidate,
                    $service,
                    $startsAt,
                    $endsAt,
                    excludeAppointmentId: $appointment->id,
                    ignoreAdvanceRule: true,
                )) {
                    $sameTimeBarbers[] = [
                        'id' => $candidate->id,
                        'name' => $candidate->user->name ?? 'Barbero',
                    ];
                }
            }

            $sameDayOptions = $this->availability->findNearestSlots(
                service: $service,
                preferredBarber: null,
                targetStartsAt: $startsAt,
                limit: 8,
                excludeAppointmentId: $appointment->id,
                sameDayOnly: true,
                excludeBarberId: $absentBarberId,
                ignoreAdvanceRule: true,
            );

            if (count($sameTimeBarbers) > 0) {
                $strategy = 'reassign_same_time';
                $suggestedBarberId = $sameTimeBarbers[0]['id'];
                $suggestedBarberName = $sameTimeBarbers[0]['name'];
                $suggestedStartsAt = $startsAt->toISOString();
                $suggestedTime = $startsAt->format('H:i');
            } elseif (count($sameDayOptions) > 0) {
                $strategy = 'move_same_day';
                $suggestedBarberId = $sameDayOptions[0]['barber_id'];
                $suggestedBarberName = $sameDayOptions[0]['barber_name'];
                $suggestedStartsAt = $sameDayOptions[0]['starts_at'];
                $suggestedTime = $sameDayOptions[0]['time'];
            } else {
                $strategy = 'cancel_saturated';
                $suggestedBarberId = null;
                $suggestedBarberName = null;
                $suggestedStartsAt = null;
                $suggestedTime = null;
            }

            $plan[] = [
                'appointment' => [
                    'id' => $appointment->id,
                    'client_name' => $appointment->client->name ?? 'Cliente',
                    'guest_name' => $appointment->guest_name,
                    'attendee_display' => $appointment->attendeeDisplayForBarber(),
                    'service_id' => $service->id,
                    'service_name' => $service->name,
                    'starts_at' => $startsAt->toISOString(),
                    'date_label' => $startsAt->translatedFormat('D d/m/Y'),
                    'time_label' => $startsAt->format('H:i'),
                    'status' => $appointment->status->value,
                ],
                'strategy' => $strategy,
                'suggested_barber_id' => $suggestedBarberId,
                'suggested_barber_name' => $suggestedBarberName,
                'suggested_starts_at' => $suggestedStartsAt,
                'suggested_time' => $suggestedTime,
                'alternative_barbers' => $sameTimeBarbers,
                'same_day_options' => $sameDayOptions,
                'rebook_url' => "/reservar?servicio={$service->id}",
            ];
        }

        return $plan;
    }

    /**
     * Approve the absence/block and resolve all affected appointments atomically.
     *
     * @param  array<int|string, array{action?: string, barber_id?: int|null, starts_at?: string|null}>  $decisions
     * @return array{reassigned: int, moved: int, cancelled: int}
     */
    public function approveAndResolve(ScheduleBlock $block, User $admin, array $decisions = []): array
    {
        $plan = $this->buildReassignmentPlan($block);
        $absentBarber = $block->barber()->with('user:id,name,email')->first();

        $notificationsToSend = [];
        $summary = ['reassigned' => 0, 'moved' => 0, 'cancelled' => 0];

        DB::transaction(function () use ($block, $admin, $decisions, $plan, $absentBarber, &$notificationsToSend, &$summary): void {
            $block->forceFill([
                'status' => ScheduleBlockStatus::Approved,
                'approved_by_user_id' => $admin->id,
            ])->save();

            if ($block->barber_id !== null && $block->ends_at === null && $absentBarber) {
                $absentBarber->forceFill(['status' => BarberStatus::OnLeave])->save();
            }

            $this->auditLog->record(
                action: 'schedule_block.approved',
                description: "Bloqueo/ausencia #{$block->id} aprobado para ".($absentBarber?->user->name ?? 'el negocio').'.',
                auditable: $block,
                actor: $admin,
            );

            foreach ($plan as $item) {
                $appointmentId = (int) $item['appointment']['id'];
                /** @var Appointment|null $appointment */
                $appointment = Appointment::query()
                    ->with(['client.user', 'barber.user', 'service'])
                    ->whereKey($appointmentId)
                    ->lockForUpdate()
                    ->first();

                if (! $appointment || ! $appointment->isActive()) {
                    continue;
                }

                $decision = $decisions[$appointmentId] ?? $decisions[(string) $appointmentId] ?? null;
                $action = $decision['action'] ?? $item['strategy'];

                if ($action === 'cancel_saturated' || $action === 'cancel') {
                    $appointment->forceFill([
                        'status' => AppointmentStatus::Cancelled,
                        'active_slot_key' => null,
                        'cancelled_at' => CarbonImmutable::now(),
                        'cancelled_by_user_id' => $admin->id,
                        'cancellation_reason' => 'Ausencia del barbero sin disponibilidad alternativa en ese día.',
                    ])->save();

                    $summary['cancelled']++;

                    $this->auditLog->record(
                        action: 'appointment.cancelled_due_to_absence',
                        description: "Cita #{$appointment->id} cancelada por ausencia de barbero (día saturado).",
                        auditable: $appointment,
                        actor: $admin,
                    );

                    $notificationsToSend[] = [
                        'appointment' => $appointment->fresh(['client.user', 'barber.user', 'service']),
                        'event' => 'cancelled_absence',
                        'absent_barber' => $absentBarber,
                    ];

                    continue;
                }

                $targetBarberId = isset($decision['barber_id']) && $decision['barber_id']
                    ? (int) $decision['barber_id']
                    : (int) ($item['suggested_barber_id'] ?? 0);

                $targetStartsAtRaw = $decision['starts_at'] ?? $item['suggested_starts_at'];

                if ($targetBarberId <= 0 || ! $targetStartsAtRaw) {
                    continue;
                }

                $newStartsAt = CarbonImmutable::parse((string) $targetStartsAtRaw)->second(0);
                $newEndsAt = $newStartsAt->addMinutes(max(5, (int) $appointment->service->duration_minutes));
                $oldStartsAt = CarbonImmutable::instance($appointment->starts_at);
                $timeChanged = ! $newStartsAt->equalTo($oldStartsAt);

                $appointment->forceFill([
                    'original_barber_id' => $appointment->original_barber_id ?? $appointment->barber_id,
                    'barber_id' => $targetBarberId,
                    'starts_at' => $newStartsAt,
                    'ends_at' => $newEndsAt,
                    'active_slot_key' => Appointment::buildActiveSlotKey($targetBarberId, $newStartsAt),
                    'reminder_sent_at' => null,
                ])->save();

                if ($timeChanged) {
                    $summary['moved']++;
                } else {
                    $summary['reassigned']++;
                }

                $freshAppointment = $appointment->fresh(['client.user', 'barber.user', 'service']);
                $newBarberName = $freshAppointment?->barber->user->name ?? 'otro barbero';

                $this->auditLog->record(
                    action: 'appointment.reassigned',
                    description: "Cita #{$appointment->id} reasignada a {$newBarberName} ({$newStartsAt->format('d/m/Y H:i')}).",
                    auditable: $appointment,
                    newValues: [
                        'barber_id' => $targetBarberId,
                        'starts_at' => $newStartsAt->toISOString(),
                        'time_changed' => $timeChanged,
                    ],
                    actor: $admin,
                );

                $notificationsToSend[] = [
                    'appointment' => $freshAppointment,
                    'event' => $timeChanged ? 'reassigned_moved' : 'reassigned',
                    'absent_barber' => $absentBarber,
                ];
            }
        });

        // Dispatch privacy-scoped notifications outside the transaction
        foreach ($notificationsToSend as $entry) {
            /** @var Appointment|null $appt */
            $appt = $entry['appointment'];
            if (! $appt) {
                continue;
            }

            /** @var Barber|null $oldBarber */
            $oldBarber = $entry['absent_barber'];
            $event = (string) $entry['event'];

            if ($appt->client->user) {
                $appt->client->user->notify(new AppointmentUpdatedNotification($appt, $event, 'client'));
            }

            if ($event !== 'cancelled_absence' && $appt->barber->user) {
                $appt->barber->user->notify(new AppointmentUpdatedNotification($appt, 'assigned_from_absence', 'barber'));
            }

            if ($oldBarber?->user) {
                $oldBarber->user->notify(new AppointmentUpdatedNotification($appt, 'unassigned', 'barber'));
            }
        }

        return $summary;
    }
}
