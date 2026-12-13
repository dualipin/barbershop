<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $name
 * @property string|null $description
 * @property string|null $category
 * @property string|null $photo_path
 * @property int $duration_minutes
 * @property string $appointment_price
 * @property string $walk_in_price
 * @property int|null $suggested_return_days
 * @property bool $is_package
 * @property bool $is_active
 * @property int $display_order
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 */
#[Fillable([
    'name',
    'description',
    'category',
    'photo_path',
    'duration_minutes',
    'appointment_price',
    'walk_in_price',
    'suggested_return_days',
    'is_package',
    'is_active',
    'display_order',
])]
class Service extends Model
{
    use SoftDeletes;

    /**
     * @return BelongsToMany<Barber, $this>
     */
    public function barbers(): BelongsToMany
    {
        return $this->belongsToMany(Barber::class, 'barber_service');
    }

    /**
     * @return BelongsToMany<Service, $this>
     */
    public function packageItems(): BelongsToMany
    {
        return $this->belongsToMany(self::class, 'package_services', 'package_id', 'service_id');
    }

    /**
     * @return BelongsToMany<Service, $this>
     */
    public function includedInPackages(): BelongsToMany
    {
        return $this->belongsToMany(self::class, 'package_services', 'service_id', 'package_id');
    }

    /**
     * @return HasMany<Appointment, $this>
     */
    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class);
    }

    /**
     * @return HasMany<PortfolioPhoto, $this>
     */
    public function portfolioPhotos(): HasMany
    {
        return $this->hasMany(PortfolioPhoto::class);
    }

    /**
     * @return MorphMany<PromotionItem, $this>
     */
    public function promotionItems(): MorphMany
    {
        return $this->morphMany(PromotionItem::class, 'promotable');
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'duration_minutes' => 'integer',
            'appointment_price' => 'decimal:2',
            'walk_in_price' => 'decimal:2',
            'suggested_return_days' => 'integer',
            'is_package' => 'boolean',
            'is_active' => 'boolean',
            'display_order' => 'integer',
        ];
    }
}
