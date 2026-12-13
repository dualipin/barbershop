<?php

namespace App\Enums;

enum PromotionType: string
{
    case Percentage = 'percentage';
    case FixedAmount = 'fixed_amount';
    case TwoForOne = 'two_for_one';
    case Bundle = 'bundle';

    public function label(): string
    {
        return match ($this) {
            self::Percentage => 'Porcentaje de descuento',
            self::FixedAmount => 'Monto fijo',
            self::TwoForOne => 'Dos por uno',
            self::Bundle => 'Paquete combinado',
        };
    }
}
