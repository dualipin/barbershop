<?php

use App\Enums\UserRole;
use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AuditLogController;
use App\Http\Controllers\Admin\OnboardingController;
use App\Http\Controllers\Admin\SettingsController as AdminSettingsController;
use App\Http\Controllers\Auth\ForcePasswordChangeController;
use App\Http\Controllers\Auth\GoogleAuthController;
use App\Http\Controllers\Auth\ProfileCompletionController;
use App\Http\Controllers\Auth\StaffPasswordResetController;
use App\Http\Controllers\Auth\UnifiedAuthController;
use App\Http\Controllers\Barber\BarberPanelController;
use App\Http\Controllers\Client\ClientPanelController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

// Public / Guest Authentication (Mercado Libre unified style)
Route::middleware('guest')->group(function () {
    Route::get('login', [UnifiedAuthController::class, 'show'])->name('login');
    Route::post('login/identify', [UnifiedAuthController::class, 'identify'])
        ->middleware('throttle:15,1')
        ->name('login.identify');
    Route::post('login/staff', [UnifiedAuthController::class, 'staffLogin'])
        ->middleware('throttle:login')
        ->name('login.staff');
    Route::post('login/otp', [UnifiedAuthController::class, 'verifyOtp'])
        ->middleware('throttle:login')
        ->name('login.otp.verify');
    Route::post('login/otp/resend', [UnifiedAuthController::class, 'resendOtp'])
        ->middleware('throttle:3,1')
        ->name('login.otp.resend');

    Route::get('auth/google', [GoogleAuthController::class, 'redirect'])->name('auth.google.redirect');
    Route::get('auth/google/callback', [GoogleAuthController::class, 'callback'])->name('auth.google.callback');

    Route::get('forgot-password', [StaffPasswordResetController::class, 'create'])->name('password.request');
    Route::post('forgot-password', [StaffPasswordResetController::class, 'store'])
        ->middleware('throttle:5,1')
        ->name('password.email');
    Route::get('reset-password/{token}', [StaffPasswordResetController::class, 'edit'])->name('password.reset');
    Route::post('reset-password', [StaffPasswordResetController::class, 'update'])->name('password.update');
});

// Logout available for any authenticated user
Route::post('logout', [UnifiedAuthController::class, 'logout'])
    ->middleware('auth')
    ->name('logout');

// Mandatory first-login password change & client profile completion
Route::middleware(['auth', 'active'])->group(function () {
    Route::get('cambiar-contrasena', [ForcePasswordChangeController::class, 'edit'])->name('password.force.edit');
    Route::put('cambiar-contrasena', [ForcePasswordChangeController::class, 'update'])->name('password.force.update');

    Route::get('completar-perfil', [ProfileCompletionController::class, 'edit'])->name('profile.complete.edit');
    Route::post('completar-perfil', [ProfileCompletionController::class, 'store'])->name('profile.complete.store');
    Route::get('todo-listo', [ProfileCompletionController::class, 'allSet'])->name('profile.all-set');
    Route::post('todo-listo/continuar', [ProfileCompletionController::class, 'continueAfterAllSet'])->name('profile.continue');
});

// Role dispatcher for /dashboard
Route::get('dashboard', function (Request $request) {
    $user = $request->user();

    return match ($user->role) {
        UserRole::Admin => redirect()->route('admin.dashboard'),
        UserRole::Barber => redirect()->route('barber.dashboard'),
        UserRole::Client => redirect()->route('client.dashboard'),
    };
})->middleware(['auth', 'active', 'password.changed', 'profile.completed'])->name('dashboard');

// Admin Panel
Route::prefix('admin')
    ->name('admin.')
    ->middleware(['auth', 'active', 'password.changed', 'role:admin'])
    ->group(function () {
        Route::get('/', [AdminDashboardController::class, 'index'])->name('dashboard');

        // 8-Step Onboarding Wizard
        Route::get('asistente', [OnboardingController::class, 'show'])->name('onboarding.show');
        Route::post('asistente/paso/1', [OnboardingController::class, 'saveIdentity'])->name('onboarding.step1');
        Route::post('asistente/paso/2', [OnboardingController::class, 'saveSchedule'])->name('onboarding.step2');
        Route::post('asistente/paso/3/servicios', [OnboardingController::class, 'storeService'])->name('onboarding.services.store');
        Route::delete('asistente/paso/3/servicios/{service}', [OnboardingController::class, 'destroyService'])->name('onboarding.services.destroy');
        Route::post('asistente/paso/3/completar', [OnboardingController::class, 'completeStep3'])->name('onboarding.step3.complete');
        Route::post('asistente/paso/4/barberos', [OnboardingController::class, 'storeBarber'])->name('onboarding.barbers.store');
        Route::delete('asistente/paso/4/barberos/{barber}', [OnboardingController::class, 'destroyBarber'])->name('onboarding.barbers.destroy');
        Route::post('asistente/paso/4/completar', [OnboardingController::class, 'completeStep4'])->name('onboarding.step4.complete');
        Route::post('asistente/paso/5/productos', [OnboardingController::class, 'storeProduct'])->name('onboarding.products.store');
        Route::delete('asistente/paso/5/productos/{product}', [OnboardingController::class, 'destroyProduct'])->name('onboarding.products.destroy');
        Route::post('asistente/paso/5/completar', [OnboardingController::class, 'completeStep5'])->name('onboarding.step5.complete');
        Route::post('asistente/paso/6', [OnboardingController::class, 'saveStoreRules'])->name('onboarding.step6');
        Route::post('asistente/paso/7', [OnboardingController::class, 'saveMail'])->name('onboarding.step7');
        Route::post('asistente/test-mail', [OnboardingController::class, 'sendTestMail'])->name('onboarding.test-mail');
        Route::post('asistente/paso/8', [OnboardingController::class, 'saveCommercial'])->name('onboarding.step8');
        Route::post('asistente/omitir', [OnboardingController::class, 'skipStep'])->name('onboarding.skip');
        Route::post('asistente/finalizar', [OnboardingController::class, 'finish'])->name('onboarding.finish');

        // Read-only Audit Log (Bitácora)
        Route::get('bitacora', [AuditLogController::class, 'index'])->name('audit-logs.index');

        // Admin Settings & Password
        Route::get('configuracion', [AdminSettingsController::class, 'edit'])->name('settings.edit');
        Route::patch('configuracion/perfil', [AdminSettingsController::class, 'updateProfile'])->name('settings.profile');
        Route::put('configuracion/contrasena', [AdminSettingsController::class, 'updatePassword'])->name('settings.password');
        Route::post('configuracion/correo', [AdminSettingsController::class, 'updateMail'])->name('settings.mail');

        // Phase 2-5 Module Placeholders (strictly honest, zero mock data)
        Route::get('modulo/{module}', [AdminDashboardController::class, 'module'])->name('module');
    });

// Barber Panel (Mobile-first)
Route::prefix('barbero')
    ->name('barber.')
    ->middleware(['auth', 'active', 'password.changed', 'role:barber'])
    ->group(function () {
        Route::get('/', [BarberPanelController::class, 'today'])->name('dashboard');
        Route::get('agenda', [BarberPanelController::class, 'agenda'])->name('agenda');
        Route::get('sin-cita', [BarberPanelController::class, 'walkIn'])->name('walk-in');
        Route::get('ganancias', [BarberPanelController::class, 'earnings'])->name('earnings');
        Route::get('mas', [BarberPanelController::class, 'more'])->name('more');
        Route::get('perfil', [BarberPanelController::class, 'profile'])->name('profile');
        Route::patch('perfil', [BarberPanelController::class, 'updateProfile'])->name('profile.update');
        Route::put('perfil/contrasena', [BarberPanelController::class, 'updatePassword'])->name('profile.password');
    });

// Client Panel
Route::prefix('cliente')
    ->name('client.')
    ->middleware(['auth', 'active', 'profile.completed', 'role:client'])
    ->group(function () {
        Route::get('/', [ClientPanelController::class, 'home'])->name('dashboard');
        Route::get('citas', [ClientPanelController::class, 'appointments'])->name('appointments');
        Route::get('tienda', [ClientPanelController::class, 'store'])->name('store');
        Route::get('perfil', [ClientPanelController::class, 'profile'])->name('profile');
        Route::patch('perfil', [ClientPanelController::class, 'updateProfile'])->name('profile.update');
    });
