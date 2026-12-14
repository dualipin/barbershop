<?php

namespace Database\Seeders;

use App\Enums\BusinessDayType;
use App\Enums\SettingType;
use App\Enums\UserRole;
use App\Models\BusinessSchedule;
use App\Models\User;
use App\Services\SettingsService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $admin = User::query()->where('username', 'ADMIN')->first();

        if (! $admin) {
            User::create([
                'name' => 'Administrador',
                'username' => 'ADMIN',
                'role' => UserRole::Admin,
                'email' => null,
                'phone' => null,
                'password' => Hash::make('admin'),
                'must_change_password' => true,
                'is_active' => true,
                'profile_completed_at' => now(),
                'email_verified_at' => now(),
            ]);
        }

        $settings = app(SettingsService::class);

        $defaults = [
            // Business Identity
            ['business.name', 'Barbería Jadhi', SettingType::String, 'business'],
            ['business.slogan', 'Precisión, filo y oficio en cada corte.', SettingType::String, 'business'],
            ['business.welcome_text', 'Bienvenido a Barbería Jadhi. Reserva tu lugar en segundos o visítanos directamente en el local.', SettingType::String, 'business'],
            ['business.address', 'Cd. Pemex, Calle del Cendi', SettingType::String, 'business'],
            ['business.phone', '9361033091', SettingType::String, 'business'],
            ['business.hours_summary', '9:00 a.m. – 6:00 p.m.', SettingType::String, 'business'],
            ['business.map_lat', '', SettingType::String, 'business'],
            ['business.map_lng', '', SettingType::String, 'business'],
            ['business.logo_path', '', SettingType::String, 'business'],

            // Booking Rules
            ['booking.min_advance_hours', 2, SettingType::Integer, 'booking'],
            ['booking.open_days_ahead', 30, SettingType::Integer, 'booking'],
            ['booking.cancel_min_hours', 2, SettingType::Integer, 'booking'],
            ['booking.tolerance_minutes', 15, SettingType::Integer, 'booking'],
            ['booking.no_show_suspension_limit', 3, SettingType::Integer, 'booking'],
            ['booking.no_show_window_days', 60, SettingType::Integer, 'booking'],

            // Store Rules
            ['store.shipping_mode', 'pickup_only', SettingType::String, 'store'],
            ['store.flat_shipping_rate', 0, SettingType::Decimal, 'store'],
            ['store.unpaid_order_expiry_hours', 48, SettingType::Integer, 'store'],
            ['store.bank_clabe', '', SettingType::String, 'store'],
            ['store.bank_qr_path', '', SettingType::String, 'store'],

            // Mail / Notifications
            ['mail.gmail_address', '', SettingType::String, 'mail'],
            ['mail.from_name', 'Barbería Jadhi', SettingType::String, 'mail'],

            // Commercial
            ['commercial.monthly_revenue_goal', 0, SettingType::Decimal, 'commercial'],

            // Discounts & Quick Charge
            ['discounts.quick_options', [
                ['label' => '10%', 'type' => 'percentage', 'value' => 10],
                ['label' => '20%', 'type' => 'percentage', 'value' => 20],
                ['label' => '$20', 'type' => 'fixed', 'value' => 20],
                ['label' => '$50', 'type' => 'fixed', 'value' => 50],
            ], SettingType::Json, 'discounts'],
            ['discounts.barber_max_percent', 20, SettingType::Decimal, 'discounts'],
            ['discounts.daily_alert_threshold', 3, SettingType::Integer, 'discounts'],

            // Onboarding state
            ['onboarding.completed', false, SettingType::Boolean, 'onboarding'],
            ['onboarding.completed_steps', [], SettingType::Json, 'onboarding'],
            ['onboarding.skipped_steps', [], SettingType::Json, 'onboarding'],
        ];

        foreach ($defaults as [$key, $value, $type, $group]) {
            if ($settings->get($key) === null) {
                $settings->set($key, $value, $type, $group);
            }
        }

        // Default weekly schedule: Mon (1) – Sat (6) Appointments 09:00–18:00, Sun (0) Closed
        for ($day = 0; $day <= 6; $day++) {
            BusinessSchedule::firstOrCreate(
                ['day_of_week' => $day],
                [
                    'day_type' => $day === 0 ? BusinessDayType::Closed : BusinessDayType::Appointments,
                    'open_time' => $day === 0 ? null : '09:00:00',
                    'close_time' => $day === 0 ? null : '18:00:00',
                ],
            );
        }
    }
}
