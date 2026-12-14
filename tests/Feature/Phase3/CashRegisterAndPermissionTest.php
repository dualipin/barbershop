<?php

use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Enums\CashRegisterStatus;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Models\Sale;
use App\Models\Service;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->seed();
    Notification::fake();
});

it('integrates barber sales made before opening when cash register is opened and enforces can_operate_cash_register', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 09:30:00'));

    $admin = User::query()->where('username', 'ADMIN')->firstOrFail();
    $admin->forceFill(['must_change_password' => false])->save();
    $barberUser = User::factory()->barber()->create(['name' => 'Raúl', 'username' => 'raul_c']);
    $barber = Barber::create([
        'user_id' => $barberUser->id,
        'commission_rate' => '50.00',
        'can_operate_cash_register' => false,
        'status' => BarberStatus::Active,
        'availability_status' => BarberAvailability::Available,
    ]);

    $service = Service::create([
        'name' => 'Fade',
        'duration_minutes' => 30,
        'appointment_price' => '180.00',
        'walk_in_price' => '200.00',
        'is_active' => true,
    ]);

    // Barber without cash permission cannot access /barbero/caja
    $this->actingAs($barberUser)->get('/barbero/caja')->assertForbidden();

    // Barber charges walk-in BEFORE cash register is opened
    $this->actingAs($barberUser)->post('/barbero/cobros', [
        'service_id' => $service->id,
        'payments' => [['method' => 'cash', 'amount' => 200]],
    ])->assertRedirect();

    $sale = Sale::query()->latest('id')->firstOrFail();
    expect($sale->cash_register_id)->toBeNull();

    // Admin grants cash permission to barber
    $this->actingAs($admin)->patch("/admin/barberos/{$barber->id}/caja-permiso", [
        'can_operate_cash_register' => true,
    ])->assertRedirect();

    expect($barber->fresh()->can_operate_cash_register)->toBeTrue()
        ->and(AuditLog::query()->where('action', 'barber.cash_permission_updated')->exists())->toBeTrue();

    // Authorized barber opens cash register with $500 -> prior sale auto-integrates
    $this->actingAs($barberUser)->post('/barbero/caja/abrir', [
        'opening_balance' => 500,
    ])->assertRedirect();

    $register = CashRegister::query()->latest('id')->firstOrFail();
    expect($register->status)->toBe(CashRegisterStatus::Open)
        ->and($sale->fresh()->cash_register_id)->toBe($register->id)
        ->and(CashMovement::query()->where('cash_register_id', $register->id)->count())->toBeGreaterThanOrEqual(2);

    // Barber records expense of $80
    $this->actingAs($barberUser)->post('/barbero/caja/gastos', [
        'amount' => 80,
        'payment_method' => 'cash',
        'category' => 'Insumos',
        'description' => 'Navajas',
    ])->assertRedirect();

    // Expected cash = 500 (opening) + 200 (sale) - 80 (expense) = 620
    $this->actingAs($barberUser)->post('/barbero/caja/cerrar', [
        'actual_cash_balance' => 615,
    ])->assertRedirect();

    $register->refresh();
    expect($register->status)->toBe(CashRegisterStatus::Closed)
        ->and((float) $register->expected_cash_balance)->toBe(620.0)
        ->and((float) $register->actual_cash_balance)->toBe(615.0)
        ->and((float) $register->difference)->toBe(-5.0);
});
