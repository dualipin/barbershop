<?php

namespace App\Models;

use App\Enums\CashRegisterStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $opened_by_user_id
 * @property int|null $closed_by_user_id
 * @property Carbon $opened_at
 * @property Carbon|null $closed_at
 * @property string $opening_balance
 * @property string|null $expected_cash_balance
 * @property string|null $actual_cash_balance
 * @property string|null $difference
 * @property CashRegisterStatus $status
 * @property string|null $notes
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'opened_by_user_id',
    'closed_by_user_id',
    'opened_at',
    'closed_at',
    'opening_balance',
    'expected_cash_balance',
    'actual_cash_balance',
    'difference',
    'status',
    'notes',
])]
class CashRegister extends Model
{
    /**
     * @return BelongsTo<User, $this>
     */
    public function openedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opened_by_user_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function closedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'closed_by_user_id');
    }

    /**
     * @return HasMany<Sale, $this>
     */
    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class);
    }

    /**
     * @return HasMany<CashMovement, $this>
     */
    public function cashMovements(): HasMany
    {
        return $this->hasMany(CashMovement::class);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'opened_at' => 'datetime',
            'closed_at' => 'datetime',
            'opening_balance' => 'decimal:2',
            'expected_cash_balance' => 'decimal:2',
            'actual_cash_balance' => 'decimal:2',
            'difference' => 'decimal:2',
            'status' => CashRegisterStatus::class,
        ];
    }
}
