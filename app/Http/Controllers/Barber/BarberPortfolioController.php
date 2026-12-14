<?php

namespace App\Http\Controllers\Barber;

use App\Http\Controllers\Controller;
use App\Models\PortfolioPhoto;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BarberPortfolioController extends Controller
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function index(Request $request): Response
    {
        $barber = $request->user()->barber()
            ->with(['services' => fn ($q) => $q->where('is_active', true)->orderBy('display_order')])
            ->firstOrFail();

        $photos = PortfolioPhoto::query()
            ->where('barber_id', $barber->id)
            ->with('service:id,name')
            ->latest('id')
            ->get()
            ->map(static fn (PortfolioPhoto $p): array => [
                'id' => $p->id,
                'photo_path' => $p->photo_path,
                'title' => $p->title,
                'service_id' => $p->service_id,
                'service_name' => $p->service->name ?? 'Servicio',
                'is_visible' => $p->is_visible,
                'created_at' => $p->created_at?->format('d/m/Y H:i'),
            ])
            ->values();

        return Inertia::render('barber/portfolio', [
            'photos' => $photos,
            'services' => $barber->services->map(static fn ($s): array => [
                'id' => $s->id,
                'name' => $s->name,
            ])->values(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $barber = $request->user()->barber()->with('services:id')->firstOrFail();

        $validated = $request->validate([
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'title' => ['nullable', 'string', 'max:120'],
            'photo' => ['required', 'image', 'max:4096'],
        ]);

        $serviceId = (int) $validated['service_id'];
        if (! $barber->services->contains('id', $serviceId)) {
            return back()->with('error', 'Solo puedes vincular fotos a servicios que tú realizas.');
        }

        $path = '/storage/'.$request->file('photo')->store('portfolio', 'public');

        $photo = PortfolioPhoto::create([
            'barber_id' => $barber->id,
            'service_id' => $serviceId,
            'uploaded_by_user_id' => $request->user()->id,
            'photo_path' => $path,
            'title' => filled($validated['title'] ?? null) ? trim((string) $validated['title']) : null,
            'is_visible' => true,
        ]);

        $this->auditLog->record(
            action: 'barber.portfolio_uploaded',
            description: "El barbero {$request->user()->name} publicó un trabajo en la galería (#{$photo->id}).",
            auditable: $photo,
            newValues: ['service_id' => $serviceId, 'title' => $photo->title],
            actor: $request->user(),
        );

        return back()->with('success', 'Fotografía publicada en la galería pública.');
    }

    public function destroy(Request $request, PortfolioPhoto $portfolioPhoto): RedirectResponse
    {
        $barber = $request->user()->barber()->firstOrFail();

        if ($portfolioPhoto->barber_id !== $barber->id) {
            abort(403);
        }

        $this->auditLog->record(
            action: 'barber.portfolio_deleted',
            description: "El barbero {$request->user()->name} eliminó su foto #{$portfolioPhoto->id}.",
            auditable: $portfolioPhoto,
            actor: $request->user(),
        );

        $portfolioPhoto->delete();

        return back()->with('success', 'Fotografía eliminada.');
    }
}
