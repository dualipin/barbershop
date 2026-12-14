<?php

namespace App\Services;

use App\Enums\AppointmentStatus;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\Client;
use App\Models\User;
use App\Notifications\ClientReactivatedNotification;
use App\Notifications\ClientSuspendedNotification;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use DomainException;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Notification;

class NoShowPolicyService
{
    public function __construct(
        private readonly SettingsService $settings,
        private readonly AuditLogService $auditLog,
    ) {}

    public function toleranceMinutes(): int
    {
        return max(0, (int) $this->settings->get('booking.tolerance_minutes', 15));
    }

    public function suspensionLimit(): int
    {
        return max(1, (int) $this->settings->get('booking.no_show_suspension_limit', 3));
    }

    public function windowDays(): int
    {
        return max(1, (int) $this->settings->get('booking.no_show_window_days', 60));
    }

    public function noShowEnabledAt(Appointment $appointment): CarbonImmutable
    {
        return CarbonImmutable::instance($appointment->starts_at)->addMinutes($this->toleranceMinutes());
    }

    public function canMarkNoShow(Appointment $appointment, ?CarbonInterface $now = null): bool
    {
        if (! in_array($appointment->status, [AppointmentStatus::Confirmed, AppointmentStatus::Pending], true)) {
            return false;
        }

        $current = CarbonImmutable::instance($now ?? CarbonImmutable::now());

        return $current->greaterThanOrEqualTo($this->noShowEnabledAt($appointment));
    }

    /**
     * @return Collection<int, Appointment>
     */
    public function getCountedNoShows(Client $client): Collection
    {
        $cutoff = CarbonImmutable::now()->subDays($this->windowDays());

        return Appointment::query()
            ->where('client_id', $client->id)
            ->where('status', AppointmentStatus::NoShow)
            ->whereNull('no_show_waived_at')
            ->whereRaw('COALESCE(no_show_marked_at, starts_at) >= ?', [$cutoff->toDateTimeString()])
            ->with(['service:id,name', 'barber.user:id,name'])
            ->orderByDesc('starts_at')
            ->get();
    }

    /**
     * @return array{
     *     is_suspended: bool,
     *     reason: string,
     *     suspended_at: string|null,
     *     no_show_dates: array<int, array{id: int, date: string, formatted: string, service: string}>,
     *     whatsapp_url: string,
     *     business_phone: string
     * }|null
     */
    public function getSuspensionSummary(Client $client): ?array
    {
        if (! $client->isBookingSuspended()) {
            return null;
        }

        $counted = $this->getCountedNoShows($client);
        $phone = (string) $this->settings->get('business.phone', '9361033091');
        $digits = preg_replace('/\D+/', '', $phone) ?: '9361033091';
        $message = urlencode("Hola, soy {$client->name} y solicito la reactivación de mis reservas en línea.");

        return [
            'is_suspended' => true,
            'reason' => $client->booking_suspended_reason
                ?: "Acumulaste {$this->suspensionLimit()} inasistencias en los últimos {$this->windowDays()} días.",
            'suspended_at' => $client->booking_suspended_at?->toISOString(),
            'no_show_dates' => $counted->map(static fn (Appointment $a): array => [
                'id' => $a->id,
                'date' => $a->starts_at->toDateString(),
                'formatted' => $a->starts_at->translatedFormat('d/m/Y H:i'),
                'service' => $a->service->name ?? 'Servicio',
            ])->values()->all(),
            'whatsapp_url' => "https://wa.me/52{$digits}?text={$message}",
            'business_phone' => $phone,
        ];
    }

    public function markNoShow(Appointment $appointment, User $actor, bool $enforceTolerance = true): Appointment
    {
        if (! in_array($appointment->status, [AppointmentStatus::Confirmed, AppointmentStatus::Pending], true)) {
            throw new DomainException('Solo se puede marcar inasistencia en citas confirmadas o pendientes.');
        }

        if ($enforceTolerance && ! $this->canMarkNoShow($appointment)) {
            $enabledAt = $this->noShowEnabledAt($appointment)->format('H:i');

            throw new DomainException(
                "Aún corre el margen de {$this->toleranceMinutes()} minutos de tolerancia. Podrás marcar inasistencia a partir de las {$enabledAt}."
            );
        }

        $oldStatus = $appointment->status->value;

        $appointment->forceFill([
            'status' => AppointmentStatus::NoShow,
            'active_slot_key' => null,
            'no_show_marked_at' => CarbonImmutable::now(),
        ])->save();

        $appointment->loadMissing('client.user');

        $this->auditLog->record(
            action: 'appointment.no_show_marked',
            description: "Se marcó inasistencia (no asistió) en la cita #{$appointment->id}.",
            auditable: $appointment,
            oldValues: ['status' => $oldStatus],
            newValues: ['status' => AppointmentStatus::NoShow->value],
            actor: $actor,
        );

        if ($appointment->client) {
            $this->evaluateSuspension($appointment->client, $actor);
        }

        return $appointment->fresh() ?? $appointment;
    }

    public function evaluateSuspension(Client $client, ?User $actor = null): bool
    {
        $limit = $this->suspensionLimit();
        $windowDays = $this->windowDays();
        $counted = $this->getCountedNoShows($client);

        if ($counted->count() < $limit || $client->isBookingSuspended()) {
            return false;
        }

        $reason = "Se pausaron las reservas en línea tras acumular {$counted->count()} inasistencias en los últimos {$windowDays} días.";

        $client->forceFill([
            'booking_suspended_at' => CarbonImmutable::now(),
            'booking_suspended_reason' => $reason,
        ])->save();

        $dates = $counted->map(static fn (Appointment $a): string => $a->starts_at->format('d/m/Y H:i'))->values()->all();

        $this->auditLog->record(
            action: 'client.booking_suspended',
            description: "Cliente {$client->name} suspendido automáticamente para reservas en línea por {$counted->count()} inasistencias.",
            auditable: $client,
            newValues: [
                'booking_suspended_at' => $client->booking_suspended_at?->toISOString(),
                'no_show_dates' => $dates,
            ],
            actor: $actor,
        );

        $phone = (string) $this->settings->get('business.phone', '9361033091');
        $notification = new ClientSuspendedNotification($client, $reason, $dates, $phone);

        if ($client->user) {
            $client->user->notify($notification);
        }

        $admins = User::query()
            ->where('role', UserRole::Admin)
            ->where('is_active', true)
            ->get();

        if ($admins->isNotEmpty()) {
            Notification::send($admins, $notification);
        }

        return true;
    }

    public function waiveNoShow(Appointment $appointment, User $admin, ?string $reason = null): Appointment
    {
        if ($appointment->status !== AppointmentStatus::NoShow) {
            throw new DomainException('Esta cita no está marcada como inasistencia.');
        }

        $waiveReason = filled($reason) ? trim((string) $reason) : 'Anulada por el administrador';

        $appointment->forceFill([
            'no_show_waived_at' => CarbonImmutable::now(),
            'no_show_waived_by' => $admin->id,
            'no_show_waived_reason' => $waiveReason,
        ])->save();

        $this->auditLog->record(
            action: 'appointment.no_show_waived',
            description: "Se anuló la falta de la cita #{$appointment->id}. Motivo: {$waiveReason}",
            auditable: $appointment,
            newValues: ['no_show_waived_reason' => $waiveReason],
            actor: $admin,
        );

        $client = $appointment->client;
        if ($client && $client->isBookingSuspended()) {
            $remaining = $this->getCountedNoShows($client)->count();
            if ($remaining < $this->suspensionLimit()) {
                $client->forceFill([
                    'booking_suspended_at' => null,
                    'booking_suspended_reason' => null,
                ])->save();

                $this->auditLog->record(
                    action: 'client.booking_reactivated',
                    description: "Reservas reactivadas automáticamente para {$client->name} al anular falta.",
                    auditable: $client,
                    actor: $admin,
                );

                if ($client->user) {
                    $client->user->notify(new ClientReactivatedNotification($client));
                }
            }
        }

        return $appointment->fresh() ?? $appointment;
    }

    public function reactivateClient(Client $client, User $admin, ?string $reason = null): Client
    {
        $waiveReason = filled($reason) ? trim((string) $reason) : 'Reactivación de reservas por administrador';

        $counted = $this->getCountedNoShows($client);
        $now = CarbonImmutable::now();

        foreach ($counted as $appointment) {
            $appointment->forceFill([
                'no_show_waived_at' => $now,
                'no_show_waived_by' => $admin->id,
                'no_show_waived_reason' => $waiveReason,
            ])->save();
        }

        $client->forceFill([
            'booking_suspended_at' => null,
            'booking_suspended_reason' => null,
        ])->save();

        $this->auditLog->record(
            action: 'client.booking_reactivated',
            description: "El administrador reactivó las reservas en línea de {$client->name} (faltas anuladas: {$counted->count()}).",
            auditable: $client,
            newValues: [
                'waived_appointments_count' => $counted->count(),
                'reason' => $waiveReason,
            ],
            actor: $admin,
        );

        if ($client->user) {
            $client->user->notify(new ClientReactivatedNotification($client));
        }

        return $client->fresh() ?? $client;
    }
}
