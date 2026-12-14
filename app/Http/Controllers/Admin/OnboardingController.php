<?php

namespace App\Http\Controllers\Admin;

use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Enums\BusinessDayType;
use App\Enums\ProductType;
use App\Enums\PromotionType;
use App\Enums\SettingType;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Mail\TestSmtpMail;
use App\Models\Barber;
use App\Models\BarberSchedule;
use App\Models\BusinessSchedule;
use App\Models\PortfolioPhoto;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\Service;
use App\Models\ShippingZone;
use App\Models\User;
use App\Services\AuditLogService;
use App\Services\SettingsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class OnboardingController extends Controller
{
    public function __construct(
        private readonly SettingsService $settings,
        private readonly AuditLogService $auditLog,
    ) {}

    public function show(Request $request): Response
    {
        $completedSteps = $this->settings->get('onboarding.completed_steps', []);
        $skippedSteps = $this->settings->get('onboarding.skipped_steps', []);

        return Inertia::render('admin/onboarding', [
            'initialStep' => max(1, min(8, (int) $request->query('paso', 1))),
            'completedSteps' => is_array($completedSteps) ? $completedSteps : [],
            'skippedSteps' => is_array($skippedSteps) ? $skippedSteps : [],
            'onboardingCompleted' => (bool) $this->settings->get('onboarding.completed', false),
            'identity' => [
                'name' => (string) $this->settings->get('business.name', 'Barbería Jadhi'),
                'slogan' => (string) $this->settings->get('business.slogan', ''),
                'welcome_text' => (string) $this->settings->get('business.welcome_text', ''),
                'address' => (string) $this->settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
                'phone' => (string) $this->settings->get('business.phone', '9361033091'),
                'hours_summary' => (string) $this->settings->get('business.hours_summary', '9:00 a.m. – 6:00 p.m.'),
                'map_lat' => (string) $this->settings->get('business.map_lat', ''),
                'map_lng' => (string) $this->settings->get('business.map_lng', ''),
                'logo_path' => (string) $this->settings->get('business.logo_path', ''),
            ],
            'schedules' => BusinessSchedule::query()
                ->orderBy('day_of_week')
                ->get()
                ->map(fn (BusinessSchedule $row) => [
                    'day_of_week' => $row->day_of_week,
                    'day_type' => $row->day_type->value,
                    'open_time' => $row->open_time ? substr($row->open_time, 0, 5) : '09:00',
                    'close_time' => $row->close_time ? substr($row->close_time, 0, 5) : '18:00',
                ])
                ->values(),
            'bookingRules' => [
                'min_advance_hours' => (int) $this->settings->get('booking.min_advance_hours', 2),
                'open_days_ahead' => (int) $this->settings->get('booking.open_days_ahead', 30),
                'cancel_min_hours' => (int) $this->settings->get('booking.cancel_min_hours', 2),
                'tolerance_minutes' => (int) $this->settings->get('booking.tolerance_minutes', 15),
                'no_show_suspension_limit' => (int) $this->settings->get('booking.no_show_suspension_limit', 3),
                'no_show_window_days' => (int) $this->settings->get('booking.no_show_window_days', 60),
            ],
            'services' => Service::query()
                ->orderBy('display_order')
                ->orderBy('id')
                ->get(['id', 'name', 'description', 'category', 'photo_path', 'duration_minutes', 'appointment_price', 'walk_in_price', 'suggested_return_days', 'is_active']),
            'barbers' => Barber::query()
                ->with(['user:id,name,username,email,phone,avatar_path', 'services:id,name', 'schedules'])
                ->orderBy('display_order')
                ->orderBy('id')
                ->get()
                ->map(fn (Barber $b) => [
                    'id' => $b->id,
                    'name' => $b->user?->name,
                    'username' => $b->user?->username,
                    'email' => $b->user?->email,
                    'phone' => $b->user?->phone,
                    'avatar_path' => $b->user?->avatar_path,
                    'specialty' => $b->specialty,
                    'bio' => $b->bio,
                    'commission_rate' => $b->commission_rate,
                    'can_operate_cash_register' => $b->can_operate_cash_register,
                    'status' => $b->status->value,
                    'service_ids' => $b->services->pluck('id')->values(),
                ]),
            'products' => Product::query()
                ->orderBy('type')
                ->orderBy('id')
                ->get(['id', 'name', 'type', 'description', 'photo_path', 'category', 'price', 'stock', 'min_stock', 'unit', 'supplier_name']),
            'storeRules' => [
                'shipping_mode' => (string) $this->settings->get('store.shipping_mode', 'pickup_only'),
                'flat_shipping_rate' => (float) $this->settings->get('store.flat_shipping_rate', 0),
                'unpaid_order_expiry_hours' => (int) $this->settings->get('store.unpaid_order_expiry_hours', 48),
                'bank_clabe' => (string) $this->settings->get('store.bank_clabe', ''),
                'bank_qr_path' => (string) $this->settings->get('store.bank_qr_path', ''),
                'zones' => ShippingZone::query()->orderBy('id')->get(['id', 'name', 'cost', 'is_active']),
            ],
            'mailSettings' => [
                'gmail_address' => (string) $this->settings->get('mail.gmail_address', ''),
                'has_app_password' => filled($this->settings->get('mail.gmail_app_password', '')),
                'from_name' => (string) $this->settings->get('mail.from_name', 'Barbería Jadhi'),
            ],
            'commercial' => [
                'monthly_revenue_goal' => (float) $this->settings->get('commercial.monthly_revenue_goal', 0),
                'promotions' => Promotion::query()->latest('id')->get(['id', 'name', 'type', 'value', 'coupon_code', 'starts_at', 'ends_at']),
                'portfolio_photos' => PortfolioPhoto::query()
                    ->with(['barber.user:id,name', 'service:id,name'])
                    ->latest('id')
                    ->get()
                    ->map(fn (PortfolioPhoto $p) => [
                        'id' => $p->id,
                        'title' => $p->title,
                        'photo_path' => $p->photo_path,
                        'barber_name' => $p->barber?->user?->name,
                        'service_name' => $p->service?->name,
                    ]),
            ],
        ]);
    }

    public function saveIdentity(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'slogan' => ['nullable', 'string', 'max:200'],
            'welcome_text' => ['nullable', 'string', 'max:500'],
            'address' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:25'],
            'hours_summary' => ['required', 'string', 'max:100'],
            'map_lat' => ['nullable', 'string', 'max:30'],
            'map_lng' => ['nullable', 'string', 'max:30'],
            'logo' => ['nullable', 'image', 'max:2048'],
        ]);

        $this->settings->set('business.name', $validated['name'], SettingType::String, 'business');
        $this->settings->set('business.slogan', $validated['slogan'] ?? '', SettingType::String, 'business');
        $this->settings->set('business.welcome_text', $validated['welcome_text'] ?? '', SettingType::String, 'business');
        $this->settings->set('business.address', $validated['address'], SettingType::String, 'business');
        $this->settings->set('business.phone', $validated['phone'], SettingType::String, 'business');
        $this->settings->set('business.hours_summary', $validated['hours_summary'], SettingType::String, 'business');
        $this->settings->set('business.map_lat', $validated['map_lat'] ?? '', SettingType::String, 'business');
        $this->settings->set('business.map_lng', $validated['map_lng'] ?? '', SettingType::String, 'business');

        if ($request->hasFile('logo')) {
            $path = $request->file('logo')->store('branding', 'public');
            $this->settings->set('business.logo_path', '/storage/'.$path, SettingType::String, 'business');
        }

        $this->markStepCompleted(1);
        $this->auditLog->record('onboarding.step_1_saved', 'Se guardó la identidad del negocio en el asistente.');

        return redirect()->route('admin.onboarding.show', ['paso' => 2])
            ->with('success', 'Identidad del negocio guardada.');
    }

    public function saveSchedule(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'schedules' => ['required', 'array', 'size:7'],
            'schedules.*.day_of_week' => ['required', 'integer', 'between:0,6'],
            'schedules.*.day_type' => ['required', Rule::enum(BusinessDayType::class)],
            'schedules.*.open_time' => ['nullable', 'string', 'max:8'],
            'schedules.*.close_time' => ['nullable', 'string', 'max:8'],
            'min_advance_hours' => ['required', 'integer', 'min:0', 'max:72'],
            'open_days_ahead' => ['required', 'integer', 'min:1', 'max:180'],
            'cancel_min_hours' => ['required', 'integer', 'min:0', 'max:72'],
            'tolerance_minutes' => ['required', 'integer', 'min:0', 'max:60'],
            'no_show_suspension_limit' => ['required', 'integer', 'min:1', 'max:10'],
            'no_show_window_days' => ['required', 'integer', 'min:7', 'max:365'],
        ]);

        DB::transaction(function () use ($validated): void {
            foreach ($validated['schedules'] as $row) {
                $isClosed = $row['day_type'] === BusinessDayType::Closed->value;
                BusinessSchedule::updateOrCreate(
                    ['day_of_week' => $row['day_of_week']],
                    [
                        'day_type' => $row['day_type'],
                        'open_time' => $isClosed ? null : ($row['open_time'] ?: '09:00'),
                        'close_time' => $isClosed ? null : ($row['close_time'] ?: '18:00'),
                    ],
                );
            }
        });

        $this->settings->set('booking.min_advance_hours', $validated['min_advance_hours'], SettingType::Integer, 'booking');
        $this->settings->set('booking.open_days_ahead', $validated['open_days_ahead'], SettingType::Integer, 'booking');
        $this->settings->set('booking.cancel_min_hours', $validated['cancel_min_hours'], SettingType::Integer, 'booking');
        $this->settings->set('booking.tolerance_minutes', $validated['tolerance_minutes'], SettingType::Integer, 'booking');
        $this->settings->set('booking.no_show_suspension_limit', $validated['no_show_suspension_limit'], SettingType::Integer, 'booking');
        $this->settings->set('booking.no_show_window_days', $validated['no_show_window_days'], SettingType::Integer, 'booking');

        $this->markStepCompleted(2);
        $this->auditLog->record('onboarding.step_2_saved', 'Se guardó el calendario operativo y reglas de reserva.');

        return redirect()->route('admin.onboarding.show', ['paso' => 3])
            ->with('success', 'Calendario operativo guardado.');
    }

    public function storeService(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'category' => ['nullable', 'string', 'max:60'],
            'duration_minutes' => ['required', 'integer', 'min:5', 'max:360'],
            'appointment_price' => ['required', 'numeric', 'min:0'],
            'walk_in_price' => ['required', 'numeric', 'min:0'],
            'suggested_return_days' => ['nullable', 'integer', 'min:1', 'max:365'],
            'photo' => ['nullable', 'image', 'max:2048'],
        ]);

        $photoPath = $request->hasFile('photo')
            ? '/storage/'.$request->file('photo')->store('services', 'public')
            : null;

        $service = Service::create([
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'category' => $validated['category'] ?? null,
            'photo_path' => $photoPath,
            'duration_minutes' => $validated['duration_minutes'],
            'appointment_price' => $validated['appointment_price'],
            'walk_in_price' => $validated['walk_in_price'],
            'suggested_return_days' => $validated['suggested_return_days'] ?? null,
            'is_active' => true,
        ]);

        $this->markStepCompleted(3);
        $this->auditLog->record('onboarding.service_created', "Servicio agregado: {$service->name}", $service);

        return redirect()->route('admin.onboarding.show', ['paso' => 3])
            ->with('success', "Servicio \"{$service->name}\" agregado.");
    }

    public function destroyService(Service $service): RedirectResponse
    {
        $name = $service->name;
        $service->delete();
        $this->auditLog->record('onboarding.service_deleted', "Servicio eliminado en asistente: {$name}", $service);

        return redirect()->route('admin.onboarding.show', ['paso' => 3])
            ->with('success', "Servicio \"{$name}\" eliminado.");
    }

    public function completeStep3(): RedirectResponse
    {
        $this->markStepCompleted(3);

        return redirect()->route('admin.onboarding.show', ['paso' => 4]);
    }

    public function storeBarber(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'username' => ['required', 'string', 'max:60', 'unique:users,username'],
            'email' => ['nullable', 'email', 'max:191', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:20', 'unique:users,phone'],
            'password' => ['required', 'string', Password::min(8)],
            'specialty' => ['nullable', 'string', 'max:120'],
            'bio' => ['nullable', 'string', 'max:500'],
            'commission_rate' => ['required', 'numeric', 'min:0', 'max:100'],
            'can_operate_cash_register' => ['boolean'],
            'service_ids' => ['array'],
            'service_ids.*' => ['integer', 'exists:services,id'],
            'avatar' => ['nullable', 'image', 'max:2048'],
        ], [
            'password.min' => 'La contraseña del barbero debe tener al menos 8 caracteres.',
            'username.unique' => 'Ese nombre de usuario ya está en uso.',
        ]);

        $avatarPath = $request->hasFile('avatar')
            ? '/storage/'.$request->file('avatar')->store('barbers', 'public')
            : null;

        $normalizedPhone = filled($validated['phone'] ?? null)
            ? preg_replace('/\D+/', '', (string) $validated['phone'])
            : null;

        $barber = DB::transaction(function () use ($validated, $avatarPath, $normalizedPhone): Barber {
            $user = User::create([
                'name' => $validated['name'],
                'username' => $validated['username'],
                'email' => filled($validated['email'] ?? null) ? mb_strtolower((string) $validated['email']) : null,
                'phone' => $normalizedPhone ?: null,
                'role' => UserRole::Barber,
                'avatar_path' => $avatarPath,
                'password' => $validated['password'],
                'must_change_password' => false,
                'is_active' => true,
                'profile_completed_at' => now(),
                'email_verified_at' => now(),
            ]);

            $barber = Barber::create([
                'user_id' => $user->id,
                'specialty' => $validated['specialty'] ?? null,
                'bio' => $validated['bio'] ?? null,
                'commission_rate' => $validated['commission_rate'],
                'can_operate_cash_register' => (bool) ($validated['can_operate_cash_register'] ?? false),
                'hire_date' => now()->toDateString(),
                'status' => BarberStatus::Active,
                'availability_status' => BarberAvailability::Offline,
            ]);

            if (! empty($validated['service_ids'])) {
                $barber->services()->sync($validated['service_ids']);
            }

            $businessSchedules = BusinessSchedule::query()->get()->keyBy('day_of_week');
            for ($day = 0; $day <= 6; $day++) {
                $biz = $businessSchedules->get($day);
                $isWorking = $biz && $biz->day_type !== BusinessDayType::Closed;
                BarberSchedule::create([
                    'barber_id' => $barber->id,
                    'day_of_week' => $day,
                    'is_working' => $isWorking,
                    'start_time' => $isWorking ? ($biz->open_time ?? '09:00:00') : null,
                    'end_time' => $isWorking ? ($biz->close_time ?? '18:00:00') : null,
                ]);
            }

            return $barber;
        });

        $this->markStepCompleted(4);
        $this->auditLog->record('onboarding.barber_created', "Barbero registrado: {$validated['name']}", $barber);

        return redirect()->route('admin.onboarding.show', ['paso' => 4])
            ->with('success', "Barbero \"{$validated['name']}\" registrado.");
    }

    public function destroyBarber(Barber $barber): RedirectResponse
    {
        $name = $barber->user->name ?? "Barbero #{$barber->id}";
        $user = $barber->user;
        $barber->delete();
        $user?->delete();

        $this->auditLog->record('onboarding.barber_deleted', "Barbero eliminado en asistente: {$name}", $barber);

        return redirect()->route('admin.onboarding.show', ['paso' => 4])
            ->with('success', "Barbero \"{$name}\" eliminado.");
    }

    public function completeStep4(): RedirectResponse
    {
        $this->markStepCompleted(4);

        return redirect()->route('admin.onboarding.show', ['paso' => 5]);
    }

    public function storeProduct(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'type' => ['required', Rule::enum(ProductType::class)],
            'description' => ['nullable', 'string', 'max:500'],
            'category' => ['nullable', 'string', 'max:60'],
            'price' => ['nullable', 'numeric', 'min:0'],
            'stock' => ['required', 'integer', 'min:0'],
            'min_stock' => ['required', 'integer', 'min:0'],
            'unit' => ['required', 'string', 'max:30'],
            'supplier_name' => ['nullable', 'string', 'max:120'],
            'photo' => ['nullable', 'image', 'max:2048'],
        ]);

        $photoPath = $request->hasFile('photo')
            ? '/storage/'.$request->file('photo')->store('products', 'public')
            : null;

        $product = Product::create([
            'name' => $validated['name'],
            'type' => $validated['type'],
            'description' => $validated['description'] ?? null,
            'category' => $validated['category'] ?? null,
            'photo_path' => $photoPath,
            'price' => $validated['type'] === ProductType::Retail->value ? ($validated['price'] ?? 0) : null,
            'stock' => $validated['stock'],
            'min_stock' => $validated['min_stock'],
            'unit' => $validated['unit'],
            'supplier_name' => $validated['supplier_name'] ?? null,
            'is_active' => true,
        ]);

        $this->markStepCompleted(5);
        $this->auditLog->record('onboarding.product_created', "Artículo agregado: {$product->name}", $product);

        return redirect()->route('admin.onboarding.show', ['paso' => 5])
            ->with('success', "Artículo \"{$product->name}\" agregado.");
    }

    public function destroyProduct(Product $product): RedirectResponse
    {
        $name = $product->name;
        $product->delete();
        $this->auditLog->record('onboarding.product_deleted', "Artículo eliminado en asistente: {$name}", $product);

        return redirect()->route('admin.onboarding.show', ['paso' => 5])
            ->with('success', "Artículo \"{$name}\" eliminado.");
    }

    public function completeStep5(): RedirectResponse
    {
        $this->markStepCompleted(5);

        return redirect()->route('admin.onboarding.show', ['paso' => 6]);
    }

    public function saveStoreRules(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'shipping_mode' => ['required', Rule::in(['pickup_only', 'flat_rate', 'zones'])],
            'flat_shipping_rate' => ['nullable', 'numeric', 'min:0'],
            'unpaid_order_expiry_hours' => ['required', 'integer', 'min:1', 'max:720'],
            'bank_clabe' => ['nullable', 'string', 'max:40'],
            'bank_qr' => ['nullable', 'image', 'max:2048'],
            'zones' => ['nullable', 'array'],
            'zones.*.name' => ['required_with:zones', 'string', 'max:120'],
            'zones.*.cost' => ['required_with:zones', 'numeric', 'min:0'],
        ]);

        $this->settings->set('store.shipping_mode', $validated['shipping_mode'], SettingType::String, 'store');
        $this->settings->set('store.flat_shipping_rate', $validated['flat_shipping_rate'] ?? 0, SettingType::Decimal, 'store');
        $this->settings->set('store.unpaid_order_expiry_hours', $validated['unpaid_order_expiry_hours'], SettingType::Integer, 'store');
        $this->settings->set('store.bank_clabe', $validated['bank_clabe'] ?? '', SettingType::String, 'store');

        if ($request->hasFile('bank_qr')) {
            $path = $request->file('bank_qr')->store('store', 'public');
            $this->settings->set('store.bank_qr_path', '/storage/'.$path, SettingType::String, 'store');
        }

        if ($validated['shipping_mode'] === 'zones') {
            ShippingZone::query()->delete();
            foreach ($validated['zones'] ?? [] as $zone) {
                ShippingZone::create([
                    'name' => $zone['name'],
                    'cost' => $zone['cost'],
                    'is_active' => true,
                ]);
            }
        }

        $this->markStepCompleted(6);
        $this->auditLog->record('onboarding.step_6_saved', 'Se guardaron las reglas de tienda, envío y transferencia.');

        return redirect()->route('admin.onboarding.show', ['paso' => 7])
            ->with('success', 'Reglas de tienda guardadas.');
    }

    public function saveMail(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'gmail_address' => ['required', 'email', 'max:191'],
            'gmail_app_password' => ['nullable', 'string', 'max:100'],
            'from_name' => ['required', 'string', 'max:120'],
        ]);

        $this->settings->set('mail.gmail_address', mb_strtolower(trim($validated['gmail_address'])), SettingType::String, 'mail');
        $this->settings->set('mail.from_name', trim($validated['from_name']), SettingType::String, 'mail');

        if (filled($validated['gmail_app_password'] ?? null)) {
            $this->settings->set(
                'mail.gmail_app_password',
                trim((string) $validated['gmail_app_password']),
                SettingType::String,
                'mail',
                encrypt: true,
            );
        }

        $this->markStepCompleted(7);
        $this->auditLog->record('onboarding.step_7_saved', 'Se actualizó la configuración de correo Gmail SMTP.');

        return redirect()->route('admin.onboarding.show', ['paso' => 8])
            ->with('success', 'Configuración de correo guardada.');
    }

    public function sendTestMail(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'test_email' => ['required', 'email', 'max:191'],
        ], [
            'test_email.required' => 'Ingresa un correo de destino para la prueba.',
            'test_email.email' => 'Ingresa un correo electrónico válido.',
        ]);

        $this->settings->applyMailConfig();
        $businessName = (string) $this->settings->get('business.name', 'Barbería Jadhi');

        try {
            Mail::to($validated['test_email'])->send(new TestSmtpMail($businessName));

            $this->auditLog->record(
                'mail.test_sent',
                "Correo de prueba SMTP enviado a {$validated['test_email']}.",
            );

            return back()->with('success', "Correo de prueba enviado a {$validated['test_email']}.");
        } catch (Throwable $e) {
            $this->auditLog->record(
                'mail.test_failed',
                "Falló el envío de correo de prueba SMTP: {$e->getMessage()}",
            );

            return back()->with('error', 'No se pudo enviar el correo de prueba: '.$e->getMessage());
        }
    }

    public function saveCommercial(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'monthly_revenue_goal' => ['nullable', 'numeric', 'min:0'],
            'promotion_name' => ['nullable', 'string', 'max:120'],
            'promotion_type' => ['nullable', Rule::enum(PromotionType::class)],
            'promotion_value' => ['nullable', 'numeric', 'min:0'],
            'promotion_coupon_code' => ['nullable', 'string', 'max:40', 'unique:promotions,coupon_code'],
            'promotion_starts_at' => ['nullable', 'date'],
            'promotion_ends_at' => ['nullable', 'date', 'after_or_equal:promotion_starts_at'],
            'portfolio_barber_id' => ['nullable', 'integer', 'exists:barbers,id'],
            'portfolio_service_id' => ['nullable', 'integer', 'exists:services,id'],
            'portfolio_title' => ['nullable', 'string', 'max:120'],
            'portfolio_photo' => ['nullable', 'image', 'max:4096'],
        ]);

        if (isset($validated['monthly_revenue_goal'])) {
            $this->settings->set('commercial.monthly_revenue_goal', $validated['monthly_revenue_goal'], SettingType::Decimal, 'commercial');
        }

        if (filled($validated['promotion_name'] ?? null) && filled($validated['promotion_type'] ?? null)) {
            Promotion::create([
                'name' => $validated['promotion_name'],
                'type' => $validated['promotion_type'],
                'value' => $validated['promotion_value'] ?? 0,
                'coupon_code' => filled($validated['promotion_coupon_code'] ?? null) ? strtoupper((string) $validated['promotion_coupon_code']) : null,
                'starts_at' => $validated['promotion_starts_at'] ?? now()->toDateString(),
                'ends_at' => $validated['promotion_ends_at'] ?? now()->addMonth()->toDateString(),
                'applies_to_all' => true,
                'is_active' => true,
            ]);
        }

        if ($request->hasFile('portfolio_photo') && filled($validated['portfolio_barber_id'] ?? null) && filled($validated['portfolio_service_id'] ?? null)) {
            $path = $request->file('portfolio_photo')->store('portfolio', 'public');
            PortfolioPhoto::create([
                'barber_id' => $validated['portfolio_barber_id'],
                'service_id' => $validated['portfolio_service_id'],
                'uploaded_by_user_id' => $request->user()->id,
                'photo_path' => '/storage/'.$path,
                'title' => $validated['portfolio_title'] ?? null,
                'is_visible' => true,
            ]);
        }

        $this->markStepCompleted(8);
        $this->settings->set('onboarding.completed', true, SettingType::Boolean, 'onboarding');
        $this->auditLog->record('onboarding.completed', 'Asistente de configuración inicial finalizado.');

        return redirect()->route('admin.dashboard')
            ->with('success', '¡Configuración inicial completada! Ya puedes operar Barbería Jadhi.');
    }

    public function skipStep(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'step' => ['required', 'integer', 'between:1,8'],
        ]);

        $step = (int) $validated['step'];
        $skipped = $this->settings->get('onboarding.skipped_steps', []);
        $skipped = is_array($skipped) ? $skipped : [];

        if (! in_array($step, $skipped, true)) {
            $skipped[] = $step;
            sort($skipped);
            $this->settings->set('onboarding.skipped_steps', $skipped, SettingType::Json, 'onboarding');
        }

        $this->auditLog->record('onboarding.step_skipped', "Se omitió temporalmente el paso {$step} del asistente.");

        if ($step >= 8) {
            return redirect()->route('admin.dashboard')
                ->with('status', 'Puedes retomar los pasos pendientes del asistente desde el panel principal.');
        }

        return redirect()->route('admin.onboarding.show', ['paso' => $step + 1]);
    }

    public function finish(): RedirectResponse
    {
        $this->settings->set('onboarding.completed', true, SettingType::Boolean, 'onboarding');
        $this->auditLog->record('onboarding.finished_early', 'El administrador cerró el asistente para operar y continuar después.');

        return redirect()->route('admin.dashboard')
            ->with('status', 'Asistente guardado. Puedes retomar cualquier paso pendiente desde Configuración.');
    }

    private function markStepCompleted(int $step): void
    {
        $completed = $this->settings->get('onboarding.completed_steps', []);
        $completed = is_array($completed) ? $completed : [];
        if (! in_array($step, $completed, true)) {
            $completed[] = $step;
            sort($completed);
            $this->settings->set('onboarding.completed_steps', $completed, SettingType::Json, 'onboarding');
        }

        $skipped = $this->settings->get('onboarding.skipped_steps', []);
        $skipped = is_array($skipped) ? array_values(array_diff($skipped, [$step])) : [];
        $this->settings->set('onboarding.skipped_steps', $skipped, SettingType::Json, 'onboarding');
    }
}
