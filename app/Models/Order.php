<?php

namespace App\Models;

use App\Enums\DeliveryType;
use App\Enums\OrderPaymentOption;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $order_number
 * @property int $client_id
 * @property int|null $shipping_zone_id
 * @property OrderStatus $status
 * @property DeliveryType $delivery_type
 * @property string|null $shipping_address
 * @property OrderPaymentOption $payment_option
 * @property PaymentMethod|null $payment_method
 * @property string|null $transfer_receipt_path
 * @property int|null $receipt_validated_by
 * @property Carbon|null $receipt_validated_at
 * @property string $subtotal
 * @property string $shipping_cost
 * @property string $discount_total
 * @property string $total
 * @property Carbon|null $expires_at
 * @property Carbon|null $paid_at
 * @property Carbon|null $delivered_at
 * @property Carbon|null $cancelled_at
 * @property int|null $cancelled_by_user_id
 * @property string|null $cancellation_reason
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'order_number',
    'client_id',
    'shipping_zone_id',
    'status',
    'delivery_type',
    'shipping_address',
    'payment_option',
    'payment_method',
    'transfer_receipt_path',
    'receipt_validated_by',
    'receipt_validated_at',
    'subtotal',
    'shipping_cost',
    'discount_total',
    'total',
    'expires_at',
    'paid_at',
    'delivered_at',
    'cancelled_at',
    'cancelled_by_user_id',
    'cancellation_reason',
])]
class Order extends Model
{
    /**
     * @return BelongsTo<Client, $this>
     */
    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    /**
     * @return BelongsTo<ShippingZone, $this>
     */
    public function shippingZone(): BelongsTo
    {
        return $this->belongsTo(ShippingZone::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function receiptValidatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'receipt_validated_by');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function cancelledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelled_by_user_id');
    }

    /**
     * @return HasMany<OrderItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /**
     * @return HasOne<Sale, $this>
     */
    public function sale(): HasOne
    {
        return $this->hasOne(Sale::class);
    }

    /**
     * @return MorphMany<InventoryMovement, $this>
     */
    public function inventoryMovements(): MorphMany
    {
        return $this->morphMany(InventoryMovement::class, 'reference');
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'delivery_type' => DeliveryType::class,
            'payment_option' => OrderPaymentOption::class,
            'payment_method' => PaymentMethod::class,
            'receipt_validated_at' => 'datetime',
            'subtotal' => 'decimal:2',
            'shipping_cost' => 'decimal:2',
            'discount_total' => 'decimal:2',
            'total' => 'decimal:2',
            'expires_at' => 'datetime',
            'paid_at' => 'datetime',
            'delivered_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }
}
