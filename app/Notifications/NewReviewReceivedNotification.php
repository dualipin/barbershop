<?php

namespace App\Notifications;

use App\Models\Review;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class NewReviewReceivedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly Review $review,
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $this->review->loadMissing(['client:id,name', 'barber.user:id,name']);
        $clientName = $this->review->client?->name ?? 'Cliente';
        $barberName = $this->review->barber?->user?->name ?? 'Barbero';

        return [
            'category' => 'new_review',
            'review_id' => $this->review->id,
            'title' => "Nueva reseña ({$this->review->rating} ★) para {$barberName}",
            'message' => "{$clientName} calificó con {$this->review->rating} estrellas".($this->review->comment ? ": \"{$this->review->comment}\"" : '.'),
            'action_url' => '/admin/resenas',
        ];
    }
}
