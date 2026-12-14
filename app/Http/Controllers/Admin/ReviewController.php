<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\Review;
use App\Services\ReviewService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ReviewController extends Controller
{
    public function __construct(
        private readonly ReviewService $reviewService,
    ) {}

    public function index(Request $request): Response
    {
        $barberFilter = $request->integer('barber_id') ?: null;

        $reviews = Review::query()
            ->when($barberFilter !== null, fn ($q) => $q->where('barber_id', $barberFilter))
            ->with(['client:id,name', 'barber.user:id,name', 'saleItem:id,item_name', 'appointment.service:id,name'])
            ->latest('id')
            ->get()
            ->map(static fn (Review $r): array => [
                'id' => $r->id,
                'client_name' => $r->client->name ?? 'Cliente',
                'barber_id' => $r->barber_id,
                'barber_name' => $r->barber->user->name ?? 'Barbero',
                'service_name' => $r->saleItem->item_name ?? $r->appointment?->service->name ?? 'Servicio',
                'rating' => $r->rating,
                'comment' => $r->comment,
                'admin_reply' => $r->admin_reply,
                'admin_replied_at' => $r->admin_replied_at?->format('d/m/Y H:i'),
                'is_visible' => $r->is_visible,
                'created_at' => $r->created_at?->format('d/m/Y H:i'),
            ])
            ->values();

        $avgRating = Review::query()->where('is_visible', true)->avg('rating');
        $totalCount = Review::query()->count();

        $barbers = Barber::query()
            ->with('user:id,name')
            ->orderBy('display_order')
            ->get()
            ->map(static fn (Barber $b): array => [
                'id' => $b->id,
                'name' => $b->user->name ?? 'Barbero',
            ])
            ->values();

        return Inertia::render('admin/reviews', [
            'reviews' => $reviews,
            'barbers' => $barbers,
            'selectedBarberId' => $barberFilter,
            'overallAverage' => $avgRating !== null ? round((float) $avgRating, 1) : null,
            'totalCount' => $totalCount,
        ]);
    }

    public function reply(Request $request, Review $review): RedirectResponse
    {
        $validated = $request->validate([
            'admin_reply' => ['required', 'string', 'max:1000'],
        ]);

        $this->reviewService->reply($review, $validated['admin_reply'], $request->user());

        return back()->with('success', 'Respuesta pública guardada.');
    }

    public function toggleVisibility(Request $request, Review $review): RedirectResponse
    {
        $updated = $this->reviewService->toggleVisibility($review, $request->user());

        return back()->with('success', $updated->is_visible ? 'Reseña visible.' : 'Reseña ocultada.');
    }

    public function destroy(Request $request, Review $review): RedirectResponse
    {
        $this->reviewService->delete($review, $request->user());

        return back()->with('success', 'Reseña eliminada.');
    }
}
