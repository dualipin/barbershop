<?php

use App\Enums\AppointmentStatus;
use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Enums\ProductType;
use App\Enums\SaleStatus;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\Client;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Service;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->seed();
    Notification::fake();
});

function createPhase3Barber(string $name = 'Barbero P3', string $username = 'bp3'): array
{
    $user = User::factory()->barber()->create(['name' => $name, 'username' => $username]);
    $barber = Barber::create([
        'user_id' => $user->id,
        'commission_rate' => '50.00',
        'status' => BarberStatus::Active,
        'availability_status' => BarberAvailability::Available,
    ]);

    return [$user, $barber];
}

it('completes appointment with 1-tap quick charge and supports product + discount + tip with net commission', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 11:00:00'));
    [$barberUser, $barber] = createPhase3Barber('Mateo', 'mateo_p3');

    $service = Service::create([
        'name' => 'Corte Clásico',
        'duration_minutes' => 30,
        'appointment_price' => '200.00',
        'walk_in_price' => '230.00',
        'is_active' => true,
    ]);

    $product = Product::create([
        'name' => 'Cera Mate',
        'type' => ProductType::Retail,
        'price' => '100.00',
        'stock' => 10,
        'stock_reserved' => 0,
        'min_stock' => 2,
        'is_active' => true,
    ]);

    $clientUser = User::factory()->client()->create();
    $client = Client::create([
        'user_id' => $clientUser->id,
        'name' => 'Carlos',
        'phone' => '9361001122',
        'email' => $clientUser->email,
    ]);

    // 1. 1-tap appointment quick charge without extras
    $appt1 = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'service_id' => $service->id,
        'starts_at' => CarbonImmutable::parse('2026-12-14 10:00:00'),
        'ends_at' => CarbonImmutable::parse('2026-12-14 10:30:00'),
        'status' => AppointmentStatus::InProgress,
        'active_slot_key' => Appointment::buildActiveSlotKey($barber->id, CarbonImmutable::parse('2026-12-14 10:00:00')),
        'quoted_price' => '200.00',
    ]);

    $this->actingAs($barberUser)->post('/barbero/cobros', [
        'appointment_id' => $appt1->id,
        'payments' => [['method' => 'cash', 'amount' => 200]],
    ])->assertRedirect();

    $sale1 = Sale::query()->where('appointment_id', $appt1->id)->firstOrFail();
    expect($sale1->status)->toBe(SaleStatus::Paid)
        ->and((float) $sale1->total)->toBe(200.0)
        ->and($appt1->fresh()->status)->toBe(AppointmentStatus::Completed)
        ->and((float) $sale1->items()->first()->commission_amount)->toBe(100.0);

    // 2. Walk-in with product + 10% discount + $30 tip + provisional client
    $this->actingAs($barberUser)->post('/barbero/cobros', [
        'service_id' => $service->id,
        'new_client_name' => 'Luis Visitante',
        'new_client_phone' => '9365550001',
        'products' => [['product_id' => $product->id, 'quantity' => 2]],
        'discount' => [
            'type' => 'percentage',
            'value' => 10,
            'reason_type' => 'frequent_client',
        ],
        'tip_amount' => 30,
        'payments' => [['method' => 'transfer', 'amount' => 387]],
    ])->assertRedirect();

    // Subtotal: 230 (walk-in) + 200 (2x100) = 430; 10% disc = 43; total = 387
    $sale2 = Sale::query()->latest('id')->firstOrFail();
    expect($sale2->status)->toBe(SaleStatus::Paid)
        ->and((float) $sale2->subtotal)->toBe(430.0)
        ->and((float) $sale2->discount_total)->toBe(43.0)
        ->and((float) $sale2->total)->toBe(387.0)
        ->and((float) $sale2->tip_amount)->toBe(30.0)
        ->and($sale2->client->is_provisional)->toBeTrue()
        ->and($product->fresh()->stock)->toBe(8);

    // Service item line_total = 230 - 23 = 207 -> 50% commission = 103.50; product commission = 0
    $serviceItem = $sale2->items()->where('item_type', 'service')->firstOrFail();
    $productItem = $sale2->items()->where('item_type', 'product')->firstOrFail();
    expect((float) $serviceItem->line_total)->toBe(207.0)
        ->and((float) $serviceItem->commission_amount)->toBe(103.5)
        ->and((float) $productItem->commission_amount)->toBe(0.0);

    expect(InventoryMovement::query()->where('reference_id', $sale2->id)->count())->toBe(1);
});

it('allows undo within 5 minutes and blocks barber undo after 5 minutes', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 12:00:00'));
    [$barberUser, $barber] = createPhase3Barber('Hugo', 'hugo_p3');

    $product = Product::create([
        'name' => 'Pomada',
        'type' => ProductType::Retail,
        'price' => '150.00',
        'stock' => 5,
        'stock_reserved' => 0,
        'min_stock' => 1,
        'is_active' => true,
    ]);

    // Product-only walk-in
    $this->actingAs($barberUser)->post('/barbero/cobros', [
        'products' => [['product_id' => $product->id, 'quantity' => 1]],
        'payments' => [['method' => 'cash', 'amount' => 150]],
    ])->assertRedirect();

    $sale = Sale::query()->latest('id')->firstOrFail();
    expect($product->fresh()->stock)->toBe(4);

    // Within 5 minutes -> undo succeeds and restores stock
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 12:04:30'));
    $this->actingAs($barberUser)->post("/barbero/cobros/{$sale->id}/deshacer")
        ->assertRedirect()
        ->assertSessionHas('success');

    expect($sale->fresh()->status)->toBe(SaleStatus::Cancelled)
        ->and($product->fresh()->stock)->toBe(5)
        ->and(AuditLog::query()->where('action', 'sale.undone')->exists())->toBeTrue();

    // Second sale, then advance > 5 minutes -> blocked for barber
    $this->actingAs($barberUser)->post('/barbero/cobros', [
        'products' => [['product_id' => $product->id, 'quantity' => 1]],
        'payments' => [['method' => 'cash', 'amount' => 150]],
    ])->assertRedirect();

    $sale2 = Sale::query()->latest('id')->firstOrFail();
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 12:11:00'));

    $this->actingAs($barberUser)->post("/barbero/cobros/{$sale2->id}/deshacer")
        ->assertRedirect()
        ->assertSessionHas('error');

    expect($sale2->fresh()->status)->toBe(SaleStatus::Paid);
});

it('rejects card payment method', function () {
    [$barberUser] = createPhase3Barber('Leo', 'leo_p3');
    $service = Service::create([
        'name' => 'Barba',
        'duration_minutes' => 20,
        'appointment_price' => '100.00',
        'walk_in_price' => '120.00',
        'is_active' => true,
    ]);

    $this->actingAs($barberUser)->post('/barbero/cobros', [
        'service_id' => $service->id,
        'payments' => [['method' => 'card', 'amount' => 120]],
    ])->assertSessionHas('error');
});
