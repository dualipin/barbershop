<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Services\AuditLogService;
use App\Services\SettingsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class ForcePasswordChangeController extends Controller
{
    public function __construct(
        private readonly AuditLogService $auditLog,
        private readonly SettingsService $settings,
    ) {}

    public function edit(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if (! $user->must_change_password) {
            return redirect()->route('dashboard');
        }

        return Inertia::render('auth/force-password-change');
    }

    public function update(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'password' => ['required', 'string', Password::min(8), 'confirmed', Rule::notIn(['admin', 'ADMIN'])],
        ], [
            'password.required' => 'Debes ingresar una contraseña nueva.',
            'password.min' => 'La contraseña debe tener al menos 8 caracteres.',
            'password.confirmed' => 'La confirmación de la contraseña no coincide.',
            'password.not_in' => 'No puedes conservar la contraseña de fábrica.',
        ]);

        $user->forceFill([
            'password' => $validated['password'],
            'must_change_password' => false,
        ])->save();

        $this->auditLog->record(
            action: 'auth.password_changed_forced',
            description: 'Cambio obligatorio de contraseña inicial completado.',
            auditable: $user,
            actor: $user,
        );

        if ($user->isAdmin() && ! $this->settings->get('onboarding.completed', false)) {
            return redirect()->route('admin.onboarding.show')
                ->with('success', 'Contraseña actualizada. Completa la configuración inicial de tu barbería.');
        }

        return redirect()->route('dashboard')
            ->with('success', 'Tu contraseña ha sido actualizada.');
    }
}
