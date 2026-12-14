<?php

namespace App\Services;

use App\Enums\InventoryMovementType;
use App\Enums\ProductType;
use App\Enums\UserRole;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\User;
use App\Notifications\LowStockAlertNotification;
use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

class InventoryService
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, ?UploadedFile $photo, User $actor): Product
    {
        return DB::transaction(function () use ($data, $photo, $actor): Product {
            $type = ProductType::from((string) $data['type']);
            $photoPath = $photo ? '/storage/'.$photo->store('products', 'public') : null;
            $initialStock = max(0, (int) ($data['stock'] ?? 0));

            $product = Product::create([
                'name' => trim((string) $data['name']),
                'type' => $type,
                'description' => filled($data['description'] ?? null) ? trim((string) $data['description']) : null,
                'photo_path' => $photoPath,
                'category' => filled($data['category'] ?? null) ? trim((string) $data['category']) : null,
                'price' => $type === ProductType::Retail ? round((float) ($data['price'] ?? 0), 2) : null,
                'stock' => $initialStock,
                'stock_reserved' => 0,
                'min_stock' => max(0, (int) ($data['min_stock'] ?? 0)),
                'unit' => trim((string) ($data['unit'] ?? 'pz')) ?: 'pz',
                'supplier_name' => filled($data['supplier_name'] ?? null) ? trim((string) $data['supplier_name']) : null,
                'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : true,
            ]);

            if ($initialStock > 0) {
                InventoryMovement::create([
                    'product_id' => $product->id,
                    'user_id' => $actor->id,
                    'type' => InventoryMovementType::In,
                    'quantity' => $initialStock,
                    'stock_after' => $initialStock,
                    'detail' => 'Existencia inicial',
                    'created_at' => CarbonImmutable::now(),
                ]);
            }

            $this->auditLog->record(
                action: 'inventory.product_created',
                description: "Artículo creado ({$type->label()}): {$product->name} (stock: {$initialStock} {$product->unit}).",
                auditable: $product,
                newValues: $product->only(['name', 'type', 'price', 'stock', 'min_stock', 'unit', 'supplier_name', 'is_active']),
                actor: $actor,
            );

            $this->notifyLowStockIfNeeded($product);

            return $product;
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Product $product, array $data, ?UploadedFile $photo, User $actor): Product
    {
        return DB::transaction(function () use ($product, $data, $photo, $actor): Product {
            $oldValues = $product->only(['name', 'description', 'category', 'price', 'min_stock', 'unit', 'supplier_name', 'is_active']);

            $photoPath = $product->photo_path;
            if ($photo !== null) {
                $photoPath = '/storage/'.$photo->store('products', 'public');
            }

            $product->update([
                'name' => trim((string) $data['name']),
                'description' => filled($data['description'] ?? null) ? trim((string) $data['description']) : null,
                'photo_path' => $photoPath,
                'category' => filled($data['category'] ?? null) ? trim((string) $data['category']) : null,
                'price' => $product->type === ProductType::Retail ? round((float) ($data['price'] ?? 0), 2) : null,
                'min_stock' => max(0, (int) ($data['min_stock'] ?? 0)),
                'unit' => trim((string) ($data['unit'] ?? $product->unit)) ?: 'pz',
                'supplier_name' => filled($data['supplier_name'] ?? null) ? trim((string) $data['supplier_name']) : null,
            ]);

            $this->auditLog->record(
                action: 'inventory.product_updated',
                description: "Artículo actualizado: {$product->name}.",
                auditable: $product,
                oldValues: $oldValues,
                newValues: $product->only(['name', 'description', 'category', 'price', 'min_stock', 'unit', 'supplier_name', 'is_active']),
                actor: $actor,
            );

            $this->notifyLowStockIfNeeded($product);

            return $product->fresh();
        });
    }

    public function toggleActive(Product $product, User $actor): Product
    {
        $oldState = $product->is_active;
        $product->forceFill(['is_active' => ! $oldState])->save();

        $stateLabel = $product->is_active ? 'activado' : 'desactivado';
        $this->auditLog->record(
            action: 'inventory.product_toggled',
            description: "Artículo {$product->name} {$stateLabel}.",
            auditable: $product,
            oldValues: ['is_active' => $oldState],
            newValues: ['is_active' => $product->is_active],
            actor: $actor,
        );

        return $product;
    }

    public function recordMovement(
        Product $product,
        InventoryMovementType $type,
        int $quantity,
        ?string $detail,
        User $actor,
    ): InventoryMovement {
        if (! in_array($type, [InventoryMovementType::In, InventoryMovementType::Out, InventoryMovementType::Adjustment], true)) {
            throw new DomainException('Tipo de movimiento manual no válido.');
        }

        return DB::transaction(function () use ($product, $type, $quantity, $detail, $actor): InventoryMovement {
            /** @var Product $locked */
            $locked = Product::query()->lockForUpdate()->findOrFail($product->id);
            $oldStock = $locked->stock;
            $delta = 0;

            if ($type === InventoryMovementType::In) {
                if ($quantity <= 0) {
                    throw new DomainException('La cantidad de entrada debe ser mayor a cero.');
                }
                $locked->increment('stock', $quantity);
                $delta = $quantity;
            } elseif ($type === InventoryMovementType::Out) {
                if ($quantity <= 0) {
                    throw new DomainException('La cantidad de salida debe ser mayor a cero.');
                }
                if ($locked->availableStock() < $quantity) {
                    throw new DomainException("No hay stock disponible suficiente para dar salida a {$quantity} {$locked->unit} (disponible: {$locked->availableStock()}).");
                }
                $locked->decrement('stock', $quantity);
                $delta = -$quantity;
            } else {
                if ($quantity < 0) {
                    throw new DomainException('La existencia ajustada no puede ser negativa.');
                }
                if ($quantity < $locked->stock_reserved) {
                    throw new DomainException("No puedes ajustar el stock por debajo de las unidades apartadas en pedidos ({$locked->stock_reserved}).");
                }
                $delta = $quantity - $oldStock;
                $locked->forceFill(['stock' => $quantity])->save();
            }

            $locked->refresh();

            $movement = InventoryMovement::create([
                'product_id' => $locked->id,
                'user_id' => $actor->id,
                'type' => $type,
                'quantity' => $delta,
                'stock_after' => $locked->stock,
                'detail' => filled($detail) ? trim((string) $detail) : $type->label(),
                'created_at' => CarbonImmutable::now(),
            ]);

            $this->auditLog->record(
                action: 'inventory.movement_recorded',
                description: "{$type->label()} en {$locked->name}: {$delta} {$locked->unit} (stock final: {$locked->stock}).",
                auditable: $locked,
                oldValues: ['stock' => $oldStock],
                newValues: ['stock' => $locked->stock, 'type' => $type->value, 'quantity' => $delta, 'detail' => $movement->detail],
                actor: $actor,
            );

            $this->notifyLowStockIfNeeded($locked);

            return $movement;
        });
    }

    public function notifyLowStockIfNeeded(Product $product): void
    {
        if (! $product->is_active || $product->min_stock <= 0 || $product->stock > $product->min_stock) {
            return;
        }

        $admins = User::query()
            ->where('role', UserRole::Admin)
            ->where('is_active', true)
            ->get();

        if ($admins->isNotEmpty()) {
            Notification::send($admins, new LowStockAlertNotification($product));
        }
    }
}
