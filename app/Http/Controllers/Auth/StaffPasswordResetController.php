<?php

namespace App\Http\Controllers\Auth;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogService;
use App\Services\SettingsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class StaffPasswordResetController extends Controller
{
    public function __construct(
        private readonly SettingsService $settings,
        private readonly AuditLogService $auditLog,
    ) {}

    public function create(Request $request): Response
    {
        return Inertia::render('auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ], [
            'email.required' => 'Ingresa tu correo electrónico.',
            'email.email' => 'Ingresa un correo electrónico válido.',
        ]);

        $email = mb_strtolower(trim($validated['email']));
        $staff = User::query()
            ->whereIn('role', [UserRole::Admin->value, UserRole::Barber->value])
            ->where('is_active', true)
            ->whereRaw('LOWER(email) = ?', [$email])
            ->first();

        if (! $staff) {
            return back()->with('status', 'Si el correo pertenece a una cuenta del equipo, enviaremos un enlace de recuperación.');
        }

        $this->settings->applyMailConfig();
        Password::broker()->sendResetLink(['email' => $staff->email]);

        $this->auditLog->record(
            action: 'auth.password_reset_requested',
            description: "Solicitud de recuperación de contraseña para {$staff->email}.",
            auditable: $staff,
            actor: $staff,
        );

        return back()->with('status', 'Si el correo pertenece a una cuenta del equipo, enviaremos un enlace de recuperación.');
    }

    public function edit(Request $request, string $token): Response
    {
        return Inertia::render('auth/reset-password', [
            'token' => $token,
            'email' => $request->query('email', ''),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string', PasswordRule::min(8), 'confirmed'],
        ], [
            'password.min' => 'La contraseña debe tener al menos 8 caracteres.',
            'password.confirmed' => 'La confirmación de la contraseña no coincide.',
        ]);

        $status = Password::broker()->reset(
            $validated,
            function (User $user, string $password): void {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'must_change_password' => false,
                    'remember_token' => Str::random(60),
                ])->save();

                $this->auditLog->record(
                    action: 'auth.password_reset_completed',
                    description: "Contraseña restablecida por correo para {$user->email}.",
                    auditable: $user,
                    actor: $user,
                );
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages([
                'email' => 'El enlace de recuperación es inválido o ha expirado.',
            ]);
        }

        return redirect()->route('login')
            ->with('status', 'Tu contraseña ha sido restablecida. Ya puedes iniciar sesión.');
    }
}
