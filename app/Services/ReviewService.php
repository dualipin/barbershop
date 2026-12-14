<?php

namespace App\Services;

use App\Enums\AppointmentStatus;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Enums\UserRole;
use App\Models\Appointment;
use App\Models\Client;
use App\Models\Review;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\User;
use App\Notifications\NewReviewReceivedNotification;
use App\Notifications\ReviewRequestNotification;
use Carbon\CarbonImmutable;
use DomainException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

class ReviewService
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function requestReviewForSale(Sale $sale): void
    {
        $sale->loadMissing(['client.user', 'items.barber.user', 'appointment']);

        if ($sale->status !== SaleStatus::Paid || $sale->client?->user === null) {
            return;
        }

        $now = CarbonImmutable::now();

        foreach ($sale->items as $item) {
            if ($item->item_type !== SaleItemType::Service || $item->review_requested_at !== null) {
                continue;
            }

            $alreadyReviewed = Review::query()
                ->where('sale_item_id', $item->id)
                ->when($sale->appointment_id !== null, fn ($q) => $q->orWhere('appointment_id', $sale->appointment_id))
                ->exists();

            if ($alreadyReviewed) {
                continue;
            }

            if ($sale->appointment !== null && $sale->appointment->review_requested_at !== null) {
                $item->forceFill(['review_requested_at' => $sale->appointment->review_requested_at])->save();

                continue;
            }

            $barberName = $item->barber?->user->name ?? 'tu barbero';

            $sale->client->user->notify(new ReviewRequestNotification(
                clientName: $sale->client->name,
                barberName: $barberName,
                serviceName: $item->item_name,
                saleItemId: $item->id,
                appointmentId: $sale->appointment_id,
            ));

            $item->forceFill(['review_requested_at' => $now])->save();

            if ($sale->appointment !== null) {
                $sale->appointment->forceFill(['review_requested_at' => $now])->save();
            }
        }
    }

    public function requestReviewForAppointment(Appointment $appointment): void
    {
        $appointment->loadMissing(['client.user', 'barber.user', 'service', 'sale.items']);

        if ($appointment->status !== AppointmentStatus::Completed || $appointment->client?->user === null) {
            return;
        }

        if ($appointment->review_requested_at !== null) {
            return;
        }

        $saleItem = $appointment->sale?->items
            ->first(static fn (SaleItem $i): bool => $i->item_type === SaleItemType::Service);

        $alreadyReviewed = Review::query()
            ->where('appointment_id', $appointment->id)
            ->when($saleItem !== null, fn ($q) => $q->orWhere('sale_item_id', $saleItem->id))
            ->exists();

        if ($alreadyReviewed) {
            return;
        }

        $now = CarbonImmutable::now();

        $appointment->client->user->notify(new ReviewRequestNotification(
            clientName: $appointment->client->name,
            barberName: $appointment->barber->user->name ?? 'tu barbero',
            serviceName: $appointment->service->name ?? 'Servicio',
            saleItemId: $saleItem?->id,
            appointmentId: $appointment->id,
        ));

        $appointment->forceFill(['review_requested_at' => $now])->save();
        if ($saleItem !== null) {
            $saleItem->forceFill(['review_requested_at' => $now])->save();
        }
    }

    /**
     * @param  array{rating: int, comment?: string|null, sale_item_id?: int|null, appointment_id?: int|null}  $payload
     */
    public function submitReview(Client $client, array $payload, User $actor): Review
    {
        $rating = (int) $payload['rating'];
        if ($rating < 1 || $rating > 5) {
            throw new DomainException('La calificación debe estar entre 1 y 5 estrellas.');
        }

        return DB::transaction(function () use ($client, $payload, $rating, $actor): Review {
            $saleItemId = isset($payload['sale_item_id']) ? (int) $payload['sale_item_id'] : null;
            $appointmentId = isset($payload['appointment_id']) ? (int) $payload['appointment_id'] : null;

            $saleItem = null;
            $appointment = null;
            $barberId = null;

            if ($saleItemId !== null && $saleItemId > 0) {
                $saleItem = SaleItem::query()
                    ->with('sale')
                    ->where('item_type', SaleItemType::Service)
                    ->findOrFail($saleItemId);

                $sale = $saleItem->sale;
                if ($sale === null || $sale->client_id !== $client->id || $sale->status !== SaleStatus::Paid) {
                    throw new DomainException('Solo puedes calificar servicios pagados de tu cuenta.');
                }

                $barberId = $saleItem->barber_id ?? $sale->barber_id;
                $appointmentId = $appointmentId ?? $sale->appointment_id;
            }

            if ($appointmentId !== null && $appointmentId > 0) {
                $appointment = Appointment::query()->with('sale.items')->findOrFail($appointmentId);
                if ($appointment->client_id !== $client->id || $appointment->status !== AppointmentStatus::Completed) {
                    throw new DomainException('Solo puedes calificar citas completadas de tu cuenta.');
                }

                $barberId = $barberId ?? $appointment->barber_id;
                if ($saleItem === null && $appointment->sale !== null) {
                    $saleItem = $appointment->sale->items
                        ->first(static fn (SaleItem $i): bool => $i->item_type === SaleItemType::Service);
                }
            }

            if ($saleItem === null && $appointment === null) {
                throw new DomainException('No se encontró el servicio completado a calificar.');
            }

            if ($barberId === null) {
                throw new DomainException('No se pudo identificar al barbero del servicio.');
            }

            $duplicate = Review::withTrashed()
                ->where(function ($q) use ($saleItem, $appointment): void {
                    if ($saleItem !== null) {
                        $q->where('sale_item_id', $saleItem->id);
                    }
                    if ($appointment !== null) {
                        $saleItem !== null
                            ? $q->orWhere('appointment_id', $appointment->id)
                            : $q->where('appointment_id', $appointment->id);
                    }
                })
                ->exists();

            if ($duplicate) {
                throw new DomainException('Ya registraste una reseña para este servicio.');
            }

            $review = Review::create([
                'client_id' => $client->id,
                'barber_id' => $barberId,
                'sale_item_id' => $saleItem?->id,
                'appointment_id' => $appointment?->id,
                'rating' => $rating,
                'comment' => filled($payload['comment'] ?? null) ? trim((string) $payload['comment']) : null,
                'is_visible' => true,
            ]);

            $this->auditLog->record(
                action: 'review.created',
                description: "Reseña de {$rating} ★ registrada por {$client->name}.",
                auditable: $review,
                newValues: ['rating' => $rating, 'barber_id' => $barberId, 'sale_item_id' => $saleItem?->id, 'appointment_id' => $appointment?->id],
                actor: $actor,
            );

            $admins = User::query()->where('role', UserRole::Admin)->where('is_active', true)->get();
            if ($admins->isNotEmpty()) {
                Notification::send($admins, new NewReviewReceivedNotification($review));
            }

            return $review;
        });
    }

    public function reply(Review $review, string $reply, User $admin): Review
    {
        $clean = trim($reply);
        $oldReply = $review->admin_reply;

        $review->forceFill([
            'admin_reply' => $clean !== '' ? $clean : null,
            'admin_replied_at' => $clean !== '' ? CarbonImmutable::now() : null,
        ])->save();

        $this->auditLog->record(
            action: 'review.replied',
            description: "El administrador respondió públicamente la reseña #{$review->id}.",
            auditable: $review,
            oldValues: ['admin_reply' => $oldReply],
            newValues: ['admin_reply' => $review->admin_reply],
            actor: $admin,
        );

        return $review;
    }

    public function toggleVisibility(Review $review, User $admin): Review
    {
        $old = $review->is_visible;
        $review->forceFill(['is_visible' => ! $old])->save();

        $this->auditLog->record(
            action: 'review.visibility_toggled',
            description: 'Reseña #'.$review->id.' '.($review->is_visible ? 'mostrada' : 'ocultada').' por el administrador.',
            auditable: $review,
            oldValues: ['is_visible' => $old],
            newValues: ['is_visible' => $review->is_visible],
            actor: $admin,
        );

        return $review;
    }

    public function delete(Review $review, User $admin): void
    {
        $this->auditLog->record(
            action: 'review.deleted',
            description: "Reseña #{$review->id} eliminada por moderación.",
            auditable: $review,
            oldValues: $review->only(['rating', 'comment', 'barber_id', 'client_id']),
            actor: $admin,
        );

        $review->delete();
    }
}
