<?php

namespace App\Notifications;

use App\Models\Product;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class LowStockAlertNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly Product $product,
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
            'category' => 'low_stock',
            'product_id' => $this->product->id,
            'title' => "Stock bajo: {$this->product->name}",
            'message' => "Quedan {$this->product->stock} {$this->product->unit} (mínimo: {$this->product->min_stock}).",
            'action_url' => '/admin/inventario',
        ];
    }
}
