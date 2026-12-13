<?php

namespace App\Enums;

enum SettingType: string
{
    case String = 'string';
    case Integer = 'integer';
    case Decimal = 'decimal';
    case Boolean = 'boolean';
    case Json = 'json';

    public function label(): string
    {
        return match ($this) {
            self::String => 'Texto',
            self::Integer => 'Entero',
            self::Decimal => 'Decimal',
            self::Boolean => 'Booleano',
            self::Json => 'JSON',
        };
    }
}
