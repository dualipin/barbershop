<?php

namespace App\Enums;

enum ProductType: string
{
    case Supply = 'supply';
    case Retail = 'retail';

    public function label(): string
    {
        return match ($this) {
            self::Supply => 'Insumo interno',
            self::Retail => 'Producto de venta',
        };
    }
}
