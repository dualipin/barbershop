<?php

use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Enums\DiscountStatus;
use App\Enums\SaleStatus;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\Sale;
use App\Models\SaleDiscount;
use App\Models\Service;
use App\Models\User;
use App\Notifications\BarberDiscountThresholdExceededNotification;
use App\Notifications\DiscountApprovalRequestedNotification;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->seed();
    Notification::fake();
});

it('holds discounts exceeding barber cap as pending approval and triggers daily threshold alert', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 13:00:00'));

    $admin = User::query()->where('username', 'ADMIN')->firstOrFail();
    $admin->forceFill(['must_change_password' => false])->save();
    $barberUser = User::factory()->barber()->create(['name' => 'Diego', 'username' => 'diego_d']);
    $barber = Barber::create([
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

    // 1. Discount over 20% cap (35%) -> pending_discount_approval + notification
    $this->actingAs($barberUser)->post('/barbero/cobros', [
        'service_id' => $service->id,
        'discount' => [
            'type' => 'percentage',
            'value' => 35,
            'reason_type' => 'other',
            'reason_note' => 'Cortesía especial',
        ],
        'payments' => [['method' => 'cash', 'amount' => 195]],
    ])->assertRedirect();

    $pendingSale = Sale::query()->latest('id')->firstOrFail();
    $discount = SaleDiscount::query()->where('sale_id', $pendingSale->id)->firstOrFail();

    expect($pendingSale->status)->toBe(SaleStatus::PendingDiscountApproval)
        ->and($discount->status)->toBe(DiscountStatus::PendingApproval)
        ->and((float) $discount->discount_amount)->toBe(105.0)
        ->and(AuditLog::query()->where('action', 'discount.pending_approval')->exists())->toBeTrue();

    Notification::assertSentTo($admin, DiscountApprovalRequestedNotification::class);

    // Admin approves & settles with split payment
    $this->actingAs($admin)->post("/admin/cobros/{$pendingSale->id}/aprobar-descuento", [
        'payments' => [
            ['method' => 'cash', 'amount' => 100],
            ['method' => 'transfer', 'amount' => 95],
        ],
    ])->assertRedirect()->assertSessionHas('success');

    expect($pendingSale->fresh()->status)->toBe(SaleStatus::Paid)
        ->and($discount->fresh()->status)->toBe(DiscountStatus::Applied)
        ->and($pendingSale->payments()->count())->toBe(2);

    // 2. Exceed daily discount alert threshold (default 3 -> 4th discount triggers alert)
    for ($i = 0; $i < 3; $i++) {
        $this->actingAs($barberUser)->post('/barbero/cobros', [
            'service_id' => $service->id,
            'discount' => [
                'type' => 'percentage',
                'value' => 10,
                'reason_type' => 'promotion',
            ],
            'payments' => [['method' => 'cash', 'amount' => 270]],
        ])->assertRedirect();
    }

    Notification::assertSentTo($admin, BarberDiscountThresholdExceededNotification::class);
    expect(AuditLog::query()->where('action', 'discount.daily_threshold_exceeded')->exists())->toBeTrue();
});
