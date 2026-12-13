<?php

namespace App\Enums;

enum OrderPaymentOption: string
{
    case OnDelivery = 'on_delivery';
    case TransferUpfront = 'transfer_upfront';

    public function label(): string
    {
        return match ($this) {
            self::OnDelivery => 'Pagar al recoger o recibir',
            self::TransferUpfront => 'Transferencia por adelantado',
        };
    }
}
