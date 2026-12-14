<?php

namespace App\Http\Controllers\Barber;

use App\Http\Controllers\Controller;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class BarberPanelController extends Controller
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function today(Request $request): Response
    {
        $barber = $request->user()->barber()->with('services:id,name')->firstOrFail();

        return Inertia::render('barber/today', [
            'barber' => [
                'id' => $barber->id,
                'specialty' => $barber->specialty,
                'availability_status' => $barber->availability_status->value,
                'can_operate_cash_register' => $barber->can_operate_cash_register,
                'services_count' => $barber->services->count(),
            ],
        ]);
    }

    public function agenda(Request $request): Response
    {
        $barber = $request->user()->barber()->firstOrFail();

        return Inertia::render('barber/agenda', [
            'barberId' => $barber->id,
        ]);
    }

    public function walkIn(Request $request): Response
    {
        $barber = $request->user()->barber()->firstOrFail();

        return Inertia::render('barber/walk-in', [
            'barberId' => $barber->id,
        ]);
    }

    public function earnings(Request $request): Response
    {
        $barber = $request->user()->barber()->firstOrFail();

        return Inertia::render('barber/earnings', [
            'commissionRate' => $barber->commission_rate,
        ]);
    }

    public function more(Request $request): Response
    {
        $barber = $request->user()->barber()->firstOrFail();

        return Inertia::render('barber/more', [
            'barberId' => $barber->id,
        ]);
    }

    public function profile(Request $request): Response
    {
        $user = $request->user();
        $barber = $user->barber()
            ->with(['schedules' => fn ($q) => $q->orderBy('day_of_week'), 'services:id,name'])
            ->firstOrFail();

        return Inertia::render('barber/profile', [
            'profile' => [
                'name' => $user->name ?? '',
                'username' => $user->username ?? '',
                'email' => $user->email ?? '',
                'phone' => $user->phone ?? '',
                'specialty' => $barber->specialty ?? '',
                'bio' => $barber->bio ?? '',
                'commission_rate' => $barber->commission_rate,
                'can_operate_cash_register' => $barber->can_operate_cash_register,
                'services' => $barber->services->pluck('name')->values(),
                'schedules' => $barber->schedules->map(fn ($s) => [
                    'day_of_week' => $s->day_of_week,
                    'is_working' => $s->is_working,
                    'start_time' => $s->start_time ? substr($s->start_time, 0, 5) : null,
                    'end_time' => $s->end_time ? substr($s->end_time, 0, 5) : null,
                ])->values(),
            ],
        ]);
    }

    public function updateProfile(Request $request): RedirectResponse
    {
        $user = $request->user();
        $barber = $user->barber()->firstOrFail();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:191', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:20', Rule::unique('users', 'phone')->ignore($user->id)],
            'specialty' => ['nullable', 'string', 'max:120'],
            'bio' => ['nullable', 'string', 'max:500'],
        ]);

        $user->forceFill([
            'name' => trim($validated['name']),
            'email' => filled($validated['email'] ?? null) ? mb_strtolower(trim((string) $validated['email'])) : null,
            'phone' => filled($validated['phone'] ?? null) ? preg_replace('/\D+/', '', (string) $validated['phone']) : null,
        ])->save();

        $barber->update([
            'specialty' => $validated['specialty'] ?? null,
            'bio' => $validated['bio'] ?? null,
        ]);

        $this->auditLog->record('barber.profile_updated', 'El barbero actualizó su perfil.', $barber, actor: $user);

        return back()->with('success', 'Perfil actualizado.');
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

        $this->auditLog->record('auth.password_changed', 'El barbero actualizó su contraseña desde Mi perfil y horario.', $user, actor: $user);

        return back()->with('success', 'Contraseña actualizada correctamente.');
    }
}
