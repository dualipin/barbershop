<?php

namespace App\Http\Controllers\Admin;

use App\Enums\SettingType;
use App\Http\Controllers\Controller;
use App\Models\ShippingZone;
use App\Services\AuditLogService;
use App\Services\SettingsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function __construct(
        private readonly SettingsService $settings,
        private readonly AuditLogService $auditLog,
    ) {}

    public function edit(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('admin/settings', [
            'adminProfile' => [
                'name' => $user->name ?? '',
                'username' => $user->username ?? '',
                'email' => $user->email ?? '',
                'phone' => $user->phone ?? '',
            ],
            'mailSettings' => [
                'gmail_address' => (string) $this->settings->get('mail.gmail_address', ''),
                'has_app_password' => filled($this->settings->get('mail.gmail_app_password', '')),
                'from_name' => (string) $this->settings->get('mail.from_name', 'Barbería Jadhi'),
            ],
            'businessSettings' => [
                'name' => (string) $this->settings->get('business.name', 'Barbería Jadhi'),
                'address' => (string) $this->settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
                'phone' => (string) $this->settings->get('business.phone', '9361033091'),
                'hours_summary' => (string) $this->settings->get('business.hours_summary', '9:00 a.m. – 6:00 p.m.'),
            ],
            'discountSettings' => [
                'quick_options' => $this->settings->get('discounts.quick_options', []),
                'barber_max_percent' => (float) $this->settings->get('discounts.barber_max_percent', 20),
                'daily_alert_threshold' => (int) $this->settings->get('discounts.daily_alert_threshold', 3),
                'bank_clabe' => (string) $this->settings->get('store.bank_clabe', ''),
                'bank_qr_path' => (string) $this->settings->get('store.bank_qr_path', ''),
            ],
            'storeSettings' => [
                'shipping_mode' => (string) $this->settings->get('store.shipping_mode', 'pickup_only'),
                'flat_shipping_rate' => (float) $this->settings->get('store.flat_shipping_rate', 0),
                'unpaid_order_expiry_hours' => (int) $this->settings->get('store.unpaid_order_expiry_hours', 48),
                'zones' => ShippingZone::query()->orderBy('id')->get(['id', 'name', 'cost', 'is_active']),
            ],
            'commercialSettings' => [
                'monthly_revenue_goal' => (float) $this->settings->get('commercial.monthly_revenue_goal', 0),
            ],
            'onboarding' => [
                'completed' => (bool) $this->settings->get('onboarding.completed', false),
                'completedSteps' => $this->settings->get('onboarding.completed_steps', []),
                'skippedSteps' => $this->settings->get('onboarding.skipped_steps', []),
            ],
        ]);
    }

    public function updateProfile(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:191', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:20', Rule::unique('users', 'phone')->ignore($user->id)],
        ]);

        $user->forceFill([
            'name' => trim($validated['name']),
            'email' => filled($validated['email'] ?? null) ? mb_strtolower(trim((string) $validated['email'])) : null,
            'phone' => filled($validated['phone'] ?? null) ? preg_replace('/\D+/', '', (string) $validated['phone']) : null,
        ])->save();

        $this->auditLog->record('admin.profile_updated', 'El administrador actualizó sus datos de perfil.', $user, actor: $user);

        return back()->with('success', 'Datos del administrador actualizados.');
    }

    public function updatePassword(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
            'password' => ['required', 'string', Password::min(8), 'confirmed'],
        ], [
            'current_password.current_password' => 'La contraseña actual no es correcta.',
            'password.min' => 'La nueva contraseña debe tener al menos 8 caracteres.',
            'password.confirmed' => 'La confirmación de la contraseña no coincide.',
        ]);

        $user->forceFill([
            'password' => $validated['password'],
            'must_change_password' => false,
        ])->save();

        $this->auditLog->record('auth.password_changed', 'El administrador actualizó su contraseña.', $user, actor: $user);

        return back()->with('success', 'Contraseña actualizada correctamente.');
    }

    public function updateMail(Request $request): RedirectResponse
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

        $this->auditLog->record('settings.mail_updated', 'Se actualizó la cuenta Gmail SMTP desde Configuración.');

        return back()->with('success', 'Configuración de correo SMTP guardada.');
    }

    public function updateDiscountsAndBank(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'barber_max_percent' => ['required', 'numeric', 'min:0', 'max:100'],
            'daily_alert_threshold' => ['required', 'integer', 'min:1', 'max:50'],
            'quick_options_json' => ['required', 'string'],
            'bank_clabe' => ['nullable', 'string', 'max:40'],
            'bank_qr' => ['nullable', 'image', 'max:2048'],
        ]);

        $decoded = json_decode($validated['quick_options_json'], true);
        if (! is_array($decoded)) {
            return back()->with('error', 'Formato inválido en las opciones rápidas de descuento.');
        }

        $cleanOptions = [];
        foreach ($decoded as $opt) {
            if (! is_array($opt) || empty($opt['label']) || ! isset($opt['value'])) {
                continue;
            }
            $type = ($opt['type'] ?? 'percentage') === 'fixed' ? 'fixed' : 'percentage';
            $cleanOptions[] = [
                'label' => trim((string) $opt['label']),
                'type' => $type,
                'value' => round((float) $opt['value'], 2),
            ];
        }

        $this->settings->set('discounts.quick_options', $cleanOptions, SettingType::Json, 'discounts');
        $this->settings->set('discounts.barber_max_percent', (float) $validated['barber_max_percent'], SettingType::Decimal, 'discounts');
        $this->settings->set('discounts.daily_alert_threshold', (int) $validated['daily_alert_threshold'], SettingType::Integer, 'discounts');
        $this->settings->set('store.bank_clabe', trim((string) ($validated['bank_clabe'] ?? '')), SettingType::String, 'store');

        if ($request->hasFile('bank_qr')) {
            $path = $request->file('bank_qr')->store('store', 'public');
            $this->settings->set('store.bank_qr_path', '/storage/'.$path, SettingType::String, 'store');
        }

        $this->auditLog->record(
            'settings.discounts_bank_updated',
            'Se actualizó la configuración de descuentos rápidos, tope y datos bancarios.',
            actor: $request->user(),
        );

        return back()->with('success', 'Reglas de descuentos y datos bancarios guardados.');
    }

    public function updateStoreSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'shipping_mode' => ['required', Rule::in(['pickup_only', 'flat_rate', 'zones'])],
            'flat_shipping_rate' => ['nullable', 'numeric', 'min:0'],
            'unpaid_order_expiry_hours' => ['required', 'integer', 'min:1', 'max:720'],
            'zones' => ['nullable', 'array'],
            'zones.*.name' => ['required_with:zones', 'string', 'max:120'],
            'zones.*.cost' => ['required_with:zones', 'numeric', 'min:0'],
        ]);

        $this->settings->set('store.shipping_mode', $validated['shipping_mode'], SettingType::String, 'store');
        $this->settings->set('store.flat_shipping_rate', $validated['flat_shipping_rate'] ?? 0, SettingType::Decimal, 'store');
        $this->settings->set('store.unpaid_order_expiry_hours', $validated['unpaid_order_expiry_hours'], SettingType::Integer, 'store');

        if ($validated['shipping_mode'] === 'zones') {
            ShippingZone::query()->delete();
            foreach ($validated['zones'] ?? [] as $zone) {
                ShippingZone::create([
                    'name' => trim((string) $zone['name']),
                    'cost' => round((float) $zone['cost'], 2),
                    'is_active' => true,
                ]);
            }
        }

        $this->auditLog->record(
            'settings.store_updated',
            'Se actualizaron las reglas de envío y vencimiento de pedidos en tienda.',
            actor: $request->user(),
        );

        return back()->with('success', 'Reglas de tienda y envíos guardadas.');
    }

    public function updateCommercial(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'monthly_revenue_goal' => ['required', 'numeric', 'min:0', 'max:99999999'],
        ]);

        $oldGoal = (float) $this->settings->get('commercial.monthly_revenue_goal', 0);
        $newGoal = round((float) $validated['monthly_revenue_goal'], 2);

        $this->settings->set('commercial.monthly_revenue_goal', $newGoal, SettingType::Decimal, 'commercial');

        $this->auditLog->record(
            'settings.commercial_updated',
            "Se actualizó la meta mensual de ingresos a \${$newGoal}.",
            oldValues: ['monthly_revenue_goal' => $oldGoal],
            newValues: ['monthly_revenue_goal' => $newGoal],
            actor: $request->user(),
        );

        return back()->with('success', 'Meta mensual de ingresos guardada.');
    }
}
