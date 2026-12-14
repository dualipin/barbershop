<?php

use App\Enums\ProductType;
use App\Models\AuditLog;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\User;
use App\Notifications\LowStockAlertNotification;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->seed();
    Notification::fake();
});

it('manages retail and supply inventory, records movements, audit logs, and sends low stock alerts', function () {
    $admin = User::query()->where('username', 'ADMIN')->firstOrFail();
    $admin->forceFill(['must_change_password' => false])->save();

    // Create retail product
    $this->actingAs($admin)->post('/admin/inventario', [
        'name' => 'Cera Brillante',
        'type' => ProductType::Retail->value,
        'category' => 'Estilizado',
        'price' => 220,
        'stock' => 5,
        'min_stock' => 3,
        'unit' => 'pz',
        'supplier_name' => 'Distribuidora Sur',
    ])->assertRedirect();

    $product = Product::query()->where('name', 'Cera Brillante')->firstOrFail();
    expect($product->stock)->toBe(5)
        ->and(InventoryMovement::query()->where('product_id', $product->id)->count())->toBe(1)
        ->and(AuditLog::query()->where('action', 'inventory.product_created')->exists())->toBeTrue();

    // Out movement drops stock to 2 (<= min_stock 3) -> triggers LowStockAlertNotification
    $this->actingAs($admin)->post("/admin/inventario/{$product->id}/movimiento", [
        'type' => 'out',
        'quantity' => 3,
        'detail' => 'Salida por merma',
    ])->assertRedirect();

    expect($product->fresh()->stock)->toBe(2);
    Notification::assertSentTo($admin, LowStockAlertNotification::class);

    // Adjustment movement
    $this->actingAs($admin)->post("/admin/inventario/{$product->id}/movimiento", [
        'type' => 'adjustment',
        'quantity' => 10,
        'detail' => 'Conteo físico',
    ])->assertRedirect();

    expect($product->fresh()->stock)->toBe(10);

    // Toggle active
    $this->actingAs($admin)->patch("/admin/inventario/{$product->id}/estado")->assertRedirect();
    expect($product->fresh()->is_active)->toBeFalse();
});
