<?php

use App\Enums\AppointmentStatus;
use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Mail\LoginOtpMail;
use App\Models\Appointment;
use App\Models\Barber;
use App\Models\BarberSchedule;
use App\Models\Client;
use App\Models\ClientGuest;
use App\Models\Service;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    $this->seed();
    Mail::fake();
});

it('blocks same-day duplicate service for the same person but allows booking for another person', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 08:00:00'));

    $barberUser = User::factory()->barber()->create(['name' => 'Luis', 'username' => 'luis']);
    $barber = Barber::create([
        'user_id' => $barberUser->id,
        'commission_rate' => '50.00',
        'status' => BarberStatus::Active,
        'availability_status' => BarberAvailability::Available,
    ]);
    for ($d = 0; $d <= 6; $d++) {
        BarberSchedule::create([
            'barber_id' => $barber->id,
            'day_of_week' => $d,
            'is_working' => $d !== 0,
            'start_time' => $d === 0 ? null : '09:00:00',
            'end_time' => $d === 0 ? null : '18:00:00',
        ]);
    }

    $service = Service::create([
        'name' => 'Corte',
        'duration_minutes' => 30,
        'appointment_price' => '150.00',
        'walk_in_price' => '180.00',
        'is_active' => true,
    ]);
    $barber->services()->attach($service->id);

    $user = User::factory()->client()->create(['name' => 'Juan']);
    $client = Client::create([
        'user_id' => $user->id,
        'name' => 'Juan',
        'phone' => '9361000010',
        'email' => $user->email,
    ]);

    // 1. Juan books for himself at 10:00 (2026-12-15)
    $this->actingAs($user)->postJson('/reservar/confirmar', [
        'service_id' => $service->id,
        'barber_id' => (string) $barber->id,
        'starts_at' => '2026-12-15 10:00:00',
    ])->assertStatus(201);

    // 2. Juan tries to book the same service on the same day for himself -> blocked
    $dup = $this->actingAs($user)->postJson('/reservar/confirmar', [
        'service_id' => $service->id,
        'barber_id' => (string) $barber->id,
        'starts_at' => '2026-12-15 12:00:00',
    ]);

    $dup->assertStatus(422)
        ->assertJson([
            'duplicate' => true,
            'message' => 'Ya tienes un corte reservado este día',
        ]);

    // 3. Juan books the same service on the same day for his son "Mateo" -> allowed
    $this->actingAs($user)->postJson('/reservar/confirmar', [
        'service_id' => $service->id,
        'barber_id' => (string) $barber->id,
        'starts_at' => '2026-12-15 12:00:00',
        'guest_name' => 'Mateo',
    ])->assertStatus(201);

    expect(ClientGuest::where('client_id', $client->id)->where('name', 'Mateo')->exists())->toBeTrue();

    $guestAppt = Appointment::where('client_id', $client->id)->where('guest_name', 'Mateo')->first();
    expect($guestAppt->attendeeDisplayForBarber())->toBe('Mateo (reservó Juan)');

    CarbonImmutable::setTestNow();
});

it('preserves booking returnTo through Step 4 OTP login and Todo está listo', function () {
    $returnTo = '/reservar?paso=5&servicio=1&barbero=any&fecha=2026-12-15&hora=11:00';

    $this->get('/login?context=booking&returnTo='.urlencode($returnTo))->assertOk();

    $this->post('/login/identify', ['identifier' => 'nuevo.reserva@example.com'])->assertRedirect();

    $code = null;
    Mail::assertQueued(LoginOtpMail::class, function (LoginOtpMail $mail) use (&$code) {
        $code = $mail->code;

        return true;
    });

    $this->post('/login/otp', [
        'email' => 'nuevo.reserva@example.com',
        'code' => $code,
    ])->assertRedirect(route('profile.complete.edit'));

    $this->post('/completar-perfil', [
        'name' => 'Roberto Díaz',
        'phone' => '9361234567',
    ])->assertRedirect(route('profile.all-set'));

    $this->post('/todo-listo/continuar')->assertRedirect($returnTo);
});

it('enforces cancellation deadline for clients', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 10:00:00'));

    $barberUser = User::factory()->barber()->create(['name' => 'Luis', 'username' => 'luis2']);
    $barber = Barber::create([
        'user_id' => $barberUser->id,
        'commission_rate' => '50.00',
        'status' => BarberStatus::Active,
        'availability_status' => BarberAvailability::Available,
    ]);
    $service = Service::create([
        'name' => 'Corte',
        'duration_minutes' => 30,
        'appointment_price' => '150.00',
        'walk_in_price' => '180.00',
        'is_active' => true,
    ]);
    $user = User::factory()->client()->create();
    $client = Client::create([
        'user_id' => $user->id,
        'name' => 'Cliente',
        'phone' => '9361000022',
        'email' => $user->email,
    ]);

    // Appointment in 1 hour (< 2h default cancel_min_hours)
    $soonAppt = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'service_id' => $service->id,
        'starts_at' => CarbonImmutable::parse('2026-12-14 11:00:00'),
        'ends_at' => CarbonImmutable::parse('2026-12-14 11:30:00'),
        'status' => AppointmentStatus::Confirmed,
        'active_slot_key' => Appointment::buildActiveSlotKey($barber->id, CarbonImmutable::parse('2026-12-14 11:00:00')),
        'quoted_price' => '150.00',
    ]);

    $this->actingAs($user)
        ->post("/cliente/citas/{$soonAppt->id}/cancelar")
        ->assertSessionHas('error');

    $soonAppt->refresh();
    expect($soonAppt->status)->toBe(AppointmentStatus::Confirmed);

    CarbonImmutable::setTestNow();
});
