<?php

namespace App\Http\Controllers\Admin;

use App\Enums\BarberStatus;
use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\PortfolioPhoto;
use App\Models\Service;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class GalleryController extends Controller
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function index(): Response
    {
        $photos = PortfolioPhoto::query()
            ->with(['barber.user:id,name', 'service:id,name', 'uploadedBy:id,name'])
            ->latest('id')
            ->get()
            ->map(static fn (PortfolioPhoto $p): array => [
                'id' => $p->id,
                'photo_path' => $p->photo_path,
                'title' => $p->title,
                'barber_id' => $p->barber_id,
                'barber_name' => $p->barber->user->name ?? 'Barbero',
                'service_id' => $p->service_id,
                'service_name' => $p->service->name ?? 'Servicio',
                'uploaded_by' => $p->uploadedBy->name ?? 'Usuario',
                'is_visible' => $p->is_visible,
                'created_at' => $p->created_at?->format('d/m/Y H:i'),
            ])
            ->values();

        $barbers = Barber::query()
            ->where('status', '!=', BarberStatus::Inactive->value)
            ->with(['user:id,name,avatar_path', 'services:id,name'])
            ->orderBy('display_order')
            ->get()
            ->map(static fn (Barber $b): array => [
                'id' => $b->id,
                'name' => $b->user->name ?? 'Barbero',
                'avatar_path' => $b->user?->avatar_path,
                'service_ids' => $b->services->pluck('id')->values()->all(),
            ])
            ->values();

        $services = Service::query()
            ->where('is_active', true)
            ->orderBy('display_order')
            ->get(['id', 'name']);

        return Inertia::render('admin/gallery', [
            'photos' => $photos,
            'barbers' => $barbers,
            'services' => $services,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'barber_id' => ['required', 'integer', 'exists:barbers,id'],
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'title' => ['nullable', 'string', 'max:120'],
            'photo' => ['required', 'image', 'max:4096'],
        ]);

        $path = '/storage/'.$request->file('photo')->store('portfolio', 'public');

        $photo = PortfolioPhoto::create([
            'barber_id' => (int) $validated['barber_id'],
            'service_id' => (int) $validated['service_id'],
            'uploaded_by_user_id' => $request->user()->id,
            'photo_path' => $path,
            'title' => filled($validated['title'] ?? null) ? trim((string) $validated['title']) : null,
            'is_visible' => true,
        ]);

        $this->auditLog->record(
            action: 'gallery.photo_uploaded',
            description: "Foto de portafolio subida por el administrador (#{$photo->id}).",
            auditable: $photo,
            newValues: ['barber_id' => $photo->barber_id, 'service_id' => $photo->service_id],
            actor: $request->user(),
        );

        return back()->with('success', 'Fotografía publicada en la galería.');
    }

    public function toggleVisibility(Request $request, PortfolioPhoto $portfolioPhoto): RedirectResponse
    {
        $old = $portfolioPhoto->is_visible;
        $portfolioPhoto->forceFill(['is_visible' => ! $old])->save();

        $this->auditLog->record(
            action: 'gallery.visibility_toggled',
            description: "Foto de galería #{$portfolioPhoto->id} ".($portfolioPhoto->is_visible ? 'mostrada' : 'ocultada').'.',
            auditable: $portfolioPhoto,
            oldValues: ['is_visible' => $old],
            newValues: ['is_visible' => $portfolioPhoto->is_visible],
            actor: $request->user(),
        );

        return back()->with('success', $portfolioPhoto->is_visible ? 'Foto visible en el sitio.' : 'Foto ocultada del sitio.');
    }

    public function destroy(Request $request, PortfolioPhoto $portfolioPhoto): RedirectResponse
    {
        $this->auditLog->record(
            action: 'gallery.photo_deleted',
            description: "Foto de galería #{$portfolioPhoto->id} eliminada.",
            auditable: $portfolioPhoto,
            oldValues: ['photo_path' => $portfolioPhoto->photo_path, 'barber_id' => $portfolioPhoto->barber_id],
            actor: $request->user(),
        );

        $portfolioPhoto->delete();

        return back()->with('success', 'Fotografía eliminada de la galería.');
    }

    public function updateBarberAvatar(Request $request, Barber $barber): RedirectResponse
    {
        $request->validate([
            'avatar' => ['required', 'image', 'max:2048'],
        ]);

        $path = '/storage/'.$request->file('avatar')->store('barbers', 'public');
        $oldPath = $barber->user?->avatar_path;

        $barber->user?->forceFill(['avatar_path' => $path])->save();

        $this->auditLog->record(
            action: 'gallery.barber_avatar_updated',
            description: "Foto de perfil de {$barber->user?->name} actualizada.",
            auditable: $barber,
            oldValues: ['avatar_path' => $oldPath],
            newValues: ['avatar_path' => $path],
            actor: $request->user(),
        );

        return back()->with('success', 'Foto de perfil del barbero actualizada.');
    }
}
