<?php

namespace App\Enums;

enum UserRole: string
{
    case Admin = 'admin';
    case Barber = 'barber';
    case Client = 'client';

    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Administrador',
            self::Barber => 'Barbero',
            self::Client => 'Cliente',
        };
    }
}
