<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Service;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ServiceController extends Controller
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function index(Request $request): Response
    {
        $serviceId = $request->integer('service_id') ?: null;
        $search = trim((string) $request->query('search', ''));

        $services = Service::query()
            ->when($serviceId !== null, fn ($q) => $q->where('id', $serviceId))
            ->when($search !== '', function ($q) use ($search): void {
                $like = '%'.mb_strtolower($search).'%';
                $q->where(function ($sq) use ($like): void {
                    $sq->whereRaw('LOWER(name) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(COALESCE(category, \'\')) LIKE ?', [$like]);
                });
            })
            ->orderBy('display_order')
            ->orderBy('id')
            ->get()
            ->map(static fn (Service $s): array => [
                'id' => $s->id,
                'name' => $s->name,
                'description' => $s->description,
                'category' => $s->category,
                'duration_minutes' => $s->duration_minutes,
                'appointment_price' => (float) $s->appointment_price,
                'walk_in_price' => (float) $s->walk_in_price,
                'suggested_return_days' => $s->suggested_return_days,
                'is_package' => $s->is_package,
                'is_active' => $s->is_active,
                'display_order' => $s->display_order,
            ])
            ->values();

        return Inertia::render('admin/services', [
            'services' => $services,
            'filters' => [
                'service_id' => $serviceId,
                'search' => $search,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'category' => ['nullable', 'string', 'max:80'],
            'duration_minutes' => ['required', 'integer', 'min:5', 'max:480'],
            'appointment_price' => ['required', 'numeric', 'min:0'],
            'walk_in_price' => ['required', 'numeric', 'min:0'],
            'suggested_return_days' => ['nullable', 'integer', 'min:1', 'max:365'],
            'is_package' => ['boolean'],
        ]);

        $service = Service::create([
            'name' => trim($validated['name']),
            'description' => filled($validated['description'] ?? null) ? trim((string) $validated['description']) : null,
            'category' => filled($validated['category'] ?? null) ? trim((string) $validated['category']) : 'Cortes',
            'duration_minutes' => (int) $validated['duration_minutes'],
            'appointment_price' => round((float) $validated['appointment_price'], 2),
            'walk_in_price' => round((float) $validated['walk_in_price'], 2),
            'suggested_return_days' => $validated['suggested_return_days'] ?? null,
            'is_package' => (bool) ($validated['is_package'] ?? false),
            'is_active' => true,
            'display_order' => ((int) Service::query()->max('display_order')) + 1,
        ]);

        $this->auditLog->record(
            action: 'service.created',
            description: "Se creó el servicio {$service->name}.",
            auditable: $service,
            newValues: [
                'name' => $service->name,
                'appointment_price' => (float) $service->appointment_price,
                'walk_in_price' => (float) $service->walk_in_price,
            ],
            actor: $request->user(),
        );

        return back()->with('success', "Servicio \"{$service->name}\" creado.");
    }

    public function update(Request $request, Service $service): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'category' => ['nullable', 'string', 'max:80'],
            'duration_minutes' => ['required', 'integer', 'min:5', 'max:480'],
            'appointment_price' => ['required', 'numeric', 'min:0'],
            'walk_in_price' => ['required', 'numeric', 'min:0'],
            'suggested_return_days' => ['nullable', 'integer', 'min:1', 'max:365'],
            'is_package' => ['boolean'],
        ]);

        $oldValues = [
            'name' => $service->name,
            'appointment_price' => (float) $service->appointment_price,
            'walk_in_price' => (float) $service->walk_in_price,
            'duration_minutes' => $service->duration_minutes,
        ];

        $service->update([
            'name' => trim($validated['name']),
            'description' => filled($validated['description'] ?? null) ? trim((string) $validated['description']) : null,
            'category' => filled($validated['category'] ?? null) ? trim((string) $validated['category']) : $service->category,
            'duration_minutes' => (int) $validated['duration_minutes'],
            'appointment_price' => round((float) $validated['appointment_price'], 2),
            'walk_in_price' => round((float) $validated['walk_in_price'], 2),
            'suggested_return_days' => $validated['suggested_return_days'] ?? null,
            'is_package' => (bool) ($validated['is_package'] ?? false),
        ]);

        $this->auditLog->record(
            action: 'service.updated',
            description: "Se actualizó el servicio {$service->name}.",
            auditable: $service,
            oldValues: $oldValues,
            newValues: [
                'name' => $service->name,
                'appointment_price' => (float) $service->appointment_price,
                'walk_in_price' => (float) $service->walk_in_price,
                'duration_minutes' => $service->duration_minutes,
            ],
            actor: $request->user(),
        );

        return back()->with('success', "Servicio \"{$service->name}\" actualizado.");
    }

    public function toggleActive(Request $request, Service $service): RedirectResponse
    {
        $oldActive = $service->is_active;
        $service->update(['is_active' => ! $oldActive]);

        $this->auditLog->record(
            action: 'service.toggled',
            description: ($service->is_active ? 'Se activó' : 'Se desactivó')." el servicio {$service->name}.",
            auditable: $service,
            oldValues: ['is_active' => $oldActive],
            newValues: ['is_active' => $service->is_active],
            actor: $request->user(),
        );

        return back()->with('success', $service->is_active ? 'Servicio activado.' : 'Servicio desactivado.');
    }
}
