<?php

namespace App\Enums;

enum CashMovementType: string
{
    case Opening = 'opening';
    case SaleIncome = 'sale_income';
    case TipIn = 'tip_in';
    case Expense = 'expense';
    case BarberAdvance = 'barber_advance';
    case BarberSettlement = 'barber_settlement';
    case Refund = 'refund';
    case Adjustment = 'adjustment';

    public function label(): string
    {
        return match ($this) {
            self::Opening => 'Apertura de caja',
            self::SaleIncome => 'Ingreso por venta',
            self::TipIn => 'Propina',
            self::Expense => 'Gasto operativo',
            self::BarberAdvance => 'Adelanto a barbero',
            self::BarberSettlement => 'Pago de liquidación',
            self::Refund => 'Devolución',
            self::Adjustment => 'Ajuste de caja',
        };
    }
}
