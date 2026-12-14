<?php

use App\Enums\AppointmentStatus;
use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Enums\BusinessDayType;
use App\Enums\ScheduleBlockStatus;
use App\Enums\ScheduleBlockType;
use App\Models\Appointment;
use App\Models\Barber;
use App\Models\BarberSchedule;
use App\Models\BusinessSchedule;
use App\Models\Client;
use App\Models\ScheduleBlock;
use App\Models\Service;
use App\Models\User;
use App\Services\AppointmentBookingService;
use App\Services\AvailabilityService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->seed();
    Mail::fake();
});

function createBarberWithSchedule(string $name, BarberStatus $status = BarberStatus::Active): Barber
{
    $user = User::factory()->barber()->create([
        'name' => $name,
        'username' => strtolower(str_replace(' ', '', $name)).fake()->numberBetween(10, 999),
    ]);

    $barber = Barber::create([
        'user_id' => $user->id,
        'specialty' => 'Cortes clásicos',
        'commission_rate' => '50.00',
        'status' => $status,
        'availability_status' => BarberAvailability::Available,
    ]);

    for ($day = 0; $day <= 6; $day++) {
        BarberSchedule::create([
            'barber_id' => $barber->id,
            'day_of_week' => $day,
            'is_working' => $day !== 0,
            'start_time' => $day === 0 ? null : '09:00:00',
            'end_time' => $day === 0 ? null : '18:00:00',
        ]);
    }

    return $barber;
}

it('calculates free slots respecting duration, minimum 2h advance, blocks, and active appointments', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 08:30:00'));

    $barber = createBarberWithSchedule('Carlos Méndez');
    $service = Service::create([
        'name' => 'Corte + Barba',
        'duration_minutes' => 60,
        'appointment_price' => '250.00',
        'walk_in_price' => '300.00',
        'is_package' => true,
        'is_active' => true,
    ]);
    $barber->services()->attach($service->id);

    $clientUser = User::factory()->client()->create();
    $client = Client::create([
        'user_id' => $clientUser->id,
        'name' => $clientUser->name,
        'phone' => '9361112233',
        'email' => $clientUser->email,
    ]);

    // Existing appointment 11:00 - 12:00
    Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'service_id' => $service->id,
        'starts_at' => CarbonImmutable::parse('2026-12-14 11:00:00'),
        'ends_at' => CarbonImmutable::parse('2026-12-14 12:00:00'),
        'status' => AppointmentStatus::Confirmed,
        'active_slot_key' => Appointment::buildActiveSlotKey($barber->id, CarbonImmutable::parse('2026-12-14 11:00:00')),
        'quoted_price' => '250.00',
    ]);

    // Manual block 14:00 - 15:00
    $admin = User::where('username', 'ADMIN')->first();
    ScheduleBlock::create([
        'barber_id' => $barber->id,
        'type' => ScheduleBlockType::ManualBlock,
        'status' => ScheduleBlockStatus::Approved,
        'starts_at' => CarbonImmutable::parse('2026-12-14 14:00:00'),
        'ends_at' => CarbonImmutable::parse('2026-12-14 15:00:00'),
        'reported_by_user_id' => $admin->id,
        'approved_by_user_id' => $admin->id,
    ]);

    $availability = app(AvailabilityService::class)->getSlotsForDate(
        $service,
        $barber,
        CarbonImmutable::parse('2026-12-14'),
    );

    $times = collect($availability['slots'])->pluck('time')->all();

    // 08:30 + 2h = 10:30 min start -> 09:00 and 10:00 must NOT appear
    expect($times)->not->toContain('09:00')
        ->and($times)->not->toContain('10:00')
        // 10:15 overlaps 11:00-12:00 for 60min service -> excluded
        ->and($times)->not->toContain('10:15')
        ->and($times)->not->toContain('11:00')
        // 12:00 is free
        ->and($times)->toContain('12:00')
        // 13:15 overlaps 14:00-15:00 block -> excluded
        ->and($times)->not->toContain('13:15')
        ->and($times)->not->toContain('14:00')
        ->and($times)->toContain('15:00')
        // 17:15 + 60m > 18:00 close -> excluded; 17:00 is last valid
        ->and($times)->toContain('17:00')
        ->and($times)->not->toContain('17:15');

    CarbonImmutable::setTestNow();
});

it('disables walk-in-only days with the exact required legend', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 08:00:00'));

    $service = Service::create([
        'name' => 'Corte Clásico',
        'duration_minutes' => 30,
        'appointment_price' => '150.00',
        'walk_in_price' => '180.00',
        'is_active' => true,
    ]);

    // Make Tuesday (day_of_week = 2, 2026-12-15) walk-in-only
    BusinessSchedule::where('day_of_week', 2)->update([
        'day_type' => BusinessDayType::WalkInOnly,
    ]);

    $res = app(AvailabilityService::class)->getSlotsForDate(
        $service,
        null,
        CarbonImmutable::parse('2026-12-15'),
    );

    expect($res['status'])->toBe('walk_in_only')
        ->and($res['message'])->toBe('Este día solo atendemos sin cita, ven directo')
        ->and($res['slots'])->toBeEmpty();

    // Also test a specific date WalkInOnly block (Wednesday 2026-12-16)
    $admin = User::where('username', 'ADMIN')->first();
    ScheduleBlock::create([
        'barber_id' => null,
        'type' => ScheduleBlockType::WalkInOnly,
        'status' => ScheduleBlockStatus::Approved,
        'starts_at' => CarbonImmutable::parse('2026-12-16 00:00:00'),
        'ends_at' => CarbonImmutable::parse('2026-12-16 23:59:59'),
        'reported_by_user_id' => $admin->id,
        'approved_by_user_id' => $admin->id,
    ]);

    $blockRes = app(AvailabilityService::class)->getSlotsForDate(
        $service,
        null,
        CarbonImmutable::parse('2026-12-16'),
    );

    expect($blockRes['status'])->toBe('walk_in_only')
        ->and($blockRes['message'])->toBe('Este día solo atendemos sin cita, ven directo');

    CarbonImmutable::setTestNow();
});

it('shows friendly return message and suggested barbers for temporarily absent barber, and hides inactive barbers', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 08:00:00'));

    $carlos = createBarberWithSchedule('Carlos López', BarberStatus::Active);
    $luis = createBarberWithSchedule('Luis García', BarberStatus::Active);
    $inactive = createBarberWithSchedule('Pedro Baja', BarberStatus::Inactive);

    $service = Service::create([
        'name' => 'Fade',
        'duration_minutes' => 30,
        'appointment_price' => '160.00',
        'walk_in_price' => '190.00',
        'is_active' => true,
    ]);
    $carlos->services()->attach($service->id);
    $luis->services()->attach($service->id);
    $inactive->services()->attach($service->id);

    $admin = User::where('username', 'ADMIN')->first();
    // Carlos off Mon-Wed (Dec 14 - Dec 16), returns Thursday (Dec 17)
    ScheduleBlock::create([
        'barber_id' => $carlos->id,
        'type' => ScheduleBlockType::Vacation,
        'status' => ScheduleBlockStatus::Approved,
        'starts_at' => CarbonImmutable::parse('2026-12-14 00:00:00'),
        'ends_at' => CarbonImmutable::parse('2026-12-16 23:59:59'),
        'reported_by_user_id' => $admin->id,
        'approved_by_user_id' => $admin->id,
    ]);

    $availability = app(AvailabilityService::class)->getSlotsForDate(
        $service,
        $carlos,
        CarbonImmutable::parse('2026-12-14'),
    );

    expect($availability['status'])->toBe('barber_absent')
        ->and($availability['message'])->toContain('Carlos está de descanso y regresa el jueves')
        ->and($availability['absence_info']['suggested_barbers'])->toHaveCount(1)
        ->and($availability['absence_info']['suggested_barbers'][0]['id'])->toBe($luis->id);

    // Inactive barber must be hidden from public site and return 404 on profile
    $this->get('/')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('welcome')
            ->has('barbers', 2)
            ->where('barbers.0.name', 'Carlos López')
            ->where('barbers.1.name', 'Luis García'));

    $this->get("/barberos/{$inactive->id}")->assertNotFound();
    $this->get("/barberos/{$carlos->id}")->assertOk();

    CarbonImmutable::setTestNow();
});

it('freezes appointment quoted_price when service price changes later', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 08:00:00'));

    $barber = createBarberWithSchedule('Carlos');
    $service = Service::create([
        'name' => 'Corte',
        'duration_minutes' => 30,
        'appointment_price' => '150.00',
        'walk_in_price' => '180.00',
        'is_active' => true,
    ]);
    $barber->services()->attach($service->id);

    $clientUser = User::factory()->client()->create();
    $client = Client::create([
        'user_id' => $clientUser->id,
        'name' => $clientUser->name,
        'phone' => '9361112244',
        'email' => $clientUser->email,
    ]);

    $appointment = app(AppointmentBookingService::class)->confirmBooking(
        client: $client,
        service: $service,
        barber: $barber,
        startsAt: CarbonImmutable::parse('2026-12-15 11:00:00'),
    );

    // Admin raises price later
    $service->update(['appointment_price' => '220.00']);

    $appointment->refresh();
    expect($appointment->quoted_price)->toBe('150.00');

    CarbonImmutable::setTestNow();
});
