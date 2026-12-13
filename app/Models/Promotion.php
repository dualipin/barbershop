<?php

namespace App\Models;

use App\Enums\PromotionType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $name
 * @property string|null $description
 * @property PromotionType $type
 * @property string $value
 * @property string|null $coupon_code
 * @property Carbon $starts_at
 * @property Carbon $ends_at
 * @property int|null $max_uses
 * @property int $uses_count
 * @property string|null $image_path
 * @property bool $applies_to_all
 * @property bool $is_active
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 */
#[Fillable([
    'name',
    'description',
    'type',
    'value',
    'coupon_code',
    'starts_at',
    'ends_at',
    'max_uses',
    'uses_count',
    'image_path',
    'applies_to_all',
    'is_active',
])]
class Promotion extends Model
{
    use SoftDeletes;

    /**
     * @return HasMany<PromotionItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(PromotionItem::class);
    }

    /**
     * @return HasMany<SaleDiscount, $this>
     */
    public function saleDiscounts(): HasMany
    {
        return $this->hasMany(SaleDiscount::class);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => PromotionType::class,
            'value' => 'decimal:2',
            'starts_at' => 'date',
            'ends_at' => 'date',
            'max_uses' => 'integer',
            'uses_count' => 'integer',
            'applies_to_all' => 'boolean',
            'is_active' => 'boolean',
        ];
    }
}
