<?php

use App\Enums\BusinessDayType;
use App\Enums\ProductType;
use App\Mail\TestSmtpMail;
use App\Models\Barber;
use App\Models\BusinessSchedule;
use App\Models\Product;
use App\Models\Service;
use App\Models\User;
use App\Services\SettingsService;
use Illuminate\Support\Facades\Mail;

it('allows admin to complete and skip onboarding steps and send test SMTP mail', function () {
    Mail::fake();
    $this->seed();

    $admin = User::where('username', 'ADMIN')->first();
    $admin->update(['must_change_password' => false, 'password' => 'JadhiAdmin2026!']);

    $this->actingAs($admin);

    // Step 1: Identity
    $this->post('/admin/asistente/paso/1', [
        'name' => 'Barbería Jadhi',
        'slogan' => 'Filo y estilo',
        'welcome_text' => 'Bienvenidos',
        'address' => 'Cd. Pemex, Calle del Cendi',
        'phone' => '9361033091',
        'hours_summary' => '9:00 a.m. – 6:00 p.m.',
    ])->assertRedirect(route('admin.onboarding.show', ['paso' => 2]));

    // Step 2: Schedule
    $schedules = BusinessSchedule::orderBy('day_of_week')->get()->map(fn ($s) => [
        'day_of_week' => $s->day_of_week,
        'day_type' => $s->day_of_week === 0 ? BusinessDayType::Closed->value : BusinessDayType::Appointments->value,
        'open_time' => '09:00',
        'close_time' => '18:00',
    ])->all();

    $this->post('/admin/asistente/paso/2', [
        'schedules' => $schedules,
        'min_advance_hours' => 2,
        'open_days_ahead' => 30,
        'cancel_min_hours' => 2,
        'tolerance_minutes' => 15,
        'no_show_suspension_limit' => 3,
        'no_show_window_days' => 60,
    ])->assertRedirect(route('admin.onboarding.show', ['paso' => 3]));

    // Step 3: Service
    $this->post('/admin/asistente/paso/3/servicios', [
        'name' => 'Corte clásico',
        'duration_minutes' => 30,
        'appointment_price' => 150,
        'walk_in_price' => 180,
        'suggested_return_days' => 21,
    ])->assertRedirect(route('admin.onboarding.show', ['paso' => 3]));

    $service = Service::where('name', 'Corte clásico')->first();
    expect($service)->not->toBeNull();

    // Step 4: Barber
    $this->post('/admin/asistente/paso/4/barberos', [
        'name' => 'Carlos Méndez',
        'username' => 'carlos',
        'password' => 'Barbero2026!',
        'commission_rate' => 50,
        'can_operate_cash_register' => true,
        'service_ids' => [$service->id],
    ])->assertRedirect(route('admin.onboarding.show', ['paso' => 4]));

    expect(Barber::count())->toBe(1);

    // Step 5: Product
    $this->post('/admin/asistente/paso/5/productos', [
        'name' => 'Cera mate',
        'type' => ProductType::Retail->value,
        'price' => 180,
        'stock' => 12,
        'min_stock' => 3,
        'unit' => 'pz',
    ])->assertRedirect(route('admin.onboarding.show', ['paso' => 5]));

    expect(Product::count())->toBe(1);

    // Skip step 6
    $this->post('/admin/asistente/omitir', ['step' => 6])
        ->assertRedirect(route('admin.onboarding.show', ['paso' => 7]));

    $settings = app(SettingsService::class);
    expect($settings->get('onboarding.skipped_steps'))->toContain(6);

    // Step 7: Save Gmail & send test SMTP email
    $this->post('/admin/asistente/paso/7', [
        'gmail_address' => 'jadhi.barber@gmail.com',
        'gmail_app_password' => 'abcd efgh ijkl mnop',
        'from_name' => 'Barbería Jadhi',
    ])->assertRedirect(route('admin.onboarding.show', ['paso' => 8]));

    $this->post('/admin/asistente/test-mail', [
        'test_email' => 'owner@example.com',
    ])->assertRedirect();

    Mail::assertSent(TestSmtpMail::class, function (TestSmtpMail $mail) {
        return $mail->hasTo('owner@example.com');
    });

    // Finish onboarding
    $this->post('/admin/asistente/finalizar')->assertRedirect(route('admin.dashboard'));
    expect($settings->get('onboarding.completed'))->toBeTrue();
});
