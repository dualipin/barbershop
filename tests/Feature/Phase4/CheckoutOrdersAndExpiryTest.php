<?php

use App\Enums\CashRegisterStatus;
use App\Enums\DeliveryType;
use App\Enums\OrderPaymentOption;
use App\Enums\OrderStatus;
use App\Enums\ProductType;
use App\Enums\SettingType;
use App\Models\AuditLog;
use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Models\Client;
use App\Models\Order;
use App\Models\Product;
use App\Models\Sale;
use App\Models\ShippingZone;
use App\Models\User;
use App\Notifications\NewWebOrderNotification;
use App\Notifications\OrderExpiredNotification;
use App\Notifications\OrderStatusUpdatedNotification;
use App\Notifications\TransferReceiptReceivedNotification;
use App\Services\SettingsService;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->seed();
    Notification::fake();
    Storage::fake('public');
});

it('completes checkout with zone shipping and receipt, reserves stock, validates payment, and impacts cash register on delivery', function () {
    $admin = User::query()->where('username', 'ADMIN')->firstOrFail();
    $admin->forceFill(['must_change_password' => false])->save();

    $settings = app(SettingsService::class);
    $settings->set('store.shipping_mode', 'zones', SettingType::String, 'store');
    $zone = ShippingZone::create(['name' => 'Colonia Centro', 'cost' => 35, 'is_active' => true]);

    $product = Product::create([
        'name' => 'Aceite de Barba',
        'type' => ProductType::Retail,
        'price' => '250.00',
        'stock' => 10,
        'stock_reserved' => 0,
        'min_stock' => 2,
        'unit' => 'pz',
        'is_active' => true,
    ]);

    $clientUser = User::factory()->client()->create(['name' => 'Luis', 'email' => 'luis@example.com']);
    Client::create([
        'user_id' => $clientUser->id,
        'name' => 'Luis',
        'phone' => '9361112233',
        'email' => 'luis@example.com',
        'is_provisional' => false,
    ]);

    // Open cash register
    $this->actingAs($admin)->post('/admin/caja/abrir', ['opening_balance' => 500])->assertRedirect();
    $register = CashRegister::query()->where('status', CashRegisterStatus::Open)->firstOrFail();

    // Client places order with delivery + zone + transfer receipt
    $receipt = UploadedFile::fake()->image('comprobante.jpg');
    $this->actingAs($clientUser)->post('/checkout/pedidos', [
        'items' => [['product_id' => $product->id, 'quantity' => 2]],
        'delivery_type' => DeliveryType::Delivery->value,
        'shipping_zone_id' => $zone->id,
        'shipping_address' => 'Calle Reforma #12',
        'payment_option' => OrderPaymentOption::TransferUpfront->value,
        'transfer_receipt' => $receipt,
    ])->assertRedirect();

    $order = Order::query()->latest('id')->firstOrFail();
    expect($order->status)->toBe(OrderStatus::Pending)
        ->and((float) $order->subtotal)->toBe(500.0)
        ->and((float) $order->shipping_cost)->toBe(35.0)
        ->and((float) $order->total)->toBe(535.0)
        ->and($order->transfer_receipt_path)->not->toBeNull();

    // Stock reserved = 2, stock still 10, available = 8
    $product->refresh();
    expect($product->stock)->toBe(10)
        ->and($product->stock_reserved)->toBe(2)
        ->and($product->availableStock())->toBe(8);

    Notification::assertSentTo($admin, NewWebOrderNotification::class);
    Notification::assertSentTo($admin, TransferReceiptReceivedNotification::class);

    // Admin validates payment -> marks paid
    $this->actingAs($admin)->post("/admin/pedidos/{$order->id}/pagado")->assertRedirect();
    expect($order->fresh()->status)->toBe(OrderStatus::Paid);
    Notification::assertSentTo($clientUser, OrderStatusUpdatedNotification::class);

    // Admin marks in transit
    $this->actingAs($admin)->post("/admin/pedidos/{$order->id}/en-camino")->assertRedirect();
    expect($order->fresh()->status)->toBe(OrderStatus::InTransit);

    // Admin marks delivered -> deducts real stock permanently and records Sale + CashMovement
    $this->actingAs($admin)->post("/admin/pedidos/{$order->id}/entregado")->assertRedirect();
    $product->refresh();
    expect($order->fresh()->status)->toBe(OrderStatus::Delivered)
        ->and($product->stock)->toBe(8)
        ->and($product->stock_reserved)->toBe(0);

    $sale = Sale::query()->where('order_id', $order->id)->first();
    expect($sale)->not->toBeNull()
        ->and((float) $sale->total)->toBe(535.0)
        ->and($sale->cash_register_id)->toBe($register->id)
        ->and(CashMovement::query()->where('cash_register_id', $register->id)->where('amount', 535.0)->exists())->toBeTrue();
});

it('automatically expires pending unpaid orders past deadline and releases reserved stock', function () {
    $admin = User::query()->where('username', 'ADMIN')->firstOrFail();

    $product = Product::create([
        'name' => 'Shampoo Barba',
        'type' => ProductType::Retail,
        'price' => '190.00',
        'stock' => 6,
        'stock_reserved' => 0,
        'min_stock' => 1,
        'unit' => 'pz',
        'is_active' => true,
    ]);

    $clientUser = User::factory()->client()->create(['name' => 'Ana', 'email' => 'ana@example.com']);
    Client::create([
        'user_id' => $clientUser->id,
        'name' => 'Ana',
        'phone' => '9369998877',
        'email' => 'ana@example.com',
        'is_provisional' => false,
    ]);

    $this->actingAs($clientUser)->post('/checkout/pedidos', [
        'items' => [['product_id' => $product->id, 'quantity' => 3]],
        'delivery_type' => DeliveryType::Pickup->value,
        'payment_option' => OrderPaymentOption::OnDelivery->value,
    ])->assertRedirect();

    $order = Order::query()->latest('id')->firstOrFail();
    expect($product->fresh()->stock_reserved)->toBe(3);

    // Advance time past 48h expiry
    CarbonImmutable::setTestNow(CarbonImmutable::now()->addHours(49));
    $this->artisan('orders:expire-pending')->assertExitCode(0);
    CarbonImmutable::setTestNow();

    expect($order->fresh()->status)->toBe(OrderStatus::Cancelled)
        ->and($product->fresh()->stock_reserved)->toBe(0)
        ->and($product->fresh()->availableStock())->toBe(6)
        ->and(AuditLog::query()->where('action', 'order.expired')->exists())->toBeTrue();

    Notification::assertSentTo($clientUser, OrderExpiredNotification::class);
    Notification::assertSentTo($admin, OrderExpiredNotification::class);
});
