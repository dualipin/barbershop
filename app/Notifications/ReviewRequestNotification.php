<?php

namespace App\Notifications;

use App\Mail\ReviewRequestMail;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class ReviewRequestNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly string $clientName,
        public readonly string $barberName,
        public readonly string $serviceName,
        public readonly ?int $saleItemId = null,
        public readonly ?int $appointmentId = null,
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        $channels = ['database'];

        if ($notifiable instanceof User && filled($notifiable->email)) {
            $channels[] = 'mail';
        }

        return $channels;
    }

    public function toMail(object $notifiable): ReviewRequestMail
    {
        return (new ReviewRequestMail(
            $this->clientName,
            $this->barberName,
            $this->serviceName,
            $this->saleItemId,
            $this->appointmentId,
        ))->to($notifiable instanceof User ? (string) $notifiable->email : '');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $query = array_filter([
            'sale_item_id' => $this->saleItemId,
            'appointment_id' => $this->appointmentId,
        ], static fn ($v): bool => $v !== null);

        return [
            'category' => 'review_request',
            'sale_item_id' => $this->saleItemId,
            'appointment_id' => $this->appointmentId,
            'title' => 'Califica tu visita en un toque',
            'message' => "¿Cómo te fue con {$this->serviceName} atendido por {$this->barberName}? Toca para calificar.",
            'action_url' => '/cliente/calificar?'.http_build_query($query),
        ];
    }
}
