<?php

namespace App\Http\Controllers\Auth;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class GoogleAuthController extends Controller
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function redirect(Request $request): RedirectResponse
    {
        $clientId = config('services.google.client_id');
        $clientSecret = config('services.google.client_secret');

        if (! filled($clientId) || ! filled($clientSecret)) {
            return redirect()->route('login')->with(
                'error',
                'El acceso con Google aún no está configurado en el servidor.',
            );
        }

        $state = Str::random(40);
        $request->session()->put('google_oauth_state', $state);

        $query = http_build_query([
            'client_id' => $clientId,
            'redirect_uri' => $this->redirectUri(),
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'prompt' => 'select_account',
        ]);

        return redirect()->away('https://accounts.google.com/o/oauth2/v2/auth?'.$query);
    }

    public function callback(Request $request): RedirectResponse
    {
        $expectedState = $request->session()->pull('google_oauth_state');
        $state = $request->query('state');
        $code = $request->query('code');

        if (! is_string($expectedState) || ! is_string($state) || ! hash_equals($expectedState, $state) || ! is_string($code)) {
            return redirect()->route('login')->with(
                'error',
                'No se pudo validar el inicio de sesión con Google. Intenta de nuevo.',
            );
        }

        $tokenResponse = Http::asForm()->post('https://oauth2.googleapis.com/token', [
            'client_id' => config('services.google.client_id'),
            'client_secret' => config('services.google.client_secret'),
            'code' => $code,
            'grant_type' => 'authorization_code',
            'redirect_uri' => $this->redirectUri(),
        ]);

        if ($tokenResponse->failed()) {
            return redirect()->route('login')->with(
                'error',
                'No se pudo completar la autenticación con Google.',
            );
        }

        $accessToken = $tokenResponse->json('access_token');
        if (! is_string($accessToken) || $accessToken === '') {
            return redirect()->route('login')->with(
                'error',
                'Google no devolvió un token de acceso válido.',
            );
        }

        $profileResponse = Http::withToken($accessToken)
            ->get('https://www.googleapis.com/oauth2/v3/userinfo');

        if ($profileResponse->failed()) {
            return redirect()->route('login')->with(
                'error',
                'No se pudo obtener tu perfil de Google.',
            );
        }

        $googleId = (string) $profileResponse->json('sub');
        $email = mb_strtolower(trim((string) $profileResponse->json('email')));
        $name = trim((string) $profileResponse->json('name'));
        $avatar = $profileResponse->json('picture');

        if ($googleId === '' || $email === '') {
            return redirect()->route('login')->with(
                'error',
                'Tu cuenta de Google no compartió un correo electrónico válido.',
            );
        }

        $user = User::query()
            ->where('google_id', $googleId)
            ->orWhereRaw('LOWER(email) = ?', [$email])
            ->first();

        if ($user && ! $user->isClient()) {
            return redirect()->route('login')->with(
                'error',
                'Esta cuenta pertenece al equipo. Ingresa con tu usuario y contraseña.',
            );
        }

        if ($user && ! $user->is_active) {
            return redirect()->route('login')->with(
                'error',
                'Tu cuenta se encuentra desactivada.',
            );
        }

        if (! $user) {
            $user = User::create([
                'role' => UserRole::Client,
                'google_id' => $googleId,
                'email' => $email,
                'name' => $name !== '' ? $name : null,
                'avatar_path' => is_string($avatar) ? $avatar : null,
                'email_verified_at' => now(),
                'is_active' => true,
                'profile_completed_at' => null,
            ]);
        } else {
            $user->forceFill([
                'google_id' => $user->google_id ?: $googleId,
                'avatar_path' => $user->avatar_path ?: (is_string($avatar) ? $avatar : null),
                'name' => $user->name ?: ($name !== '' ? $name : null),
                'email_verified_at' => $user->email_verified_at ?: now(),
            ])->save();
        }

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        $this->auditLog->record(
            action: 'auth.google_login',
            description: "Inicio de sesión de cliente con Google: {$email}.",
            auditable: $user,
            actor: $user,
        );

        if (! $user->hasCompletedProfile()) {
            return redirect()->route('profile.complete.edit');
        }

        $returnTo = $request->session()->pull('auth.return_to');
        $request->session()->forget('auth.return_context');

        if (is_string($returnTo) && str_starts_with($returnTo, '/') && ! str_starts_with($returnTo, '//')) {
            return redirect($returnTo);
        }

        return redirect()->route('client.dashboard');
    }

    private function redirectUri(): string
    {
        $configured = (string) config('services.google.redirect');

        if (str_starts_with($configured, 'http://') || str_starts_with($configured, 'https://')) {
            return $configured;
        }

        return url($configured ?: '/auth/google/callback');
    }
}
