<?php

namespace App\Notifications;

use App\Mail\AppointmentBookedMail;
use App\Models\Appointment;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class AppointmentBookedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly Appointment $appointment,
        public readonly string $recipientRole = 'client',
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        $channels = ['database'];

        if ($this->recipientRole !== 'admin' && $notifiable instanceof User && filled($notifiable->email)) {
            $channels[] = 'mail';
        }

        return $channels;
    }

    public function toMail(object $notifiable): AppointmentBookedMail
    {
        return (new AppointmentBookedMail($this->appointment, $this->recipientRole))
            ->to($notifiable instanceof User ? (string) $notifiable->email : '');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $this->appointment->loadMissing(['service:id,name', 'barber.user:id,name', 'client:id,name']);

        $serviceName = $this->appointment->service->name ?? 'Servicio';
        $barberName = $this->appointment->barber->user->name ?? 'Barbero';
        $dateTime = $this->appointment->starts_at->format('d/m/Y H:i');

        $title = match ($this->recipientRole) {
            'barber' => 'Nueva cita asignada',
            'admin' => 'Nueva cita reservada',
            default => 'Cita confirmada',
        };

        $message = match ($this->recipientRole) {
            'barber' => "{$this->appointment->attendeeDisplayForBarber()} reservó {$serviceName} para el {$dateTime}.",
            'admin' => "{$this->appointment->attendeeDisplayForBarber()} reservó {$serviceName} con {$barberName} el {$dateTime}.",
            default => "Tu cita de {$serviceName} con {$barberName} quedó confirmada para el {$dateTime}.",
        };

        $actionUrl = match ($this->recipientRole) {
            'barber' => '/barbero/agenda',
            'admin' => '/admin/agenda',
            default => '/cliente/citas',
        };

        return [
            'category' => 'appointment_booked',
            'appointment_id' => $this->appointment->id,
            'title' => $title,
            'message' => $message,
            'action_url' => $actionUrl,
        ];
    }
}
