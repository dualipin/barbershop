<?php

use App\Enums\BusinessDayType;
use App\Enums\UserRole;
use App\Models\BusinessSchedule;
use App\Models\User;
use App\Services\SettingsService;
use Illuminate\Support\Facades\Hash;

it('seeds factory ADMIN account, default business settings, and 7 business schedules idempotently', function () {
    $this->seed();
    $this->seed();

    $admin = User::query()->where('username', 'ADMIN')->first();

    expect($admin)->not->toBeNull()
        ->and($admin->role)->toBe(UserRole::Admin)
        ->and($admin->must_change_password)->toBeTrue()
        ->and($admin->is_active)->toBeTrue()
        ->and(Hash::check('admin', $admin->password))->toBeTrue()
        ->and(User::query()->where('username', 'ADMIN')->count())->toBe(1);

    $settings = app(SettingsService::class);
    expect($settings->get('business.name'))->toBe('Barbería Jadhi')
        ->and($settings->get('business.address'))->toBe('Cd. Pemex, Calle del Cendi')
        ->and($settings->get('business.phone'))->toBe('9361033091')
        ->and($settings->get('booking.min_advance_hours'))->toBe(2)
        ->and($settings->get('booking.open_days_ahead'))->toBe(30)
        ->and($settings->get('booking.tolerance_minutes'))->toBe(15)
        ->and($settings->get('booking.no_show_suspension_limit'))->toBe(3)
        ->and($settings->get('booking.no_show_window_days'))->toBe(60);

    expect(BusinessSchedule::count())->toBe(7)
        ->and(BusinessSchedule::where('day_of_week', 0)->first()->day_type)->toBe(BusinessDayType::Closed)
        ->and(BusinessSchedule::where('day_of_week', 1)->first()->day_type)->toBe(BusinessDayType::Appointments);
});
