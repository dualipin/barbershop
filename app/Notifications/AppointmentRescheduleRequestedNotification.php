<?php

namespace App\Notifications;

use App\Models\Appointment;
use Illuminate\Notifications\Notification;

class AppointmentRescheduleRequestedNotification extends Notification
{
    public function __construct(
        public readonly Appointment $appointment,
        public readonly ?string $reason = null,
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $this->appointment->loadMissing(['barber.user:id,name', 'client:id,name', 'service:id,name']);
        $barberName = $this->appointment->barber->user->name ?? 'Barbero';

        return [
            'category' => 'reschedule_requested',
            'appointment_id' => $this->appointment->id,
            'title' => "Solicitud de reprogramación ({$barberName})",
            'message' => "{$barberName} solicitó reprogramar la cita #{$this->appointment->id} de {$this->appointment->attendeeDisplayForBarber()} ({$this->appointment->starts_at->format('d/m H:i')})."
                .($this->reason ? " Motivo: {$this->reason}" : ''),
            'action_url' => '/admin/agenda',
        ];
    }
}
