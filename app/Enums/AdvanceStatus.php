<?php

namespace App\Enums;

enum AdvanceStatus: string
{
    case Pending = 'pending';
    case Deducted = 'deducted';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Pendiente',
            self::Deducted => 'Descontado',
            self::Cancelled => 'Cancelado',
        };
    }
}
