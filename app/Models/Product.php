<?php

namespace App\Models;

use App\Enums\ProductType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $name
 * @property ProductType $type
 * @property string|null $description
 * @property string|null $photo_path
 * @property string|null $category
 * @property string|null $price
 * @property int $stock
 * @property int $stock_reserved
 * @property int $min_stock
 * @property string $unit
 * @property string|null $supplier_name
 * @property bool $is_active
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 */
#[Fillable([
    'name',
    'type',
    'description',
    'photo_path',
    'category',
    'price',
    'stock',
    'stock_reserved',
    'min_stock',
    'unit',
    'supplier_name',
    'is_active',
])]
class Product extends Model
{
    use SoftDeletes;

    public function availableStock(): int
    {
        return max(0, $this->stock - $this->stock_reserved);
    }

    /**
     * @return HasMany<InventoryMovement, $this>
     */
    public function inventoryMovements(): HasMany
    {
        return $this->hasMany(InventoryMovement::class);
    }

    /**
     * @return HasMany<OrderItem, $this>
     */
    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /**
     * @return HasMany<SaleItem, $this>
     */
    public function saleItems(): HasMany
    {
        return $this->hasMany(SaleItem::class);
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
            'type' => ProductType::class,
            'price' => 'decimal:2',
            'stock' => 'integer',
            'stock_reserved' => 'integer',
            'min_stock' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
