<?php

namespace App\Models;

use App\Enums\BusinessDayType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $day_of_week
 * @property BusinessDayType $day_type
 * @property string|null $open_time
 * @property string|null $close_time
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['day_of_week', 'day_type', 'open_time', 'close_time'])]
class BusinessSchedule extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'day_of_week' => 'integer',
            'day_type' => BusinessDayType::class,
        ];
    }
}
