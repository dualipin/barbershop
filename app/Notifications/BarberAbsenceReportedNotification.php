<?php

namespace App\Notifications;

use App\Mail\BarberAbsenceReportedMail;
use App\Models\ScheduleBlock;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class BarberAbsenceReportedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly ScheduleBlock $block,
        public readonly int $affectedCount,
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        $channels = ['database'];

        if ($notifiable instanceof User && filled($notifiable->email)) {
            $channels[] = 'mail';
        }

        return $channels;
    }

    public function toMail(object $notifiable): BarberAbsenceReportedMail
    {
        $this->block->loadMissing('barber.user:id,name');
        $barberName = $this->block->barber?->user->name ?? 'Barbero';
        $periodLabel = $this->block->starts_at->format('d/m/Y')
            .($this->block->ends_at ? ' – '.$this->block->ends_at->format('d/m/Y') : ' (indefinido)');

        return (new BarberAbsenceReportedMail(
            barberName: $barberName,
            periodLabel: $periodLabel,
            affectedCount: $this->affectedCount,
            reason: $this->block->reason,
            reviewUrl: url("/admin/ausencias/{$this->block->id}"),
        ))->to($notifiable instanceof User ? (string) $notifiable->email : '');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $this->block->loadMissing('barber.user:id,name');
        $barberName = $this->block->barber?->user->name ?? 'Barbero';
        $periodLabel = $this->block->starts_at->format('d/m/Y')
            .($this->block->ends_at ? ' al '.$this->block->ends_at->format('d/m/Y') : '');

        return [
            'category' => 'barber_absence_reported',
            'schedule_block_id' => $this->block->id,
            'title' => "Aviso de ausencia: {$barberName}",
            'message' => "{$barberName} reportó ausencia ({$periodLabel}) con {$this->affectedCount} cita(s) comprometida(s).",
            'action_url' => "/admin/ausencias/{$this->block->id}",
            'action_label' => 'Reasignar citas',
        ];
    }
}
