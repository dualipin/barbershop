<?php

use App\Enums\AppointmentStatus;
use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\Client;
use App\Models\PortfolioPhoto;
use App\Models\Review;
use App\Models\Service;
use App\Models\User;
use App\Notifications\NewReviewReceivedNotification;
use App\Notifications\ReturnReminderNotification;
use App\Notifications\ReviewRequestNotification;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->seed();
    Notification::fake();
    Storage::fake('public');
});

it('uploads barber portfolio photo, moderates it, enforces one review per service, and sends return reminders', function () {
    $admin = User::query()->where('username', 'ADMIN')->firstOrFail();
    $admin->forceFill(['must_change_password' => false])->save();

    $barberUser = User::factory()->barber()->create(['name' => 'Mateo', 'username' => 'mateo_g']);
    $barber = Barber::create([
        'user_id' => $barberUser->id,
        'commission_rate' => '50.00',
        'status' => BarberStatus::Active,
        'availability_status' => BarberAvailability::Available,
    ]);

    $service = Service::create([
        'name' => 'Fade',
        'duration_minutes' => 30,
        'appointment_price' => '180.00',
        'walk_in_price' => '200.00',
        'suggested_return_days' => 21,
        'is_active' => true,
    ]);
    $barber->services()->attach($service->id);

    // Barber uploads portfolio photo linked to his service
    $photoFile = UploadedFile::fake()->image('fade.jpg');
    $this->actingAs($barberUser)->post('/barbero/trabajos', [
        'service_id' => $service->id,
        'title' => 'Mid fade',
        'photo' => $photoFile,
    ])->assertRedirect();

    $photo = PortfolioPhoto::query()->latest('id')->firstOrFail();
    expect($photo->is_visible)->toBeTrue();

    // Admin hides photo
    $this->actingAs($admin)->patch("/admin/galeria/{$photo->id}/visibilidad")->assertRedirect();
    expect($photo->fresh()->is_visible)->toBeFalse();

    // Client completes an appointment -> review request sent
    $clientUser = User::factory()->client()->create(['name' => 'Sofía', 'email' => 'sofia@example.com']);
    $client = Client::create([
        'user_id' => $clientUser->id,
        'name' => 'Sofía',
        'phone' => '9365554433',
        'email' => 'sofia@example.com',
        'is_provisional' => false,
    ]);

    $appt = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'service_id' => $service->id,
        'starts_at' => CarbonImmutable::now()->subDays(22),
        'ends_at' => CarbonImmutable::now()->subDays(22)->addMinutes(30),
        'status' => AppointmentStatus::InProgress,
        'quoted_price' => '180.00',
    ]);

    $this->actingAs($barberUser)->post("/barbero/citas/{$appt->id}/completar")->assertRedirect();
    Notification::assertSentTo($clientUser, ReviewRequestNotification::class);

    // Client submits one-tap review
    $this->actingAs($clientUser)->post('/cliente/resenas', [
        'appointment_id' => $appt->id,
        'rating' => 5,
        'comment' => 'Excelente corte!',
    ])->assertRedirect('/cliente/citas');

    expect(Review::query()->where('appointment_id', $appt->id)->count())->toBe(1);
    Notification::assertSentTo($admin, NewReviewReceivedNotification::class);

    // Duplicate review for the same appointment is blocked
    $this->actingAs($clientUser)->post('/cliente/resenas', [
        'appointment_id' => $appt->id,
        'rating' => 4,
    ])->assertRedirect()
        ->assertSessionHas('error');

    expect(Review::query()->where('appointment_id', $appt->id)->count())->toBe(1);

    // Admin replies publicly to review
    $review = Review::query()->where('appointment_id', $appt->id)->firstOrFail();
    $this->actingAs($admin)->post("/admin/resenas/{$review->id}/responder", [
        'admin_reply' => '¡Gracias por tu preferencia!',
    ])->assertRedirect();

    expect($review->fresh()->admin_reply)->toBe('¡Gracias por tu preferencia!')
        ->and(AuditLog::query()->where('action', 'review.replied')->exists())->toBeTrue();

    // Simulate that the appointment was completed 22 days ago
    $appt->forceFill(['completed_at' => CarbonImmutable::now()->subDays(22)])->save();

    // Return reminder command sends reminder since 22 days >= 21 suggested_return_days
    $this->artisan('clients:send-return-reminders')->assertExitCode(0);
    Notification::assertSentTo($clientUser, ReturnReminderNotification::class);
});
