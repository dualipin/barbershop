<?php

namespace App\Enums;

enum OtpChannel: string
{
    case Email = 'email';

    public function label(): string
    {
        return match ($this) {
            self::Email => 'Correo electrónico',
        };
    }
}
