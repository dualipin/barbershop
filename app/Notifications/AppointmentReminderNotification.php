<?php

namespace App\Notifications;

use App\Mail\AppointmentReminderMail;
use App\Models\Appointment;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class AppointmentReminderNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly Appointment $appointment,
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        $channels = ['database'];
        $this->appointment->loadMissing('client');

        $wantsMail = $this->appointment->client
            ? $this->appointment->client->wantsEmailNotification('appointment_reminder')
            : true;

        if ($wantsMail && $notifiable instanceof User && filled($notifiable->email)) {
            $channels[] = 'mail';
        }

        return $channels;
    }

    public function toMail(object $notifiable): AppointmentReminderMail
    {
        return (new AppointmentReminderMail($this->appointment))
            ->to($notifiable instanceof User ? (string) $notifiable->email : '');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $this->appointment->loadMissing(['service:id,name', 'barber.user:id,name']);

        return [
            'category' => 'appointment_reminder',
            'appointment_id' => $this->appointment->id,
            'title' => 'Recordatorio de cita mañana',
            'message' => "Mañana {$this->appointment->starts_at->format('d/m H:i')} tienes {$this->appointment->service->name} con {$this->appointment->barber->user->name}.",
            'action_url' => '/cliente/citas',
        ];
    }
}
