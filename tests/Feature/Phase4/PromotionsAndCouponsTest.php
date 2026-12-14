<?php

use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Enums\PromotionType;
use App\Enums\SaleStatus;
use App\Models\Barber;
use App\Models\Promotion;
use App\Models\Sale;
use App\Models\Service;
use App\Models\User;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->seed();
    Notification::fake();
});

it('creates promotions, validates coupon codes, and applies them in quick charge', function () {
    $admin = User::query()->where('username', 'ADMIN')->firstOrFail();
    $admin->forceFill(['must_change_password' => false])->save();

    $barberUser = User::factory()->barber()->create(['name' => 'Diego', 'username' => 'diego_p']);
    Barber::create([
        'user_id' => $barberUser->id,
        'commission_rate' => '50.00',
        'status' => BarberStatus::Active,
        'availability_status' => BarberAvailability::Available,
    ]);

    $service = Service::create([
        'name' => 'Corte + Barba',
        'duration_minutes' => 45,
        'appointment_price' => '250.00',
        'walk_in_price' => '300.00',
        'is_active' => true,
    ]);

    $this->actingAs($admin)->post('/admin/promociones', [
        'name' => 'Descuento Cupón VIP',
        'type' => PromotionType::Percentage->value,
        'value' => 20,
        'coupon_code' => 'VIP20',
        'starts_at' => now()->subDay()->toDateString(),
        'ends_at' => now()->addDays(10)->toDateString(),
        'max_uses' => 5,
        'applies_to_all' => true,
    ])->assertRedirect();

    $promo = Promotion::query()->where('coupon_code', 'VIP20')->firstOrFail();

    // Validate coupon endpoint
    $this->actingAs($barberUser)->postJson('/cobros/validar-cupon', [
        'coupon_code' => 'VIP20',
        'lines' => [
            ['service_id' => $service->id, 'quantity' => 1, 'unit_price' => 300],
        ],
    ])->assertOk()
        ->assertJson([
            'valid' => true,
            'discount_amount' => 60,
        ]);

    // Quick charge with coupon code -> 300 - 60 = 240
    $this->actingAs($barberUser)->post('/barbero/cobros', [
        'service_id' => $service->id,
        'coupon_code' => 'VIP20',
        'payments' => [['method' => 'cash', 'amount' => 240]],
    ])->assertRedirect();

    $sale = Sale::query()->latest('id')->firstOrFail();
    expect($sale->status)->toBe(SaleStatus::Paid)
        ->and((float) $sale->discount_total)->toBe(60.0)
        ->and((float) $sale->total)->toBe(240.0)
        ->and($promo->fresh()->uses_count)->toBe(1);
});
