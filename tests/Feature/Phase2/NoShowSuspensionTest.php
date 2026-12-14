<?php

use App\Enums\AppointmentStatus;
use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\BarberSchedule;
use App\Models\Client;
use App\Models\Service;
use App\Models\User;
use App\Notifications\ClientSuspendedNotification;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->seed();
    Notification::fake();
});

it('blocks no-show before 15m tolerance, suspends after 3 no-shows in 60 days, and reactivates from admin', function () {
    $barberUser = User::factory()->barber()->create(['name' => 'Carlos', 'username' => 'carlos']);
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

    $clientUser = User::factory()->client()->create(['name' => 'Pedro Faltas']);
    $client = Client::create([
        'user_id' => $clientUser->id,
        'name' => 'Pedro Faltas',
        'phone' => '9361000099',
        'email' => $clientUser->email,
    ]);

    $appointments = [];
    for ($i = 1; $i <= 3; $i++) {
        $start = CarbonImmutable::parse("2026-12-0{$i} 10:00:00");
        $appointments[] = Appointment::create([
            'client_id' => $client->id,
            'barber_id' => $barber->id,
            'service_id' => $service->id,
            'starts_at' => $start,
            'ends_at' => $start->addMinutes(30),
            'status' => AppointmentStatus::Confirmed,
            'active_slot_key' => Appointment::buildActiveSlotKey($barber->id, $start),
            'quoted_price' => '150.00',
        ]);
    }

    // Attempt to mark no-show only 10 minutes after starts_at -> blocked
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-01 10:10:00'));
    $this->actingAs($barberUser)
        ->post("/barbero/citas/{$appointments[0]->id}/no-asistio")
        ->assertSessionHas('error');

    expect($appointments[0]->fresh()->status)->toBe(AppointmentStatus::Confirmed);

    // After 15 minutes of tolerance on all 3 dates -> succeeds and triggers suspension on the 3rd
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 10:30:00'));

    foreach ($appointments as $appt) {
        $this->actingAs($barberUser)
            ->post("/barbero/citas/{$appt->id}/no-asistio")
            ->assertSessionHas('success');
    }

    $client->refresh();
    expect($client->isBookingSuspended())->toBeTrue()
        ->and($client->booking_suspended_reason)->toContain('3 inasistencias');

    Notification::assertSentTo($clientUser, ClientSuspendedNotification::class);

    // Client is blocked from booking online
    $this->actingAs($clientUser)
        ->postJson('/reservar/confirmar', [
            'service_id' => $service->id,
            'barber_id' => (string) $barber->id,
            'starts_at' => '2026-12-15 11:00:00',
        ])
        ->assertStatus(403)
        ->assertJson(['suspended' => true]);

    // Client home shows suspension reason & 3 dates
    $this->actingAs($clientUser)->get('/cliente')->assertOk();

    // Admin reactivates client -> logged in Bitácora and client can book again
    $admin = User::where('username', 'ADMIN')->first();
    $admin->update(['must_change_password' => false, 'password' => 'AdminPass2026!']);

    $this->actingAs($admin)
        ->post("/admin/clientes/{$client->id}/reactivar")
        ->assertRedirect();

    $client->refresh();
    expect($client->isBookingSuspended())->toBeFalse()
        ->and(AuditLog::where('action', 'client.booking_reactivated')->exists())->toBeTrue();

    $this->actingAs($clientUser)
        ->postJson('/reservar/confirmar', [
            'service_id' => $service->id,
            'barber_id' => (string) $barber->id,
            'starts_at' => '2026-12-15 11:00:00',
        ])
        ->assertStatus(201);

    // Also verify waiving a single no-show on a suspended client automatically reactivates them
    $client2User = User::factory()->client()->create(['name' => 'Cliente Anular']);
    $client2 = Client::create([
        'user_id' => $client2User->id,
        'name' => 'Cliente Anular',
        'phone' => '9361000088',
        'email' => $client2User->email,
    ]);
    $c2Appts = [];
    for ($j = 1; $j <= 3; $j++) {
        $st = CarbonImmutable::parse("2026-12-0{$j} 14:00:00");
        $c2Appts[] = Appointment::create([
            'client_id' => $client2->id,
            'barber_id' => $barber->id,
            'service_id' => $service->id,
            'starts_at' => $st,
            'ends_at' => $st->addMinutes(30),
            'status' => AppointmentStatus::Confirmed,
            'active_slot_key' => Appointment::buildActiveSlotKey($barber->id, $st),
            'quoted_price' => '150.00',
        ]);
    }
    foreach ($c2Appts as $a) {
        $this->actingAs($barberUser)->post("/barbero/citas/{$a->id}/no-asistio")->assertSessionHas('success');
    }
    expect($client2->fresh()->isBookingSuspended())->toBeTrue();

    $this->actingAs($admin)
        ->post("/admin/agenda/citas/{$c2Appts[0]->id}/anular-falta", ['reason' => 'Error de captura'])
        ->assertRedirect();

    expect($client2->fresh()->isBookingSuspended())->toBeFalse()
        ->and(AuditLog::where('action', 'appointment.no_show_waived')->exists())->toBeTrue();

    CarbonImmutable::setTestNow();
});
