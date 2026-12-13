<?php

namespace App\Models;

use App\Enums\DiscountReason;
use App\Enums\DiscountStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $sale_id
 * @property int|null $sale_item_id
 * @property int|null $promotion_id
 * @property string|null $coupon_code
 * @property int $applied_by_user_id
 * @property int|null $approved_by_user_id
 * @property string $original_amount
 * @property string $discount_amount
 * @property DiscountReason $reason_type
 * @property string|null $reason_note
 * @property DiscountStatus $status
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'sale_id',
    'sale_item_id',
    'promotion_id',
    'coupon_code',
    'applied_by_user_id',
    'approved_by_user_id',
    'original_amount',
    'discount_amount',
    'reason_type',
    'reason_note',
    'status',
])]
class SaleDiscount extends Model
{
    /**
     * @return BelongsTo<Sale, $this>
     */
    public function sale(): BelongsTo
    {
        return $this->belongsTo(Sale::class);
    }

    /**
     * @return BelongsTo<SaleItem, $this>
     */
    public function saleItem(): BelongsTo
    {
        return $this->belongsTo(SaleItem::class);
    }

    /**
     * @return BelongsTo<Promotion, $this>
     */
    public function promotion(): BelongsTo
    {
        return $this->belongsTo(Promotion::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function appliedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'applied_by_user_id');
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
            'original_amount' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'reason_type' => DiscountReason::class,
            'status' => DiscountStatus::class,
        ];
    }
}
