<?php

namespace App\Notifications;

use App\Mail\OrderExpiredMail;
use App\Models\Order;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class OrderExpiredNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly Order $order,
        public readonly string $recipientRole = 'client',
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        $channels = ['database'];

        if ($this->recipientRole !== 'admin' && $notifiable instanceof User && filled($notifiable->email)) {
            $notifiable->loadMissing('client');
            $prefs = $notifiable->client?->notification_preferences;
            $wantsOrderMail = is_array($prefs) ? ($prefs['order_updates'] ?? true) : true;
            if ($wantsOrderMail) {
                $channels[] = 'mail';
            }
        }

        return $channels;
    }

    public function toMail(object $notifiable): OrderExpiredMail
    {
        return (new OrderExpiredMail($this->order))
            ->to($notifiable instanceof User ? (string) $notifiable->email : '');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $this->order->loadMissing('client');

        if ($this->recipientRole === 'admin') {
            return [
                'category' => 'order_expired',
                'order_id' => $this->order->id,
                'title' => "Pedido vencido {$this->order->order_number}",
                'message' => "El pedido {$this->order->order_number} de ".($this->order->client?->name ?? 'Cliente').' venció y liberó su inventario apartado.',
                'action_url' => '/admin/ventas?tab=pedidos',
            ];
        }

        return [
            'category' => 'order_expired',
            'order_id' => $this->order->id,
            'title' => "Pedido {$this->order->order_number} cancelado por vencimiento",
            'message' => "Tu pedido {$this->order->order_number} venció por falta de pago/recolección y el stock fue liberado.",
            'action_url' => '/cliente/tienda?tab=pedidos',
        ];
    }
}
