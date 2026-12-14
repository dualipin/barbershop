<?php

use App\Enums\AppointmentStatus;
use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Mail\AppointmentBookedMail;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\BarberSchedule;
use App\Models\Client;
use App\Models\ScheduleBlock;
use App\Models\Service;
use App\Models\User;
use App\Notifications\AppointmentReminderNotification;
use App\Notifications\AppointmentUpdatedNotification;
use App\Notifications\BarberAbsenceReportedNotification;
use App\Notifications\MailDeliveryFailedNotification;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Events\Dispatcher;
use Illuminate\Contracts\Queue\Job;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Queue\Events\JobFailed;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    $this->seed();
    Notification::fake();
});

function seedBarberForMobile(string $name, string $username): array
{
    $user = User::factory()->barber()->create(['name' => $name, 'username' => $username]);
    $barber = Barber::create([
        'user_id' => $user->id,
        'commission_rate' => '50.00',
        'status' => BarberStatus::Active,
        'availability_status' => BarberAvailability::Offline,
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

    return [$user, $barber];
}

it('handles barber attendance, auto availability transitions, and strict cross-barber privacy', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 09:05:00'));

    [$user1, $barber1] = seedBarberForMobile('Barbero Uno', 'b1');
    [$user2, $barber2] = seedBarberForMobile('Barbero Dos', 'b2');

    $service = Service::create([
        'name' => 'Corte',
        'duration_minutes' => 30,
        'appointment_price' => '150.00',
        'walk_in_price' => '180.00',
        'is_active' => true,
    ]);

    $clientUser = User::factory()->client()->create();
    $client = Client::create([
        'user_id' => $clientUser->id,
        'name' => 'Cliente',
        'phone' => '9361000033',
        'email' => $clientUser->email,
    ]);

    $appt = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $barber1->id,
        'service_id' => $service->id,
        'starts_at' => CarbonImmutable::parse('2026-12-14 10:00:00'),
        'ends_at' => CarbonImmutable::parse('2026-12-14 10:30:00'),
        'status' => AppointmentStatus::Confirmed,
        'active_slot_key' => Appointment::buildActiveSlotKey($barber1->id, CarbonImmutable::parse('2026-12-14 10:00:00')),
        'quoted_price' => '150.00',
    ]);

    // Check-in -> Available
    $this->actingAs($user1)->post('/barbero/asistencia/entrada')->assertRedirect();
    expect($barber1->fresh()->availability_status)->toBe(BarberAvailability::Available);

    // Barber 2 cannot operate Barber 1's appointment -> 403
    $this->actingAs($user2)->post("/barbero/citas/{$appt->id}/iniciar")->assertForbidden();

    // Start service -> Busy & in_progress
    $this->actingAs($user1)->post("/barbero/citas/{$appt->id}/iniciar")->assertRedirect();
    expect($barber1->fresh()->availability_status)->toBe(BarberAvailability::Busy)
        ->and($appt->fresh()->status)->toBe(AppointmentStatus::InProgress);

    // Complete service -> Available & completed
    $this->actingAs($user1)->post("/barbero/citas/{$appt->id}/completar")->assertRedirect();
    expect($barber1->fresh()->availability_status)->toBe(BarberAvailability::Available)
        ->and($appt->fresh()->status)->toBe(AppointmentStatus::Completed)
        ->and($appt->fresh()->active_slot_key)->toBeNull();

    // Check-out -> Offline
    $this->actingAs($user1)->post('/barbero/asistencia/salida')->assertRedirect();
    expect($barber1->fresh()->availability_status)->toBe(BarberAvailability::Offline);

    CarbonImmutable::setTestNow();
});

it('handles barber absence notice and mass reassignment covering same-time, same-day-nearest, and saturated cancellation', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 08:00:00'));

    [$absentUser, $absentBarber] = seedBarberForMobile('Carlos Ausente', 'carlos_aus');
    [$otherUser, $otherBarber] = seedBarberForMobile('Luis Libre', 'luis_lib');

    $service = Service::create([
        'name' => 'Corte',
        'duration_minutes' => 60,
        'appointment_price' => '180.00',
        'walk_in_price' => '210.00',
        'is_active' => true,
    ]);
    $absentBarber->services()->attach($service->id);
    $otherBarber->services()->attach($service->id);

    $clientUser = User::factory()->client()->create(['name' => 'Juan']);
    $client = Client::create([
        'user_id' => $clientUser->id,
        'name' => 'Juan',
        'phone' => '9361000055',
        'email' => $clientUser->email,
    ]);

    // Case 1: Dec 15 10:00 -> Luis is free at 10:00 (reassign same time)
    $appt1 = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $absentBarber->id,
        'service_id' => $service->id,
        'starts_at' => CarbonImmutable::parse('2026-12-15 10:00:00'),
        'ends_at' => CarbonImmutable::parse('2026-12-15 11:00:00'),
        'status' => AppointmentStatus::Confirmed,
        'active_slot_key' => Appointment::buildActiveSlotKey($absentBarber->id, CarbonImmutable::parse('2026-12-15 10:00:00')),
        'quoted_price' => '180.00',
    ]);

    // Case 2: Dec 15 12:00 -> Luis is busy at 12:00-13:00, so it moves to nearest free slot on Dec 15 (e.g. 13:00)
    $appt2 = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $absentBarber->id,
        'service_id' => $service->id,
        'starts_at' => CarbonImmutable::parse('2026-12-15 12:00:00'),
        'ends_at' => CarbonImmutable::parse('2026-12-15 13:00:00'),
        'status' => AppointmentStatus::Confirmed,
        'active_slot_key' => Appointment::buildActiveSlotKey($absentBarber->id, CarbonImmutable::parse('2026-12-15 12:00:00')),
        'quoted_price' => '180.00',
    ]);
    Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $otherBarber->id,
        'service_id' => $service->id,
        'starts_at' => CarbonImmutable::parse('2026-12-15 12:00:00'),
        'ends_at' => CarbonImmutable::parse('2026-12-15 13:00:00'),
        'status' => AppointmentStatus::Confirmed,
        'active_slot_key' => Appointment::buildActiveSlotKey($otherBarber->id, CarbonImmutable::parse('2026-12-15 12:00:00')),
        'quoted_price' => '180.00',
    ]);

    // Case 3: Dec 16 10:00 -> Luis is completely booked 09:00-18:00 -> saturated cancellation
    $appt3 = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $absentBarber->id,
        'service_id' => $service->id,
        'starts_at' => CarbonImmutable::parse('2026-12-16 10:00:00'),
        'ends_at' => CarbonImmutable::parse('2026-12-16 11:00:00'),
        'status' => AppointmentStatus::Confirmed,
        'active_slot_key' => Appointment::buildActiveSlotKey($absentBarber->id, CarbonImmutable::parse('2026-12-16 10:00:00')),
        'quoted_price' => '180.00',
    ]);
    for ($h = 9; $h < 18; $h++) {
        $slot = CarbonImmutable::parse(sprintf('2026-12-16 %02d:00:00', $h));
        Appointment::create([
            'client_id' => $client->id,
            'barber_id' => $otherBarber->id,
            'service_id' => $service->id,
            'starts_at' => $slot,
            'ends_at' => $slot->addHour(),
            'status' => AppointmentStatus::Confirmed,
            'active_slot_key' => Appointment::buildActiveSlotKey($otherBarber->id, $slot),
            'quoted_price' => '180.00',
        ]);
    }

    // Barber previews affected count before submitting
    $this->actingAs($absentUser)
        ->getJson('/barbero/ausencias/citas-afectadas?start_date=2026-12-15&end_date=2026-12-16')
        ->assertOk()
        ->assertJson(['count' => 3]);

    // Barber submits absence notice -> notifies Admin
    $this->actingAs($absentUser)->post('/barbero/ausencias', [
        'start_date' => '2026-12-15',
        'end_date' => '2026-12-16',
        'reason' => 'Cita médica',
    ])->assertRedirect();

    $admin = User::where('username', 'ADMIN')->first();
    $admin->update(['must_change_password' => false, 'password' => 'AdminPass2026!']);

    Notification::assertSentTo($admin, BarberAbsenceReportedNotification::class);

    $block = ScheduleBlock::where('barber_id', $absentBarber->id)->latest('id')->first();

    // Admin clicks "Reasignar todas"
    $this->actingAs($admin)
        ->post("/admin/ausencias/{$block->id}/resolver", [])
        ->assertRedirect(route('admin.barbers.index'));

    $appt1->refresh();
    $appt2->refresh();
    $appt3->refresh();

    expect($appt1->barber_id)->toBe($otherBarber->id)
        ->and($appt1->original_barber_id)->toBe($absentBarber->id)
        ->and($appt1->starts_at->format('H:i'))->toBe('10:00')
        ->and($appt2->barber_id)->toBe($otherBarber->id)
        ->and($appt2->starts_at->format('H:i'))->not->toBe('12:00')
        ->and($appt3->status)->toBe(AppointmentStatus::Cancelled)
        ->and($appt3->active_slot_key)->toBeNull();

    Notification::assertSentTo($clientUser, AppointmentUpdatedNotification::class);
    Notification::assertSentTo($otherUser, AppointmentUpdatedNotification::class);
    Notification::assertSentTo($absentUser, AppointmentUpdatedNotification::class);

    expect(AuditLog::where('action', 'appointment.reassigned')->count())->toBe(2)
        ->and(AuditLog::where('action', 'appointment.cancelled_due_to_absence')->count())->toBe(1);

    CarbonImmutable::setTestNow();
});

it('sends 1-day-before appointment reminders via scheduled command and respects client preferences', function () {
    CarbonImmutable::setTestNow(CarbonImmutable::parse('2026-12-14 10:00:00'));

    [, $barber] = seedBarberForMobile('Luis', 'luis_rem');
    $service = Service::create([
        'name' => 'Corte',
        'duration_minutes' => 30,
        'appointment_price' => '150.00',
        'walk_in_price' => '180.00',
        'is_active' => true,
    ]);

    $clientUser = User::factory()->client()->create();
    $client = Client::create([
        'user_id' => $clientUser->id,
        'name' => 'Cliente',
        'phone' => '9361000077',
        'email' => $clientUser->email,
        'notification_preferences' => ['appointment_reminder' => false],
    ]);

    $appt = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'service_id' => $service->id,
        'starts_at' => CarbonImmutable::parse('2026-12-15 10:00:00'),
        'ends_at' => CarbonImmutable::parse('2026-12-15 10:30:00'),
        'status' => AppointmentStatus::Confirmed,
        'active_slot_key' => Appointment::buildActiveSlotKey($barber->id, CarbonImmutable::parse('2026-12-15 10:00:00')),
        'quoted_price' => '150.00',
    ]);

    $this->artisan('appointments:send-reminders')->assertExitCode(0);

    Notification::assertSentTo(
        $clientUser,
        AppointmentReminderNotification::class,
        function (AppointmentReminderNotification $notification, array $channels) use ($clientUser): bool {
            // Only database channel because appointment_reminder is false
            return $channels === ['database'] && $notification->via($clientUser) === ['database'];
        },
    );

    expect($appt->fresh()->reminder_sent_at)->not->toBeNull();

    CarbonImmutable::setTestNow();
});

it('records mail delivery failure in audit log and surfaces alert on admin dashboard', function () {
    $admin = User::where('username', 'ADMIN')->first();
    $admin->update(['must_change_password' => false, 'password' => 'AdminPass2026!']);

    $job = Mockery::mock(Job::class);
    $job->shouldReceive('resolveName')->andReturn(AppointmentBookedMail::class);

    $event = new JobFailed(
        'database',
        $job,
        new RuntimeException('SMTP connection refused'),
    );

    app(Dispatcher::class)->dispatch($event);

    expect(AuditLog::where('action', 'mail.delivery_failed')->exists())->toBeTrue();

    Notification::assertSentTo($admin, MailDeliveryFailedNotification::class);

    DatabaseNotification::create([
        'id' => (string) Str::uuid(),
        'type' => MailDeliveryFailedNotification::class,
        'notifiable_type' => $admin->getMorphClass(),
        'notifiable_id' => $admin->id,
        'data' => [
            'category' => 'mail_failure',
            'title' => 'Fallo al enviar correo automático',
            'message' => 'SMTP connection refused',
        ],
    ]);

    $this->actingAs($admin)
        ->get('/admin')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('admin/dashboard')
            ->has('stats.mailFailureAlerts', 1));
});
