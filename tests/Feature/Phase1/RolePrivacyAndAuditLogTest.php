<?php

use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\Client;
use App\Models\User;

it('enforces strict role isolation across admin, barber, and client panels', function () {
    $this->seed();

    $barberUser = User::factory()->barber()->create([
        'username' => 'barbero1',
        'password' => 'Barbero123!',
    ]);
    Barber::create([
        'user_id' => $barberUser->id,
        'commission_rate' => '50.00',
        'status' => BarberStatus::Active,
        'availability_status' => BarberAvailability::Available,
    ]);

    $clientUser = User::factory()->client()->create([
        'email' => 'cliente@example.com',
    ]);
    Client::create([
        'user_id' => $clientUser->id,
        'name' => $clientUser->name,
        'phone' => '9361033091',
        'email' => $clientUser->email,
        'is_provisional' => false,
    ]);

    // Barber cannot access admin or client
    $this->actingAs($barberUser)->get('/admin')->assertForbidden();
    $this->actingAs($barberUser)->get('/cliente')->assertForbidden();
    $this->actingAs($barberUser)->get('/barbero')->assertOk();
    $this->actingAs($barberUser)->get('/barbero/perfil')->assertOk();

    // Barber can update own password from Mi perfil y horario
    $this->actingAs($barberUser)->put('/barbero/perfil/contrasena', [
        'current_password' => 'Barbero123!',
        'password' => 'NuevaClave99!',
        'password_confirmation' => 'NuevaClave99!',
    ])->assertRedirect();

    // Client cannot access admin or barber
    $this->actingAs($clientUser)->get('/admin')->assertForbidden();
    $this->actingAs($clientUser)->get('/barbero')->assertForbidden();
    $this->actingAs($clientUser)->get('/cliente')->assertOk();
    $this->actingAs($clientUser)->get('/cliente/perfil')->assertOk();
});

it('keeps audit_logs strictly immutable and read-only', function () {
    $this->seed();

    $admin = User::where('username', 'ADMIN')->first();
    $admin->update(['must_change_password' => false, 'password' => 'JadhiAdmin2026!']);

    $log = AuditLog::create([
        'user_id' => $admin->id,
        'action' => 'test.immutable',
        'description' => 'Entrada de prueba inalterable',
    ]);

    expect(fn () => $log->update(['description' => 'Alterado']))->toThrow(LogicException::class)
        ->and(fn () => $log->delete())->toThrow(LogicException::class);

    $this->actingAs($admin)->get('/admin/bitacora')->assertOk();
    $this->actingAs($admin)->delete("/admin/bitacora/{$log->id}")->assertNotFound();
});
