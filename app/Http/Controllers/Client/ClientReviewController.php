<?php

namespace App\Http\Controllers\Client;

use App\Enums\AppointmentStatus;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Review;
use App\Models\SaleItem;
use App\Services\ReviewService;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ClientReviewController extends Controller
{
    public function __construct(
        private readonly ReviewService $reviewService,
    ) {}

    public function create(Request $request): Response|RedirectResponse
    {
        $client = $request->user()->client;
        if (! $client) {
            return redirect()->route('client.dashboard');
        }

        $saleItemId = $request->integer('sale_item_id') ?: null;
        $appointmentId = $request->integer('appointment_id') ?: null;
        $preselectedRating = $request->integer('rating') ?: null;
        if ($preselectedRating !== null && ($preselectedRating < 1 || $preselectedRating > 5)) {
            $preselectedRating = null;
        }

        $serviceName = null;
        $barberName = null;
        $alreadyReviewed = false;

        if ($saleItemId !== null) {
            $saleItem = SaleItem::query()
                ->with(['sale', 'barber.user:id,name'])
                ->where('item_type', SaleItemType::Service)
                ->find($saleItemId);

            if ($saleItem === null || $saleItem->sale->client_id !== $client->id || $saleItem->sale->status !== SaleStatus::Paid) {
                return redirect()->route('client.appointments')->with('error', 'No se encontró el servicio a calificar.');
            }

            $serviceName = $saleItem->item_name;
            $barberName = $saleItem->barber?->user->name ?? 'Barbero';
            $appointmentId = $appointmentId ?? $saleItem->sale->appointment_id;
            $alreadyReviewed = Review::withTrashed()
                ->where('sale_item_id', $saleItem->id)
                ->when($appointmentId !== null, fn ($q) => $q->orWhere('appointment_id', $appointmentId))
                ->exists();
        } elseif ($appointmentId !== null) {
            $appointment = Appointment::query()
                ->with(['service:id,name', 'barber.user:id,name', 'sale.items'])
                ->find($appointmentId);

            if ($appointment === null || $appointment->client_id !== $client->id || $appointment->status !== AppointmentStatus::Completed) {
                return redirect()->route('client.appointments')->with('error', 'Solo puedes calificar citas completadas.');
            }

            $serviceName = $appointment->service->name ?? 'Servicio';
            $barberName = $appointment->barber->user->name ?? 'Barbero';
            $saleItem = $appointment->sale?->items->first(static fn (SaleItem $i): bool => $i->item_type === SaleItemType::Service);
            $saleItemId = $saleItem?->id;
            $alreadyReviewed = Review::withTrashed()
                ->where('appointment_id', $appointment->id)
                ->when($saleItemId !== null, fn ($q) => $q->orWhere('sale_item_id', $saleItemId))
                ->exists();
        } else {
            return redirect()->route('client.appointments');
        }

        return Inertia::render('client/review-create', [
            'saleItemId' => $saleItemId,
            'appointmentId' => $appointmentId,
            'serviceName' => $serviceName,
            'barberName' => $barberName,
            'preselectedRating' => $preselectedRating,
            'alreadyReviewed' => $alreadyReviewed,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $client = $request->user()->client;
        if (! $client) {
            return back()->with('error', 'Completa tu perfil antes de calificar.');
        }

        $validated = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:1000'],
            'sale_item_id' => ['nullable', 'integer', 'exists:sale_items,id'],
            'appointment_id' => ['nullable', 'integer', 'exists:appointments,id'],
        ]);

        try {
            $this->reviewService->submitReview($client, $validated, $request->user());
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return redirect()->route('client.appointments')->with('success', '¡Gracias por tu calificación!');
    }
}
