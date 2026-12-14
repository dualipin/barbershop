<?php

namespace App\Notifications;

use App\Mail\NewWebOrderMail;
use App\Models\Order;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class NewWebOrderNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly Order $order,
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

    public function toMail(object $notifiable): NewWebOrderMail
    {
        return (new NewWebOrderMail($this->order))
            ->to($notifiable instanceof User ? (string) $notifiable->email : '');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $this->order->loadMissing('client');
        $clientName = $this->order->client?->name ?? 'Cliente';
        $total = number_format((float) $this->order->total, 2);

        return [
            'category' => 'new_order',
            'order_id' => $this->order->id,
            'title' => "Nuevo pedido web {$this->order->order_number}",
            'message' => "{$clientName} realizó un pedido por \${$total} ({$this->order->delivery_type->label()}).",
            'action_url' => '/admin/ventas?tab=pedidos',
        ];
    }
}
