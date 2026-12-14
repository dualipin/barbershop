<?php

namespace App\Notifications;

use App\Models\Sale;
use App\Models\SaleDiscount;
use Illuminate\Notifications\Notification;

class DiscountApprovalRequestedNotification extends Notification
{
    public function __construct(
        public readonly Sale $sale,
        public readonly SaleDiscount $discount,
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
        $barberName = $this->sale->barber?->user?->name ?? 'Un barbero';

        return [
            'category' => 'discount_approval',
            'sale_id' => $this->sale->id,
            'sale_discount_id' => $this->discount->id,
            'title' => 'Descuento pendiente de autorización',
            'message' => "{$barberName} aplicó un descuento de \${$this->discount->discount_amount} ({$this->discount->reason_type->label()}) en el ticket {$this->sale->receipt_number} y supera el tope permitido.",
            'action_url' => '/admin/ventas?tab=pendientes',
        ];
    }
}
