<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogService;
use App\Services\ClientMergeService;
use App\Services\SettingsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ClientPanelController extends Controller
{
    public function __construct(
        private readonly SettingsService $settings,
        private readonly ClientMergeService $clientMerge,
        private readonly AuditLogService $auditLog,
    ) {}

    public function home(Request $request): Response
    {
        $client = $request->user()->client;

        return Inertia::render('client/home', [
            'client' => $client ? [
                'name' => $client->name,
                'phone' => $client->phone,
                'is_suspended' => $client->booking_suspended_at !== null,
                'suspension_reason' => $client->booking_suspended_reason,
            ] : null,
            'location' => [
                'name' => (string) $this->settings->get('business.name', 'Barbería Jadhi'),
                'address' => (string) $this->settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
                'phone' => (string) $this->settings->get('business.phone', '9361033091'),
                'hours_summary' => (string) $this->settings->get('business.hours_summary', '9:00 a.m. – 6:00 p.m.'),
                'map_lat' => (string) $this->settings->get('business.map_lat', ''),
                'map_lng' => (string) $this->settings->get('business.map_lng', ''),
            ],
        ]);
    }

    public function appointments(): Response
    {
        return Inertia::render('client/appointments');
    }

    public function store(): Response
    {
        return Inertia::render('client/store');
    }

    public function profile(Request $request): Response
    {
        $user = $request->user();
        $client = $user->client;

        return Inertia::render('client/profile', [
            'profile' => [
                'name' => $user->name ?? '',
                'email' => $user->email ?? '',
                'phone' => $client->phone ?? $user->phone ?? '',
                'avatar_path' => $user->avatar_path,
                'notification_preferences' => $client->notification_preferences ?? [
                    'appointment_reminder' => true,
                    'return_reminder' => true,
                    'order_updates' => true,
                ],
            ],
        ]);
    }

    public function updateProfile(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'phone' => ['required', 'string', 'min:7', 'max:20'],
            'notification_preferences' => ['array'],
            'notification_preferences.appointment_reminder' => ['boolean'],
            'notification_preferences.return_reminder' => ['boolean'],
            'notification_preferences.order_updates' => ['boolean'],
        ]);

        $normalizedPhone = $this->clientMerge->normalizePhone($validated['phone']);

        if (strlen($normalizedPhone) < 7) {
            return back()->withErrors([
                'phone' => 'Ingresa un número de teléfono válido.',
            ]);
        }

        $phoneTaken = User::query()
            ->where('phone', $normalizedPhone)
            ->where('id', '!=', $user->id)
            ->exists();

        if ($phoneTaken) {
            return back()->withErrors([
                'phone' => 'Este número telefónico ya está registrado en otra cuenta.',
            ]);
        }

        $user->forceFill([
            'name' => trim($validated['name']),
            'phone' => $normalizedPhone,
        ])->save();

        if ($user->client) {
            $user->client->update([
                'name' => trim($validated['name']),
                'phone' => $normalizedPhone,
                'notification_preferences' => $validated['notification_preferences'] ?? $user->client->notification_preferences,
            ]);
        }

        $this->auditLog->record('client.profile_updated', 'El cliente actualizó su perfil y preferencias.', $user->client, actor: $user);

        return back()->with('success', 'Tus datos han sido guardados.');
    }
}
