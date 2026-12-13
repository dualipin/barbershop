<?php

namespace App\Models;

use App\Enums\ScheduleBlockStatus;
use App\Enums\ScheduleBlockType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int|null $barber_id
 * @property ScheduleBlockType $type
 * @property ScheduleBlockStatus $status
 * @property Carbon $starts_at
 * @property Carbon|null $ends_at
 * @property string|null $reason
 * @property int $reported_by_user_id
 * @property int|null $approved_by_user_id
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'barber_id',
    'type',
    'status',
    'starts_at',
    'ends_at',
    'reason',
    'reported_by_user_id',
    'approved_by_user_id',
])]
class ScheduleBlock extends Model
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
    public function reportedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_by_user_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by_user_id');
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => ScheduleBlockType::class,
            'status' => ScheduleBlockStatus::class,
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
        ];
    }
}
