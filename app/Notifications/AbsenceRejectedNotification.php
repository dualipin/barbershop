<?php

namespace App\Notifications;

use App\Models\ScheduleBlock;
use Illuminate\Notifications\Notification;

class AbsenceRejectedNotification extends Notification
{
    public function __construct(
        public readonly ScheduleBlock $block,
        public readonly ?string $reason = null,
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
        return [
            'category' => 'absence_rejected',
            'schedule_block_id' => $this->block->id,
            'title' => 'Aviso de ausencia no aprobado',
            'message' => 'El administrador revisó tu solicitud de ausencia del '
                .$this->block->starts_at->format('d/m/Y')
                .($this->reason ? ". Motivo: {$this->reason}" : '.'),
            'action_url' => '/barbero/ausencias',
        ];
    }
}
