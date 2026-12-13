<?php

namespace App\Enums;

enum BusinessDayType: string
{
    case Closed = 'closed';
    case WalkInOnly = 'walk_in_only';
    case Appointments = 'appointments';

    public function label(): string
    {
        return match ($this) {
            self::Closed => 'No laborable',
            self::WalkInOnly => 'Solo sin cita',
            self::Appointments => 'Con citas',
        };
    }
}
