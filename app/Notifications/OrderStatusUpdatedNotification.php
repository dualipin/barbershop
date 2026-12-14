<?php

namespace App\Notifications;

use App\Mail\OrderStatusUpdatedMail;
use App\Models\Order;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class OrderStatusUpdatedNotification extends Notification implements ShouldQueue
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
            $notifiable->loadMissing('client');
            $prefs = $notifiable->client?->notification_preferences;
            $wantsOrderMail = is_array($prefs) ? ($prefs['order_updates'] ?? true) : true;
            if ($wantsOrderMail) {
                $channels[] = 'mail';
            }
        }

        return $channels;
    }

    public function toMail(object $notifiable): OrderStatusUpdatedMail
    {
        return (new OrderStatusUpdatedMail($this->order))
            ->to($notifiable instanceof User ? (string) $notifiable->email : '');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $statusLabel = $this->order->status->label();

        return [
            'category' => 'order_status',
            'order_id' => $this->order->id,
            'title' => "Pedido {$this->order->order_number}: {$statusLabel}",
            'message' => "Tu pedido {$this->order->order_number} ahora está en estado \"{$statusLabel}\".",
            'action_url' => '/cliente/tienda?tab=pedidos',
        ];
    }
}
