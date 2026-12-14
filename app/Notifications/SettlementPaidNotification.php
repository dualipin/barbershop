<?php

namespace App\Notifications;

use App\Models\BarberSettlement;
use Illuminate\Notifications\Notification;

class SettlementPaidNotification extends Notification
{
    public function __construct(
        public readonly BarberSettlement $settlement,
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
        $amount = number_format((float) $this->settlement->final_amount, 2);
        $date = $this->settlement->settlement_date->format('d/m/Y');

        return [
            'category' => 'settlement_paid',
            'settlement_id' => $this->settlement->id,
            'title' => 'Liquidación pagada',
            'message' => "Tu liquidación del {$date} por \${$amount} fue marcada como pagada.",
            'action_url' => '/barbero/ganancias',
        ];
    }
}
