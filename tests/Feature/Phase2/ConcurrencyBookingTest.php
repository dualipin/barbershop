<?php

use App\Enums\AppointmentStatus;
use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Exceptions\SlotConflictException;
use App\Models\Appointment;
use App\Models\Barber;
use App\Models\BarberSchedule;
use App\Models\Client;
use App\Models\Service;
use App\Models\User;
use App\Services\AppointmentBookingService;
use Carbon\CarbonImmutable;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    $this->seed();
    Mail::fake();
});

it('allows only one client to confirm the same slot and returns nearest free slots to the second', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 08:00:00'));

    $barberUser = User::factory()->barber()->create(['name' => 'Marco Ruiz', 'username' => 'marco']);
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
        'name' => 'Corte Clásico',
        'duration_minutes' => 30,
        'appointment_price' => '150.00',
        'walk_in_price' => '180.00',
        'is_active' => true,
    ]);
    $barber->services()->attach($service->id);

    $user1 = User::factory()->client()->create();
    $client1 = Client::create([
        'user_id' => $user1->id,
        'name' => 'Cliente Uno',
        'phone' => '9361000001',
        'email' => $user1->email,
    ]);

    $user2 = User::factory()->client()->create();
    $client2 = Client::create([
        'user_id' => $user2->id,
        'name' => 'Cliente Dos',
        'phone' => '9361000002',
        'email' => $user2->email,
    ]);

    $slotIso = '2026-12-15 11:00:00';

    // First client confirms via HTTP POST
    $first = $this->actingAs($user1)->postJson('/reservar/confirmar', [
        'service_id' => $service->id,
        'barber_id' => (string) $barber->id,
        'starts_at' => $slotIso,
    ]);

    $first->assertStatus(201)->assertJson(['confirmed' => true]);

    // Second client attempts to confirm the exact same slot
    $second = $this->actingAs($user2)->postJson('/reservar/confirmar', [
        'service_id' => $service->id,
        'barber_id' => (string) $barber->id,
        'starts_at' => $slotIso,
    ]);

    $second->assertStatus(409)
        ->assertJson([
            'conflict' => true,
        ]);

    $payload = $second->json();
    expect($payload['nearest_slots'])->not->toBeEmpty();

    $refreshedTimes = collect($payload['refreshed_availability']['slots'])->pluck('time')->all();
    expect($refreshedTimes)->not->toContain('11:00')
        ->and($refreshedTimes)->toContain('11:30');

    // Strictly one confirmed appointment exists for that slot
    expect(
        Appointment::where('barber_id', $barber->id)
            ->where('starts_at', CarbonImmutable::parse($slotIso))
            ->whereIn('status', Appointment::activeStatusValues())
            ->count()
    )->toBe(1);

    // Also verify atomic unique active_slot_key protection at DB level
    expect(fn () => Appointment::create([
        'client_id' => $client2->id,
        'barber_id' => $barber->id,
        'service_id' => $service->id,
        'starts_at' => CarbonImmutable::parse($slotIso),
        'ends_at' => CarbonImmutable::parse($slotIso)->addMinutes(30),
        'status' => AppointmentStatus::Confirmed,
        'active_slot_key' => Appointment::buildActiveSlotKey($barber->id, CarbonImmutable::parse($slotIso)),
        'quoted_price' => '150.00',
    ]))->toThrow(QueryException::class);

    // Verify service layer throws SlotConflictException with nearest slots
    expect(fn () => app(AppointmentBookingService::class)->confirmBooking(
        client: $client2,
        service: $service,
        barber: $barber,
        startsAt: CarbonImmutable::parse($slotIso),
    ))->toThrow(SlotConflictException::class);

    CarbonImmutable::setTestNow();
});
