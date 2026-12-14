<?php

namespace App\Notifications;

use App\Enums\UserRole;
use App\Mail\ClientSuspendedMail;
use App\Models\Client;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class ClientSuspendedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    /**
     * @param  array<int, string>  $noShowDates
     */
    public function __construct(
        public readonly Client $client,
        public readonly string $reason,
        public readonly array $noShowDates,
        public readonly string $businessPhone,
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        $channels = ['database'];

        if ($notifiable instanceof User && $notifiable->role === UserRole::Client && filled($notifiable->email)) {
            $channels[] = 'mail';
        }

        return $channels;
    }

    public function toMail(object $notifiable): ClientSuspendedMail
    {
        $digits = preg_replace('/\D+/', '', $this->businessPhone) ?: '9361033091';
        $message = urlencode("Hola, soy {$this->client->name} y solicito la reactivación de mis reservas en línea.");

        return (new ClientSuspendedMail(
            clientName: $this->client->name,
            reason: $this->reason,
            noShowDates: $this->noShowDates,
            whatsappUrl: "https://wa.me/52{$digits}?text={$message}",
        ))->to($notifiable instanceof User ? (string) $notifiable->email : '');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $isAdmin = isset($notifiable->role) && $notifiable->role === UserRole::Admin;

        return [
            'category' => 'client_suspended',
            'client_id' => $this->client->id,
            'title' => $isAdmin
                ? "Cliente suspendido: {$this->client->name}"
                : 'Reservas en línea pausadas',
            'message' => $isAdmin
                ? "{$this->client->name} acumuló 3 inasistencias recientes y sus reservas en línea fueron pausadas."
                : "{$this->reason} Sigues siendo bienvenido sin cita en el local.",
            'no_show_dates' => $this->noShowDates,
            'action_url' => $isAdmin ? "/admin/clientes/{$this->client->id}" : '/cliente',
        ];
    }
}
