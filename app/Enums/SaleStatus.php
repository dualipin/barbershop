<?php

namespace App\Enums;

enum SaleStatus: string
{
    case Paid = 'paid';
    case PendingPayment = 'pending_payment';
    case PendingDiscountApproval = 'pending_discount_approval';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Paid => 'Pagada',
            self::PendingPayment => 'Pendiente de pago',
            self::PendingDiscountApproval => 'Descuento pendiente de autorización',
            self::Cancelled => 'Cancelada',
        };
    }
}
