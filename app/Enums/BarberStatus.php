<?php

namespace App\Enums;

enum BarberStatus: string
{
    case Active = 'active';
    case OnLeave = 'on_leave';
    case Inactive = 'inactive';

    public function label(): string
    {
        return match ($this) {
            self::Active => 'Activo',
            self::OnLeave => 'De descanso temporal',
            self::Inactive => 'Dado de baja',
        };
    }
}
