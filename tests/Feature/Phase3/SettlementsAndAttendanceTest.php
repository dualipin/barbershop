<?php

use App\Enums\AdvanceStatus;
use App\Enums\AttendanceStatus;
use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Enums\CashMovementType;
use App\Enums\SettlementStatus;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\BarberAdvance;
use App\Models\BarberSettlement;
use App\Models\CashMovement;
use App\Models\Service;
use App\Models\User;
use App\Notifications\SettlementPaidNotification;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->seed();
    Notification::fake();
});

it('calculates settlement with advances, preserves calculated vs paid after manual adjustment, and notifies barber', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 14:00:00'));

    $admin = User::query()->where('username', 'ADMIN')->firstOrFail();
    $admin->forceFill(['must_change_password' => false])->save();
    $barberUser = User::factory()->barber()->create(['name' => 'Andrés', 'username' => 'andres_s']);
    $barber = Barber::create([
        'user_id' => $barberUser->id,
        'commission_rate' => '50.00',
        'status' => BarberStatus::Active,
        'availability_status' => BarberAvailability::Available,
    ]);

    $service = Service::create([
        'name' => 'Corte Premium',
        'duration_minutes' => 40,
        'appointment_price' => '250.00',
        'walk_in_price' => '300.00',
        'is_active' => true,
    ]);

    // Open register
    $this->actingAs($admin)->post('/admin/caja/abrir', ['opening_balance' => 500])->assertRedirect();

    // Barber completes walk-in of $300 + $40 tip -> $150 commission + $40 tip = $190
    $this->actingAs($barberUser)->post('/barbero/cobros', [
        'service_id' => $service->id,
        'tip_amount' => 40,
        'payments' => [['method' => 'cash', 'amount' => 300]],
    ])->assertRedirect();

    // Admin records $50 advance
    $this->actingAs($admin)->post('/admin/liquidacion/adelantos', [
        'barber_id' => $barber->id,
        'amount' => 50,
        'advance_date' => '2026-12-14',
        'notes' => 'Adelanto comida',
        'payment_method' => 'cash',
    ])->assertRedirect();

    $advance = BarberAdvance::query()->where('barber_id', $barber->id)->firstOrFail();
    expect($advance->status)->toBe(AdvanceStatus::Pending)
        ->and(CashMovement::query()->where('type', CashMovementType::BarberAdvance)->exists())->toBeTrue();

    // Calculate settlement: 150 + 40 - 50 = 140
    $this->actingAs($admin)->post('/admin/liquidacion/calcular', [
        'barber_id' => $barber->id,
        'date' => '2026-12-14',
    ])->assertRedirect();

    $settlement = BarberSettlement::query()->where('barber_id', $barber->id)->firstOrFail();
    expect((float) $settlement->calculated_amount)->toBe(140.0)
        ->and((float) $settlement->final_amount)->toBe(140.0);

    // Adjust final_amount to $160 (bonus), keeping calculated_amount = 140
    $this->actingAs($admin)->patch("/admin/liquidacion/{$settlement->id}/monto", [
        'final_amount' => 160,
        'adjustment_note' => 'Bono puntualidad',
    ])->assertRedirect();

    $settlement->refresh();
    expect((float) $settlement->calculated_amount)->toBe(140.0)
        ->and((float) $settlement->final_amount)->toBe(160.0);

    // Mark paid
    $this->actingAs($admin)->post("/admin/liquidacion/{$settlement->id}/pagar", [
        'payment_method' => 'cash',
    ])->assertRedirect();

    expect($settlement->fresh()->status)->toBe(SettlementStatus::Paid)
        ->and($advance->fresh()->status)->toBe(AdvanceStatus::Deducted)
        ->and(CashMovement::query()->where('type', CashMovementType::BarberSettlement)->exists())->toBeTrue();

    Notification::assertSentTo($barberUser, SettlementPaidNotification::class);

    // Barber can view earnings page
    $this->actingAs($barberUser)->get('/barbero/ganancias')->assertOk();
});

it('allows admin to adjust barber attendance with audit trail', function () {
    $admin = User::query()->where('username', 'ADMIN')->firstOrFail();
    $admin->forceFill(['must_change_password' => false])->save();
    $barberUser = User::factory()->barber()->create(['name' => 'Sofía', 'username' => 'sofia_a']);
    $barber = Barber::create([
        'user_id' => $barberUser->id,
        'commission_rate' => '50.00',
        'status' => BarberStatus::Active,
        'availability_status' => BarberAvailability::Offline,
    ]);

    $this->actingAs($admin)->post('/admin/asistencia/corregir', [
        'barber_id' => $barber->id,
        'work_date' => '2026-12-14',
        'status' => AttendanceStatus::ExcusedAbsence->value,
        'notes' => 'Permiso médico autorizado',
    ])->assertRedirect();

    $attendance = Attendance::query()->where('barber_id', $barber->id)->firstOrFail();
    expect($attendance->status)->toBe(AttendanceStatus::ExcusedAbsence)
        ->and($attendance->adjusted_by_user_id)->toBe($admin->id)
        ->and(AuditLog::query()->where('action', 'attendance.adjusted')->exists())->toBeTrue();
});
