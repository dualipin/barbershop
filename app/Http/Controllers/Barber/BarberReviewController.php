<?php

namespace App\Http\Controllers\Barber;

use App\Http\Controllers\Controller;
use App\Models\Review;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BarberReviewController extends Controller
{
    public function index(Request $request): Response
    {
        $barber = $request->user()->barber()->firstOrFail();

        $reviews = Review::query()
            ->where('barber_id', $barber->id)
            ->where('is_visible', true)
            ->with(['client:id,name', 'saleItem:id,item_name', 'appointment.service:id,name'])
            ->latest('id')
            ->get()
            ->map(static fn (Review $r): array => [
                'id' => $r->id,
                'client_name' => $r->client->name ?? 'Cliente',
                'service_name' => $r->saleItem->item_name ?? $r->appointment?->service->name ?? 'Servicio',
                'rating' => $r->rating,
                'comment' => $r->comment,
                'admin_reply' => $r->admin_reply,
                'created_at' => $r->created_at?->format('d/m/Y'),
            ])
            ->values();

        $avg = Review::query()
            ->where('barber_id', $barber->id)
            ->where('is_visible', true)
            ->avg('rating');

        return Inertia::render('barber/reviews', [
            'reviews' => $reviews,
            'averageRating' => $avg !== null ? round((float) $avg, 1) : null,
            'totalReviews' => $reviews->count(),
        ]);
    }
}
