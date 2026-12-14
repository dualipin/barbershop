<?php

namespace App\Notifications;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class TransferReceiptReceivedNotification extends Notification implements ShouldQueue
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
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $this->order->loadMissing('client:id,name');
        $clientName = $this->order->client?->name ?? 'Cliente';

        return [
            'category' => 'transfer_receipt',
            'order_id' => $this->order->id,
            'title' => "Comprobante recibido: {$this->order->order_number}",
            'message' => "{$clientName} adjuntó su comprobante de transferencia para validación.",
            'action_url' => '/admin/ventas?tab=pedidos',
        ];
    }
}
