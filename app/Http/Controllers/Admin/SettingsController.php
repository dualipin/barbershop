<?php

namespace App\Http\Controllers\Admin;

use App\Enums\SettingType;
use App\Http\Controllers\Controller;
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
}
