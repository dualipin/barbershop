<?php

namespace App\Http\Controllers\Auth;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogService;
use App\Services\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class UnifiedAuthController extends Controller
{
    public function __construct(
        private readonly OtpService $otpService,
        private readonly AuditLogService $auditLog,
    ) {}

    public function show(Request $request): Response
    {
        $returnTo = $request->query('returnTo');
        if (is_string($returnTo) && $this->isSafeReturnPath($returnTo)) {
            $request->session()->put('auth.return_to', $returnTo);
        }

        $context = $request->query('context');
        if (is_string($context) && in_array($context, ['booking', 'cart'], true)) {
            $request->session()->put('auth.return_context', $context);
        }

        return Inertia::render('auth/login', [
            'googleEnabled' => filled(config('services.google.client_id'))
                && filled(config('services.google.client_secret')),
            'authStep' => $request->session()->get('auth_step'),
            'status' => $request->session()->get('status'),
        ]);
    }

    public function identify(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string', 'max:191'],
        ], [
            'identifier.required' => 'Ingresa tu correo electrónico o usuario del equipo.',
        ]);

        $rawIdentifier = trim($validated['identifier']);
        $staff = $this->findStaffByIdentifier($rawIdentifier);

        if ($staff) {
            if (! $staff->is_active) {
                throw ValidationException::withMessages([
                    'identifier' => 'Tu cuenta se encuentra desactivada. Contacta al administrador.',
                ]);
            }

            $step = [
                'mode' => 'staff',
                'identifier' => $rawIdentifier,
                'displayName' => $staff->name ?: $staff->username,
            ];

            if ($request->wantsJson() && ! $request->header('X-Inertia')) {
                return response()->json($step);
            }

            return back()->with('auth_step', $step);
        }

        if (! filter_var($rawIdentifier, FILTER_VALIDATE_EMAIL)) {
            throw ValidationException::withMessages([
                'identifier' => 'Ingresa un correo electrónico válido para continuar.',
            ]);
        }

        $email = mb_strtolower($rawIdentifier);
        $this->otpService->sendEmailOtp($email, $request->ip());

        $this->auditLog->record(
            action: 'auth.otp_requested',
            description: "Se envió código OTP de acceso al correo {$email}.",
            newValues: ['email' => $email],
        );

        $step = [
            'mode' => 'otp',
            'identifier' => $email,
        ];

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json($step);
        }

        return back()->with('auth_step', $step);
    }

    public function staffLogin(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string', 'max:191'],
            'password' => ['required', 'string'],
        ], [
            'identifier.required' => 'Ingresa tu usuario, correo o teléfono.',
            'password.required' => 'Ingresa tu contraseña.',
        ]);

        $user = $this->findStaffByIdentifier($validated['identifier']);

        if (! $user || ! $user->password || ! Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'password' => 'Las credenciales no coinciden con nuestros registros.',
            ]);
        }

        if (! $user->is_active) {
            throw ValidationException::withMessages([
                'identifier' => 'Tu cuenta se encuentra desactivada. Contacta al administrador.',
            ]);
        }

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        $this->auditLog->record(
            action: 'auth.staff_login',
            description: "Inicio de sesión de personal ({$user->role->label()}): ".($user->username ?: $user->email),
            auditable: $user,
            actor: $user,
        );

        if ($user->must_change_password) {
            return redirect()->route('password.force.edit');
        }

        return redirect()->intended($this->dashboardRouteFor($user));
    }

    public function verifyOtp(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:191'],
            'code' => ['required', 'string', 'size:6'],
        ], [
            'code.required' => 'Ingresa el código de 6 dígitos.',
            'code.size' => 'El código debe tener 6 dígitos.',
        ]);

        $email = mb_strtolower(trim($validated['email']));

        if (! $this->otpService->verifyEmailOtp($email, $validated['code'])) {
            throw ValidationException::withMessages([
                'code' => 'El código es incorrecto o ha expirado. Intenta nuevamente.',
            ]);
        }

        $user = User::query()
            ->whereRaw('LOWER(email) = ?', [$email])
            ->first();

        if ($user && ! $user->isClient()) {
            throw ValidationException::withMessages([
                'code' => 'Esta cuenta pertenece al equipo. Inicia sesión con tu contraseña.',
            ]);
        }

        if ($user && ! $user->is_active) {
            throw ValidationException::withMessages([
                'code' => 'Tu cuenta se encuentra desactivada.',
            ]);
        }

        if (! $user) {
            $user = User::create([
                'role' => UserRole::Client,
                'email' => $email,
                'email_verified_at' => now(),
                'is_active' => true,
                'profile_completed_at' => null,
            ]);
        } elseif (! $user->email_verified_at) {
            $user->forceFill(['email_verified_at' => now()])->save();
        }

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        $this->auditLog->record(
            action: 'auth.client_otp_login',
            description: "Inicio de sesión de cliente por OTP: {$email}.",
            auditable: $user,
            actor: $user,
        );

        if (! $user->hasCompletedProfile()) {
            return redirect()->route('profile.complete.edit');
        }

        $returnTo = $request->session()->pull('auth.return_to');
        $request->session()->forget('auth.return_context');

        if (is_string($returnTo) && $this->isSafeReturnPath($returnTo)) {
            return redirect($returnTo);
        }

        return redirect()->route('client.dashboard');
    }

    public function resendOtp(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:191'],
        ]);

        $email = mb_strtolower(trim($validated['email']));
        $this->otpService->sendEmailOtp($email, $request->ip());

        return back()->with('auth_step', [
            'mode' => 'otp',
            'identifier' => $email,
        ])->with('status', 'Te enviamos un nuevo código de verificación.');
    }

    public function logout(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user) {
            $this->auditLog->record(
                action: 'auth.logout',
                description: 'Cierre de sesión manual.',
                auditable: $user,
                actor: $user,
            );
        }

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login');
    }

    private function findStaffByIdentifier(string $rawIdentifier): ?User
    {
        $trimmed = trim($rawIdentifier);
        $lower = mb_strtolower($trimmed);
        $digits = preg_replace('/\D+/', '', $trimmed) ?? '';

        return User::query()
            ->whereIn('role', [UserRole::Admin->value, UserRole::Barber->value])
            ->where(function ($query) use ($lower, $digits): void {
                $query->whereRaw('LOWER(username) = ?', [$lower])
                    ->orWhereRaw('LOWER(email) = ?', [$lower]);

                if ($digits !== '') {
                    $query->orWhere('phone', $digits);
                }
            })
            ->first();
    }

    private function dashboardRouteFor(User $user): string
    {
        return match ($user->role) {
            UserRole::Admin => route('admin.dashboard'),
            UserRole::Barber => route('barber.dashboard'),
            UserRole::Client => route('client.dashboard'),
        };
    }

    private function isSafeReturnPath(string $path): bool
    {
        return str_starts_with($path, '/') && ! str_starts_with($path, '//');
    }
}
