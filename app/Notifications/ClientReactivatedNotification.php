<?php

namespace App\Notifications;

use App\Models\Client;
use Illuminate\Notifications\Notification;

class ClientReactivatedNotification extends Notification
{
    public function __construct(
        public readonly Client $client,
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
        return [
            'category' => 'client_reactivated',
            'client_id' => $this->client->id,
            'title' => 'Reservas en línea reactivadas',
            'message' => 'El administrador reactivó tu acceso para reservar citas en línea.',
            'action_url' => '/reservar',
        ];
    }
}
