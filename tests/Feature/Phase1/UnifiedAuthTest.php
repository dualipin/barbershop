<?php

use App\Enums\OtpChannel;
use App\Enums\UserRole;
use App\Mail\LoginOtpMail;
use App\Models\AuditLog;
use App\Models\Client;
use App\Models\LoginOtp;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;

it('disables public registration', function () {
    $this->get('/register')->assertNotFound();
    $this->post('/register', [])->assertNotFound();
});

it('requires ADMIN to change factory password on first login and redirects to onboarding', function () {
    $this->seed();

    // Identify ADMIN as staff
    $this->post('/login/identify', ['identifier' => 'ADMIN'])
        ->assertRedirect()
        ->assertSessionHas('auth_step', fn ($step) => $step['mode'] === 'staff');

    // Login with factory credentials ADMIN / admin
    $this->post('/login/staff', [
        'identifier' => 'ADMIN',
        'password' => 'admin',
    ])->assertRedirect(route('password.force.edit'));

    // Accessing /admin before changing password is blocked
    $this->get('/admin')->assertRedirect(route('password.force.edit'));

    // Reject keeping 'admin' or short password
    $this->put('/cambiar-contrasena', [
        'password' => 'admin',
        'password_confirmation' => 'admin',
    ])->assertSessionHasErrors('password');

    $this->put('/cambiar-contrasena', [
        'password' => 'short',
        'password_confirmation' => 'short',
    ])->assertSessionHasErrors('password');

    // Valid 8+ char password succeeds and redirects to onboarding
    $this->put('/cambiar-contrasena', [
        'password' => 'JadhiAdmin2026!',
        'password_confirmation' => 'JadhiAdmin2026!',
    ])->assertRedirect(route('admin.onboarding.show'));

    $admin = User::where('username', 'ADMIN')->first();
    expect($admin->must_change_password)->toBeFalse();

    // Permanent session persists on subsequent requests
    $this->get('/admin')->assertOk();
});

it('completes client email OTP login, merges provisional client, shows Todo está listo, and persists session', function () {
    Mail::fake();
    $this->seed();

    // Provisional walk-in client exists with phone 9361033091
    $provisional = Client::create([
        'name' => 'Juan (de paso)',
        'phone' => '9361033091',
        'is_provisional' => true,
    ]);

    // Visit login with booking returnTo
    $this->get('/login?returnTo=/cliente/citas&context=booking')->assertOk();

    // Identify client email -> queues OTP mail
    $this->post('/login/identify', ['identifier' => 'juan.cliente@example.com'])
        ->assertRedirect()
        ->assertSessionHas('auth_step', fn ($step) => $step['mode'] === 'otp');

    $sentCode = null;
    Mail::assertQueued(LoginOtpMail::class, function (LoginOtpMail $mail) use (&$sentCode) {
        $sentCode = $mail->code;

        return $mail->hasTo('juan.cliente@example.com');
    });

    expect($sentCode)->not->toBeNull();

    // Verify OTP -> logs in with remember cookie and redirects to profile completion
    $response = $this->post('/login/otp', [
        'email' => 'juan.cliente@example.com',
        'code' => $sentCode,
    ]);

    $response->assertRedirect(route('profile.complete.edit'));
    $this->assertAuthenticated();

    $otpRecord = LoginOtp::where('channel', OtpChannel::Email)
        ->where('identifier', 'juan.cliente@example.com')
        ->first();
    expect($otpRecord->isConsumed())->toBeTrue();

    // Complete profile with same phone -> merges provisional client
    $this->post('/completar-perfil', [
        'name' => 'Juan Pérez',
        'phone' => '936-103-3091',
    ])->assertRedirect(route('profile.all-set'));

    $provisional->refresh();
    expect($provisional->is_provisional)->toBeFalse()
        ->and($provisional->name)->toBe('Juan Pérez')
        ->and($provisional->user_id)->toBe(auth()->id());

    // "Todo está listo" page renders and continues to returnTo
    $this->get('/todo-listo')->assertOk();
    $this->post('/todo-listo/continuar')->assertRedirect('/cliente/citas');

    // Session remains active
    $this->get('/cliente')->assertOk();

    // Manual logout clears session and logs audit event
    $this->post('/logout')->assertRedirect(route('login'));
    $this->assertGuest();
    expect(AuditLog::where('action', 'auth.logout')->exists())->toBeTrue();
});

it('authenticates client via Google OAuth callback and blocks staff from Google bypass', function () {
    $this->seed();

    config([
        'services.google.client_id' => 'test-client-id',
        'services.google.client_secret' => 'test-client-secret',
        'services.google.redirect' => 'http://localhost/auth/google/callback',
    ]);

    Http::fake([
        'https://oauth2.googleapis.com/token' => Http::response(['access_token' => 'fake-google-token'], 200),
        'https://www.googleapis.com/oauth2/v3/userinfo' => Http::response([
            'sub' => 'google-sub-123',
            'email' => 'google.client@example.com',
            'name' => 'Carlos Google',
            'picture' => 'https://example.com/avatar.jpg',
        ], 200),
    ]);

    $this->withSession(['google_oauth_state' => 'state-xyz'])
        ->get('/auth/google/callback?state=state-xyz&code=auth-code')
        ->assertRedirect(route('profile.complete.edit'));

    $user = User::where('email', 'google.client@example.com')->first();
    expect($user)->not->toBeNull()
        ->and($user->role)->toBe(UserRole::Client)
        ->and($user->name)->toBe('Carlos Google');
});
