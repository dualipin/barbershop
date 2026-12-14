<?php

namespace App\Models;

use App\Enums\PricingTier;
use App\Enums\SaleItemType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $sale_id
 * @property SaleItemType $item_type
 * @property int|null $service_id
 * @property int|null $product_id
 * @property int|null $barber_id
 * @property PricingTier|null $pricing_tier
 * @property string $item_name
 * @property int $quantity
 * @property string $unit_price
 * @property string $discount_amount
 * @property string $line_total
 * @property string $commission_rate
 * @property string $commission_amount
 * @property int|null $settlement_id
 * @property Carbon|null $review_requested_at
 * @property Carbon|null $return_reminder_sent_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'sale_id',
    'item_type',
    'service_id',
    'product_id',
    'barber_id',
    'pricing_tier',
    'item_name',
    'quantity',
    'unit_price',
    'discount_amount',
    'line_total',
    'commission_rate',
    'commission_amount',
    'settlement_id',
    'review_requested_at',
    'return_reminder_sent_at',
])]
class SaleItem extends Model
{
    /**
     * @return BelongsTo<Sale, $this>
     */
    public function sale(): BelongsTo
    {
        return $this->belongsTo(Sale::class);
    }

    /**
     * @return BelongsTo<Service, $this>
     */
    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    /**
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * @return BelongsTo<Barber, $this>
     */
    public function barber(): BelongsTo
    {
        return $this->belongsTo(Barber::class);
    }

    /**
     * @return BelongsTo<BarberSettlement, $this>
     */
    public function settlement(): BelongsTo
    {
        return $this->belongsTo(BarberSettlement::class, 'settlement_id');
    }

    /**
     * @return HasMany<SaleDiscount, $this>
     */
    public function discounts(): HasMany
    {
        return $this->hasMany(SaleDiscount::class);
    }

    /**
     * @return HasOne<Review, $this>
     */
    public function review(): HasOne
    {
        return $this->hasOne(Review::class);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'item_type' => SaleItemType::class,
            'pricing_tier' => PricingTier::class,
            'quantity' => 'integer',
            'unit_price' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'line_total' => 'decimal:2',
            'commission_rate' => 'decimal:2',
            'commission_amount' => 'decimal:2',
            'review_requested_at' => 'datetime',
            'return_reminder_sent_at' => 'datetime',
        ];
    }
}
