<?php

namespace App\Enums;

enum InventoryMovementType: string
{
    case In = 'in';
    case Out = 'out';
    case Adjustment = 'adjustment';
    case Reservation = 'reservation';
    case Release = 'release';
    case SaleDeduction = 'sale_deduction';
    case OrderDelivery = 'order_delivery';

    public function label(): string
    {
        return match ($this) {
            self::In => 'Entrada',
            self::Out => 'Salida',
            self::Adjustment => 'Ajuste',
            self::Reservation => 'Apartado por pedido',
            self::Release => 'Liberación de apartado',
            self::SaleDeduction => 'Descuento por venta',
            self::OrderDelivery => 'Entrega de pedido',
        };
    }
}
