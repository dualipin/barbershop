<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogService;
use App\Services\ClientMergeService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProfileCompletionController extends Controller
{
    public function __construct(
        private readonly ClientMergeService $clientMerge,
        private readonly AuditLogService $auditLog,
    ) {}

    public function edit(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if ($user->hasCompletedProfile()) {
            return redirect()->route('client.dashboard');
        }

        return Inertia::render('auth/complete-profile', [
            'prefilledName' => $user->name ?? '',
            'prefilledPhone' => $user->phone ?? '',
            'email' => $user->email ?? '',
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'phone' => ['required', 'string', 'min:7', 'max:20'],
        ], [
            'name.required' => 'Ingresa tu nombre completo.',
            'phone.required' => 'Ingresa tu número de teléfono o WhatsApp.',
            'phone.min' => 'Ingresa un número de teléfono válido.',
        ]);

        $normalizedPhone = $this->clientMerge->normalizePhone($validated['phone']);

        if (strlen($normalizedPhone) < 7) {
            return back()->withErrors([
                'phone' => 'Ingresa un número de teléfono válido con al menos 7 dígitos.',
            ])->withInput();
        }

        $phoneTaken = User::query()
            ->where('phone', $normalizedPhone)
            ->where('id', '!=', $user->id)
            ->exists();

        if ($phoneTaken) {
            return back()->withErrors([
                'phone' => 'Este número telefónico ya está registrado en otra cuenta.',
            ])->withInput();
        }

        $result = $this->clientMerge->linkOrCreateForUser($user, trim($validated['name']), $normalizedPhone);

        $user->forceFill([
            'name' => trim($validated['name']),
            'phone' => $normalizedPhone,
            'profile_completed_at' => now(),
        ])->save();

        $this->auditLog->record(
            action: 'client.profile_completed',
            description: "El cliente {$user->email} completó su perfil inicial.",
            auditable: $result['client'],
            newValues: ['name' => $user->name, 'phone' => $normalizedPhone, 'merged' => $result['merged']],
            actor: $user,
        );

        $request->session()->put('profile_merged', $result['merged']);

        return redirect()->route('profile.all-set');
    }

    public function allSet(Request $request): Response
    {
        return Inertia::render('auth/all-set', [
            'returnTo' => $request->session()->get('auth.return_to'),
            'returnContext' => $request->session()->get('auth.return_context'),
            'merged' => (bool) $request->session()->pull('profile_merged', false),
        ]);
    }

    public function continueAfterAllSet(Request $request): RedirectResponse
    {
        $returnTo = $request->session()->pull('auth.return_to');
        $request->session()->forget('auth.return_context');

        if (is_string($returnTo) && str_starts_with($returnTo, '/') && ! str_starts_with($returnTo, '//')) {
            return redirect($returnTo);
        }

        return redirect()->route('client.dashboard');
    }
}
