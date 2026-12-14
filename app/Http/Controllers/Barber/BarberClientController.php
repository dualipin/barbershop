<?php

namespace App\Http\Controllers\Barber;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Client;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BarberClientController extends Controller
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function index(Request $request): Response
    {
        $barber = $request->user()->barber()->firstOrFail();
        $search = trim((string) $request->query('search', ''));

        $clients = Client::query()
            ->whereHas('appointments', fn ($q) => $q->where('barber_id', $barber->id))
            ->when($search !== '', function ($q) use ($search): void {
                $like = '%'.mb_strtolower($search).'%';
                $q->where(function ($sq) use ($like, $search): void {
                    $sq->whereRaw('LOWER(name) LIKE ?', [$like])
                        ->orWhere('phone', 'LIKE', "%{$search}%");
                });
            })
            ->with([
                'appointments' => fn ($q) => $q
                    ->where('barber_id', $barber->id)
                    ->with('service:id,name')
                    ->orderByDesc('starts_at')
                    ->limit(5),
            ])
            ->withCount([
                'appointments as visits_with_me_count' => fn ($q) => $q->where('barber_id', $barber->id),
            ])
            ->orderBy('name')
            ->get()
            ->map(static fn (Client $client): array => [
                'id' => $client->id,
                'name' => $client->name,
                'phone' => $client->phone,
                'notes' => $client->notes,
                'visits_count' => (int) $client->getAttribute('visits_with_me_count'),
                'recent_appointments' => $client->appointments->map(static fn (Appointment $a): array => [
                    'id' => $a->id,
                    'service_name' => $a->service->name ?? 'Servicio',
                    'date' => $a->starts_at->format('d/m/Y H:i'),
                    'status_label' => $a->status->label(),
                ])->values()->all(),
            ])
            ->values();

        return Inertia::render('barber/clients', [
            'clients' => $clients,
            'search' => $search,
        ]);
    }

    public function updateNotes(Request $request, Client $client): RedirectResponse
    {
        $barber = $request->user()->barber()->firstOrFail();

        $hasRelation = Appointment::query()
            ->where('barber_id', $barber->id)
            ->where('client_id', $client->id)
            ->exists();

        if (! $hasRelation) {
            abort(403, 'Solo puedes editar notas de clientes que has atendido.');
        }

        $validated = $request->validate([
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $oldNotes = $client->notes;
        $client->update([
            'notes' => filled($validated['notes'] ?? null) ? trim((string) $validated['notes']) : null,
        ]);

        $this->auditLog->record(
            action: 'client.notes_updated',
            description: "El barbero {$request->user()->name} actualizó notas de estilo del cliente {$client->name}.",
            auditable: $client,
            oldValues: ['notes' => $oldNotes],
            newValues: ['notes' => $client->notes],
            actor: $request->user(),
        );

        return back()->with('success', 'Notas del cliente guardadas.');
    }
}
