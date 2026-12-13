<?php

namespace App\Models;

use App\Enums\SettlementStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $barber_id
 * @property Carbon $settlement_date
 * @property string $commissions_total
 * @property string $tips_total
 * @property string $advances_deducted
 * @property string $calculated_amount
 * @property string $final_amount
 * @property string|null $adjustment_note
 * @property SettlementStatus $status
 * @property int|null $paid_by_user_id
 * @property Carbon|null $paid_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'barber_id',
    'settlement_date',
    'commissions_total',
    'tips_total',
    'advances_deducted',
    'calculated_amount',
    'final_amount',
    'adjustment_note',
    'status',
    'paid_by_user_id',
    'paid_at',
])]
class BarberSettlement extends Model
{
    /**
     * @return BelongsTo<Barber, $this>
     */
    public function barber(): BelongsTo
    {
        return $this->belongsTo(Barber::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function paidBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'paid_by_user_id');
    }

    /**
     * @return HasMany<SaleItem, $this>
     */
    public function saleItems(): HasMany
    {
        return $this->hasMany(SaleItem::class, 'settlement_id');
    }

    /**
     * @return HasMany<BarberAdvance, $this>
     */
    public function advances(): HasMany
    {
        return $this->hasMany(BarberAdvance::class, 'settlement_id');
    }

    /**
     * @return MorphMany<CashMovement, $this>
     */
    public function cashMovements(): MorphMany
    {
        return $this->morphMany(CashMovement::class, 'reference');
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'settlement_date' => 'date',
            'commissions_total' => 'decimal:2',
            'tips_total' => 'decimal:2',
            'advances_deducted' => 'decimal:2',
            'calculated_amount' => 'decimal:2',
            'final_amount' => 'decimal:2',
            'status' => SettlementStatus::class,
            'paid_at' => 'datetime',
        ];
    }
}
