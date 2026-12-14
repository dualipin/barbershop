<?php

namespace App\Services;

use App\Enums\AppointmentStatus;
use App\Enums\BarberStatus;
use App\Enums\UserRole;
use App\Exceptions\ClientBookingSuspendedException;
use App\Exceptions\DuplicateServiceAppointmentException;
use App\Exceptions\SlotConflictException;
use App\Models\Appointment;
use App\Models\Barber;
use App\Models\Client;
use App\Models\ClientGuest;
use App\Models\Service;
use App\Models\User;
use App\Notifications\AppointmentBookedNotification;
use App\Notifications\AppointmentUpdatedNotification;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use DomainException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

class AppointmentBookingService
{
    public function __construct(
        private readonly AvailabilityService $availability,
        private readonly NoShowPolicyService $noShowPolicy,
        private readonly SettingsService $settings,
        private readonly AuditLogService $auditLog,
    ) {}

    public function cancelMinHours(): int
    {
        return max(0, (int) $this->settings->get('booking.cancel_min_hours', 2));
    }

    /**
     * @return array{allowed: bool, deadline: CarbonImmutable}
     */
    public function canClientModify(Appointment $appointment): array
    {
        $startsAt = CarbonImmutable::instance($appointment->starts_at);
        $deadline = $startsAt->subHours($this->cancelMinHours());
        $allowed = $appointment->isActive()
            && $appointment->status !== AppointmentStatus::InProgress
            && CarbonImmutable::now()->lte($deadline);

        return [
            'allowed' => $allowed,
            'deadline' => $deadline,
        ];
    }

    public function confirmBooking(
        Client $client,
        Service $service,
        ?Barber $barber,
        CarbonInterface $startsAt,
        ?string $guestName = null,
        ?string $notes = null,
        ?User $actor = null,
        bool $isAdminManual = false,
        AppointmentStatus $initialStatus = AppointmentStatus::Confirmed,
    ): Appointment {
        if (! $isAdminManual && $client->isBookingSuspended()) {
            $summary = $this->noShowPolicy->getSuspensionSummary($client) ?? [
                'is_suspended' => true,
                'reason' => $client->booking_suspended_reason ?? 'Reservas en línea pausadas.',
                'no_show_dates' => [],
                'whatsapp_url' => '',
            ];

            throw new ClientBookingSuspendedException($summary);
        }

        $start = CarbonImmutable::instance($startsAt)->second(0);
        $end = $start->addMinutes(max(5, (int) $service->duration_minutes));
        $normalizedGuest = filled($guestName) ? trim((string) $guestName) : null;

        if (! $isAdminManual) {
            $this->assertNoSameDayDuplicate($client, $service, $start, $normalizedGuest);
        }

        $targetBarber = $barber ?? $this->pickAvailableBarberForSlot($client, $service, $start, $end, $isAdminManual);

        if ($targetBarber === null) {
            $nearest = $this->availability->findNearestSlots(
                service: $service,
                preferredBarber: null,
                targetStartsAt: $start,
                limit: 6,
                ignoreAdvanceRule: $isAdminManual,
            );

            throw new SlotConflictException(
                'Ese horario acaba de ocuparse. Elige uno de los horarios libres más cercanos.',
                $nearest,
                $start->toDateString(),
                null,
            );
        }

        $appointment = $this->acquireAndCreate(
            client: $client,
            service: $service,
            barber: $targetBarber,
            start: $start,
            end: $end,
            guestName: $normalizedGuest,
            notes: $notes,
            status: $isAdminManual ? $initialStatus : AppointmentStatus::Confirmed,
            ignoreAdvanceRule: $isAdminManual,
        );

        $appointment->loadMissing(['client.user', 'barber.user', 'service']);

        $this->auditLog->record(
            action: 'appointment.created',
            description: "Cita #{$appointment->id} ({$service->name}) reservada para {$client->name}"
                .($normalizedGuest ? " (para {$normalizedGuest})" : '')
                ." con {$targetBarber->user?->name} el {$start->format('d/m/Y H:i')}.",
            auditable: $appointment,
            newValues: [
                'barber_id' => $targetBarber->id,
                'service_id' => $service->id,
                'starts_at' => $start->toISOString(),
                'quoted_price' => $appointment->quoted_price,
                'status' => $appointment->status->value,
                'guest_name' => $normalizedGuest,
            ],
            actor: $actor ?? $client->user,
        );

        $this->dispatchBookedNotifications($appointment);

        return $appointment;
    }

    public function reschedule(
        Appointment $appointment,
        ?Barber $newBarber,
        CarbonInterface $newStartsAt,
        User $actor,
        bool $isAdmin = false,
    ): Appointment {
        if (! $appointment->isActive() || $appointment->status === AppointmentStatus::InProgress) {
            throw new DomainException('Esta cita ya no puede reprogramarse.');
        }

        if (! $isAdmin) {
            $policy = $this->canClientModify($appointment);
            if (! $policy['allowed']) {
                throw new DomainException('El plazo límite para reprogramar en línea ya venció. Contáctanos por WhatsApp.');
            }
        }

        $appointment->loadMissing(['client.user', 'barber.user', 'service']);
        $service = $appointment->service;
        $client = $appointment->client;

        $start = CarbonImmutable::instance($newStartsAt)->second(0);
        $end = $start->addMinutes(max(5, (int) $service->duration_minutes));

        if (! $isAdmin) {
            $this->assertNoSameDayDuplicate($client, $service, $start, $appointment->guest_name, $appointment->id);
        }

        $targetBarber = $newBarber ?? $appointment->barber;
        $oldBarber = $appointment->barber;
        $oldStartsAt = CarbonImmutable::instance($appointment->starts_at);

        try {
            $updated = Cache::lock("booking:barber:{$targetBarber->id}", 10)->block(5, function () use (
                $appointment,
                $targetBarber,
                $service,
                $start,
                $end,
                $isAdmin,
            ): Appointment {
                return DB::transaction(function () use (
                    $appointment,
                    $targetBarber,
                    $service,
                    $start,
                    $end,
                    $isAdmin,
                ): Appointment {
                    Barber::query()->whereKey($targetBarber->id)->lockForUpdate()->firstOrFail();

                    if (! $this->availability->isBarberAvailableForSlot(
                        $targetBarber,
                        $service,
                        $start,
                        $end,
                        excludeAppointmentId: $appointment->id,
                        ignoreAdvanceRule: $isAdmin,
                    )) {
                        throw new SlotConflictException(
                            'Otro cliente reservó ese horario instantes antes. Elige uno de los horarios libres más cercanos.',
                            $this->availability->findNearestSlots($service, $targetBarber, $start, 6, $appointment->id, false, null, $isAdmin),
                            $start->toDateString(),
                            $targetBarber->id,
                        );
                    }

                    $appointment->forceFill([
                        'barber_id' => $targetBarber->id,
                        'starts_at' => $start,
                        'ends_at' => $end,
                        'active_slot_key' => Appointment::buildActiveSlotKey($targetBarber->id, $start),
                        'reminder_sent_at' => null,
                        'reschedule_requested_at' => null,
                        'reschedule_request_reason' => null,
                    ])->save();

                    return $appointment->fresh(['client.user', 'barber.user', 'service']) ?? $appointment;
                });
            });
        } catch (QueryException $e) {
            if ($this->isUniqueConstraintException($e)) {
                throw new SlotConflictException(
                    'Otro cliente reservó ese horario instantes antes. Elige uno de los horarios libres más cercanos.',
                    $this->availability->findNearestSlots($service, $targetBarber, $start, 6, $appointment->id, false, null, $isAdmin),
                    $start->toDateString(),
                    $targetBarber->id,
                );
            }

            throw $e;
        }

        $this->auditLog->record(
            action: 'appointment.rescheduled',
            description: "Cita #{$updated->id} reprogramada de {$oldStartsAt->format('d/m/Y H:i')} a {$start->format('d/m/Y H:i')}.",
            auditable: $updated,
            oldValues: [
                'barber_id' => $oldBarber->id,
                'starts_at' => $oldStartsAt->toISOString(),
            ],
            newValues: [
                'barber_id' => $targetBarber->id,
                'starts_at' => $start->toISOString(),
            ],
            actor: $actor,
        );

        $this->dispatchUpdatedNotifications($updated, 'rescheduled', $oldBarber->id !== $targetBarber->id ? $oldBarber : null);

        return $updated;
    }

    public function cancel(
        Appointment $appointment,
        User $actor,
        ?string $reason = null,
        bool $isAdmin = false,
    ): Appointment {
        if (! $appointment->isActive()) {
            throw new DomainException('Esta cita ya no se encuentra activa.');
        }

        if (! $isAdmin) {
            $policy = $this->canClientModify($appointment);
            if (! $policy['allowed']) {
                throw new DomainException('El plazo límite para cancelar en línea ya venció. Contáctanos por WhatsApp.');
            }
        }

        $oldStatus = $appointment->status->value;
        $cancelReason = filled($reason) ? trim((string) $reason) : null;

        $appointment->forceFill([
            'status' => AppointmentStatus::Cancelled,
            'active_slot_key' => null,
            'cancelled_at' => CarbonImmutable::now(),
            'cancelled_by_user_id' => $actor->id,
            'cancellation_reason' => $cancelReason,
        ])->save();

        $appointment->loadMissing(['client.user', 'barber.user', 'service']);

        $this->auditLog->record(
            action: 'appointment.cancelled',
            description: "Cita #{$appointment->id} cancelada."
                .($cancelReason ? " Motivo: {$cancelReason}" : ''),
            auditable: $appointment,
            oldValues: ['status' => $oldStatus],
            newValues: [
                'status' => AppointmentStatus::Cancelled->value,
                'cancellation_reason' => $cancelReason,
            ],
            actor: $actor,
        );

        $this->dispatchUpdatedNotifications($appointment, 'cancelled');

        return $appointment;
    }

    private function assertNoSameDayDuplicate(
        Client $client,
        Service $service,
        CarbonImmutable $startsAt,
        ?string $guestName,
        ?int $excludeAppointmentId = null,
    ): void {
        $dayStart = $startsAt->startOfDay();
        $dayEnd = $startsAt->endOfDay();

        $query = Appointment::query()
            ->where('client_id', $client->id)
            ->where('service_id', $service->id)
            ->whereIn('status', Appointment::activeStatusValues())
            ->whereBetween('starts_at', [$dayStart, $dayEnd])
            ->when($excludeAppointmentId !== null, fn ($q) => $q->where('id', '!=', $excludeAppointmentId));

        if ($guestName === null) {
            $query->whereNull('guest_name');
        } else {
            $query->whereRaw('LOWER(guest_name) = ?', [mb_strtolower($guestName)]);
        }

        $existing = $query->with(['barber.user:id,name', 'service:id,name'])->first();

        if ($existing) {
            throw new DuplicateServiceAppointmentException(
                'Ya tienes un corte reservado este día',
                $existing,
            );
        }
    }

    private function pickAvailableBarberForSlot(
        Client $client,
        Service $service,
        CarbonImmutable $start,
        CarbonImmutable $end,
        bool $ignoreAdvanceRule,
    ): ?Barber {
        $preferredBarberId = Appointment::query()
            ->where('client_id', $client->id)
            ->where('status', AppointmentStatus::Completed)
            ->selectRaw('barber_id, COUNT(*) as total')
            ->groupBy('barber_id')
            ->orderByDesc('total')
            ->value('barber_id');

        $candidates = Barber::query()
            ->where('status', BarberStatus::Active)
            ->whereHas('user', fn ($q) => $q->where('is_active', true))
            ->whereHas('services', fn ($q) => $q->where('services.id', $service->id))
            ->with('user:id,name,is_active')
            ->withCount([
                'appointments as day_load' => fn ($q) => $q
                    ->whereIn('status', Appointment::activeStatusValues())
                    ->whereDate('starts_at', $start->toDateString()),
            ])
            ->get()
            ->sortBy(static function (Barber $b) use ($preferredBarberId): array {
                return [
                    $b->id === $preferredBarberId ? 0 : 1,
                    (int) $b->getAttribute('day_load'),
                    $b->display_order,
                    $b->id,
                ];
            });

        foreach ($candidates as $candidate) {
            if ($this->availability->isBarberAvailableForSlot($candidate, $service, $start, $end, null, $ignoreAdvanceRule)) {
                return $candidate;
            }
        }

        return null;
    }

    private function acquireAndCreate(
        Client $client,
        Service $service,
        Barber $barber,
        CarbonImmutable $start,
        CarbonImmutable $end,
        ?string $guestName,
        ?string $notes,
        AppointmentStatus $status,
        bool $ignoreAdvanceRule,
    ): Appointment {
        try {
            return Cache::lock("booking:barber:{$barber->id}", 10)->block(5, function () use (
                $client,
                $service,
                $barber,
                $start,
                $end,
                $guestName,
                $notes,
                $status,
                $ignoreAdvanceRule,
            ): Appointment {
                return DB::transaction(function () use (
                    $client,
                    $service,
                    $barber,
                    $start,
                    $end,
                    $guestName,
                    $notes,
                    $status,
                    $ignoreAdvanceRule,
                ): Appointment {
                    Barber::query()->whereKey($barber->id)->lockForUpdate()->firstOrFail();

                    if (! $this->availability->isBarberAvailableForSlot(
                        $barber,
                        $service,
                        $start,
                        $end,
                        excludeAppointmentId: null,
                        ignoreAdvanceRule: $ignoreAdvanceRule,
                    )) {
                        throw new SlotConflictException(
                            'Otro cliente reservó ese horario instantes antes. Elige uno de los horarios libres más cercanos.',
                            $this->availability->findNearestSlots($service, $barber, $start, 6, null, false, null, $ignoreAdvanceRule),
                            $start->toDateString(),
                            $barber->id,
                        );
                    }

                    $appointment = Appointment::create([
                        'client_id' => $client->id,
                        'guest_name' => $guestName,
                        'barber_id' => $barber->id,
                        'service_id' => $service->id,
                        'starts_at' => $start,
                        'ends_at' => $end,
                        'status' => $status,
                        'active_slot_key' => Appointment::buildActiveSlotKey($barber->id, $start),
                        'quoted_price' => $service->appointment_price,
                        'notes' => filled($notes) ? trim((string) $notes) : null,
                    ]);

                    if ($guestName !== null) {
                        ClientGuest::firstOrCreate([
                            'client_id' => $client->id,
                            'name' => $guestName,
                        ]);
                    }

                    return $appointment;
                });
            });
        } catch (QueryException $e) {
            if ($this->isUniqueConstraintException($e)) {
                throw new SlotConflictException(
                    'Otro cliente reservó ese horario instantes antes. Elige uno de los horarios libres más cercanos.',
                    $this->availability->findNearestSlots($service, $barber, $start, 6, null, false, null, $ignoreAdvanceRule),
                    $start->toDateString(),
                    $barber->id,
                );
            }

            throw $e;
        }
    }

    private function isUniqueConstraintException(QueryException $e): bool
    {
        $sqlState = (string) ($e->errorInfo[0] ?? '');
        $message = mb_strtolower($e->getMessage());

        return $sqlState === '23000'
            || $sqlState === '23505'
            || str_contains($message, 'unique constraint')
            || str_contains($message, 'duplicate entry');
    }

    private function dispatchBookedNotifications(Appointment $appointment): void
    {
        if ($appointment->client->user) {
            $appointment->client->user->notify(new AppointmentBookedNotification($appointment, 'client'));
        }

        if ($appointment->barber->user) {
            $appointment->barber->user->notify(new AppointmentBookedNotification($appointment, 'barber'));
        }

        $admins = User::query()
            ->where('role', UserRole::Admin)
            ->where('is_active', true)
            ->get();

        if ($admins->isNotEmpty()) {
            Notification::send($admins, new AppointmentBookedNotification($appointment, 'admin'));
        }
    }

    private function dispatchUpdatedNotifications(Appointment $appointment, string $eventType, ?Barber $previousBarber = null): void
    {
        if ($appointment->client->user) {
            $appointment->client->user->notify(new AppointmentUpdatedNotification($appointment, $eventType, 'client'));
        }

        if ($appointment->barber->user) {
            $appointment->barber->user->notify(new AppointmentUpdatedNotification($appointment, $eventType, 'barber'));
        }

        if ($previousBarber?->user && $previousBarber->id !== $appointment->barber_id) {
            $previousBarber->user->notify(new AppointmentUpdatedNotification($appointment, 'unassigned', 'barber'));
        }

        $admins = User::query()
            ->where('role', UserRole::Admin)
            ->where('is_active', true)
            ->get();

        if ($admins->isNotEmpty()) {
            Notification::send($admins, new AppointmentUpdatedNotification($appointment, $eventType, 'admin'));
        }
    }
}
