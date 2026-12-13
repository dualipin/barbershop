<?php

namespace App\Enums;

enum PricingTier: string
{
    case Appointment = 'appointment';
    case WalkIn = 'walk_in';
    case Retail = 'retail';

    public function label(): string
    {
        return match ($this) {
            self::Appointment => 'Precio con cita',
            self::WalkIn => 'Precio sin cita',
            self::Retail => 'Precio tienda',
        };
    }
}
