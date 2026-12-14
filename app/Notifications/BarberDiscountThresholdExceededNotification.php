<?php

namespace App\Notifications;

use App\Models\Barber;
use Illuminate\Notifications\Notification;

class BarberDiscountThresholdExceededNotification extends Notification
{
    public function __construct(
        public readonly Barber $barber,
        public readonly int $todayCount,
        public readonly int $threshold,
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
        $barberName = $this->barber->user?->name ?? 'Barbero';

        return [
            'category' => 'discount_threshold',
            'barber_id' => $this->barber->id,
            'today_count' => $this->todayCount,
            'threshold' => $this->threshold,
            'title' => 'Alerta de descuentos diarios',
            'message' => "{$barberName} registró {$this->todayCount} descuentos hoy (umbral configurado: {$this->threshold}).",
            'action_url' => '/admin/ventas?tab=descuentos',
        ];
    }
}
