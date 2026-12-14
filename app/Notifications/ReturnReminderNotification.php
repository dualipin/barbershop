<?php

namespace App\Notifications;

use App\Mail\ReturnReminderMail;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class ReturnReminderNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly string $clientName,
        public readonly string $serviceName,
        public readonly string $barberName,
        public readonly int $daysSinceLastVisit,
        public readonly int $serviceId,
        public readonly int $barberId,
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        $channels = ['database'];

        if ($notifiable instanceof User && filled($notifiable->email)) {
            $notifiable->loadMissing('client');
            $prefs = $notifiable->client?->notification_preferences;
            $wantsReturnMail = is_array($prefs) ? ($prefs['return_reminder'] ?? true) : true;
            if ($wantsReturnMail) {
                $channels[] = 'mail';
            }
        }

        return $channels;
    }

    public function toMail(object $notifiable): ReturnReminderMail
    {
        return (new ReturnReminderMail(
            $this->clientName,
            $this->serviceName,
            $this->barberName,
            $this->daysSinceLastVisit,
            $this->serviceId,
            $this->barberId,
        ))->to($notifiable instanceof User ? (string) $notifiable->email : '');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [
            'category' => 'return_reminder',
            'service_id' => $this->serviceId,
            'barber_id' => $this->barberId,
            'title' => '¿Ya toca tu próximo corte?',
            'message' => "Han pasado {$this->daysSinceLastVisit} días desde tu {$this->serviceName} con {$this->barberName}.",
            'action_url' => "/reservar?servicio={$this->serviceId}&barbero={$this->barberId}",
        ];
    }
}
