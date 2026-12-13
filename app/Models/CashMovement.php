<?php

namespace App\Models;

use App\Enums\CashMovementDirection;
use App\Enums\CashMovementType;
use App\Enums\PaymentMethod;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int|null $cash_register_id
 * @property int $user_id
 * @property CashMovementType $type
 * @property CashMovementDirection $direction
 * @property PaymentMethod $payment_method
 * @property string $amount
 * @property string|null $category
 * @property string $description
 * @property string|null $reference_type
 * @property int|null $reference_id
 * @property Carbon $occurred_at
 * @property Carbon $created_at
 */
#[Fillable([
    'cash_register_id',
    'user_id',
    'type',
    'direction',
    'payment_method',
    'amount',
    'category',
    'description',
    'reference_type',
    'reference_id',
    'occurred_at',
    'created_at',
])]
class CashMovement extends Model
{
    public const UPDATED_AT = null;

    /**
     * @return BelongsTo<CashRegister, $this>
     */
    public function cashRegister(): BelongsTo
    {
        return $this->belongsTo(CashRegister::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return MorphTo<Model, $this>
     */
    public function reference(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => CashMovementType::class,
            'direction' => CashMovementDirection::class,
            'payment_method' => PaymentMethod::class,
            'amount' => 'decimal:2',
            'occurred_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }
}
