<?php

namespace App\Enums;

enum DiscountStatus: string
{
    case Applied = 'applied';
    case PendingApproval = 'pending_approval';
    case Rejected = 'rejected';

    public function label(): string
    {
        return match ($this) {
            self::Applied => 'Aplicado',
            self::PendingApproval => 'Pendiente de autorización',
            self::Rejected => 'Rechazado',
        };
    }
}
