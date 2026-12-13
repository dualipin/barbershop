<?php

namespace App\Enums;

enum DiscountReason: string
{
    case Promotion = 'promotion';
    case FrequentClient = 'frequent_client';
    case PriceCorrection = 'price_correction';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::Promotion => 'Promoción',
            self::FrequentClient => 'Cliente frecuente',
            self::PriceCorrection => 'Corrección de precio',
            self::Other => 'Otro',
        };
    }
}
