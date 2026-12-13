<?php

namespace App\Models;

use App\Enums\AdvanceStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $barber_id
 * @property int $recorded_by_user_id
 * @property int|null $settlement_id
 * @property string $amount
 * @property Carbon $advance_date
 * @property string|null $notes
 * @property AdvanceStatus $status
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'barber_id',
    'recorded_by_user_id',
    'settlement_id',
    'amount',
    'advance_date',
    'notes',
    'status',
])]
class BarberAdvance extends Model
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
    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by_user_id');
    }

    /**
     * @return BelongsTo<BarberSettlement, $this>
     */
    public function settlement(): BelongsTo
    {
        return $this->belongsTo(BarberSettlement::class, 'settlement_id');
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
            'amount' => 'decimal:2',
            'advance_date' => 'date',
            'status' => AdvanceStatus::class,
        ];
    }
}
