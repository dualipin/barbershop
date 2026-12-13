<?php

namespace App\Models;

use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $user_id
 * @property string|null $specialty
 * @property string|null $bio
 * @property string $commission_rate
 * @property bool $can_operate_cash_register
 * @property Carbon|null $hire_date
 * @property BarberStatus $status
 * @property BarberAvailability $availability_status
 * @property int $display_order
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 */
#[Fillable([
    'user_id',
    'specialty',
    'bio',
    'commission_rate',
    'can_operate_cash_register',
    'hire_date',
    'status',
    'availability_status',
    'display_order',
])]
class Barber extends Model
{
    use SoftDeletes;

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsToMany<Service, $this>
     */
    public function services(): BelongsToMany
    {
        return $this->belongsToMany(Service::class, 'barber_service');
    }

    /**
     * @return HasMany<BarberSchedule, $this>
     */
    public function schedules(): HasMany
    {
        return $this->hasMany(BarberSchedule::class);
    }

    /**
     * @return HasMany<ScheduleBlock, $this>
     */
    public function scheduleBlocks(): HasMany
    {
        return $this->hasMany(ScheduleBlock::class);
    }

    /**
     * @return HasMany<Appointment, $this>
     */
    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class);
    }

    /**
     * @return HasMany<Attendance, $this>
     */
    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    /**
     * @return HasMany<BarberAdvance, $this>
     */
    public function advances(): HasMany
    {
        return $this->hasMany(BarberAdvance::class);
    }

    /**
     * @return HasMany<BarberSettlement, $this>
     */
    public function settlements(): HasMany
    {
        return $this->hasMany(BarberSettlement::class);
    }

    /**
     * @return HasMany<Sale, $this>
     */
    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class);
    }

    /**
     * @return HasMany<PortfolioPhoto, $this>
     */
    public function portfolioPhotos(): HasMany
    {
        return $this->hasMany(PortfolioPhoto::class);
    }

    /**
     * @return HasMany<Review, $this>
     */
    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'commission_rate' => 'decimal:2',
            'can_operate_cash_register' => 'boolean',
            'hire_date' => 'date',
            'status' => BarberStatus::class,
            'availability_status' => BarberAvailability::class,
            'display_order' => 'integer',
        ];
    }
}
