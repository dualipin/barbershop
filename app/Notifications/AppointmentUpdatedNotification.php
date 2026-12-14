<?php

namespace App\Notifications;

use App\Mail\AppointmentUpdatedMail;
use App\Models\Appointment;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

class AppointmentUpdatedNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly Appointment $appointment,
        public readonly string $eventType,
        public readonly string $recipientRole = 'client',
    ) {}

    /**
     * @return array<int, string>
     */
    public function via(object $notifiable): array
    {
        $channels = ['database'];

        if ($this->recipientRole !== 'admin' && $notifiable instanceof User && filled($notifiable->email)) {
            $channels[] = 'mail';
        }

        return $channels;
    }

    public function toMail(object $notifiable): AppointmentUpdatedMail
    {
        $copy = $this->buildCopy();

        return (new AppointmentUpdatedMail(
            appointment: $this->appointment,
            subjectLine: $copy['title'],
            heading: $copy['title'],
            bodyMessage: $copy['message'],
            actionUrl: $copy['action_url'] ? url($copy['action_url']) : null,
            actionLabel: $copy['action_label'],
            includeCalendar: $copy['include_calendar'],
        ))->to($notifiable instanceof User ? (string) $notifiable->email : '');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $copy = $this->buildCopy();

        return [
            'category' => 'appointment_'.$this->eventType,
            'appointment_id' => $this->appointment->id,
            'title' => $copy['title'],
            'message' => $copy['message'],
            'action_url' => $copy['action_url'],
            'action_label' => $copy['action_label'],
        ];
    }

    /**
     * @return array{title: string, message: string, action_url: string|null, action_label: string|null, include_calendar: bool}
     */
    private function buildCopy(): array
    {
        $this->appointment->loadMissing(['service:id,name', 'barber.user:id,name', 'client:id,name']);

        $serviceName = $this->appointment->service->name ?? 'Servicio';
        $barberName = $this->appointment->barber->user->name ?? 'Barbero';
        $dayLabel = $this->appointment->starts_at->translatedFormat('l d/m');
        $timeLabel = $this->appointment->starts_at->format('H:i');
        $attendee = $this->appointment->attendeeDisplayForBarber();

        if ($this->recipientRole === 'client') {
            return match ($this->eventType) {
                'reassigned' => [
                    'title' => 'Cambio de barbero en tu cita',
                    'message' => "Tu cita del {$dayLabel} a las {$timeLabel} sigue en pie, ahora te atenderá {$barberName}.",
                    'action_url' => '/cliente/citas',
                    'action_label' => 'Ver o cambiar horario',
                    'include_calendar' => true,
                ],
                'reassigned_moved' => [
                    'title' => 'Ajuste de horario en tu cita',
                    'message' => "Por ausencia de tu barbero, movimos tu cita al horario disponible más cercano del mismo día: {$dayLabel} a las {$timeLabel} con {$barberName}.",
                    'action_url' => '/cliente/citas',
                    'action_label' => 'Ver o elegir otro horario',
                    'include_calendar' => true,
                ],
                'cancelled_absence' => [
                    'title' => 'Tu cita fue cancelada por ausencia',
                    'message' => "Tu barbero no podrá asistir y el día está completo. Elige otro día con tu corte ({$serviceName}) ya preseleccionado.",
                    'action_url' => "/reservar?servicio={$this->appointment->service_id}",
                    'action_label' => 'Elegir otro día',
                    'include_calendar' => false,
                ],
                'cancelled' => [
                    'title' => 'Cita cancelada',
                    'message' => "Tu cita de {$serviceName} del {$dayLabel} a las {$timeLabel} fue cancelada.",
                    'action_url' => "/reservar?servicio={$this->appointment->service_id}",
                    'action_label' => 'Reservar de nuevo',
                    'include_calendar' => false,
                ],
                default => [
                    'title' => 'Cita reprogramada',
                    'message' => "Tu cita de {$serviceName} quedó reprogramada para el {$dayLabel} a las {$timeLabel} con {$barberName}.",
                    'action_url' => '/cliente/citas',
                    'action_label' => 'Ver mis citas',
                    'include_calendar' => true,
                ],
            };
        }

        if ($this->recipientRole === 'barber') {
            return match ($this->eventType) {
                'unassigned' => [
                    'title' => 'Cita reasignada a otro barbero',
                    'message' => "La cita de {$attendee} ({$serviceName}) del {$dayLabel} a las {$timeLabel} salió de tu agenda.",
                    'action_url' => '/barbero/agenda',
                    'action_label' => 'Ver mi agenda',
                    'include_calendar' => false,
                ],
                'assigned_from_absence' => [
                    'title' => 'Cita reasignada a tu agenda',
                    'message' => "Se te asignó la cita de {$attendee} ({$serviceName}) para el {$dayLabel} a las {$timeLabel}.",
                    'action_url' => '/barbero/agenda',
                    'action_label' => 'Ver mi agenda',
                    'include_calendar' => true,
                ],
                'cancelled' => [
                    'title' => 'Cita cancelada',
                    'message' => "Se canceló la cita de {$attendee} ({$serviceName}) del {$dayLabel} a las {$timeLabel}.",
                    'action_url' => '/barbero/agenda',
                    'action_label' => 'Ver mi agenda',
                    'include_calendar' => false,
                ],
                default => [
                    'title' => 'Cita reprogramada',
                    'message' => "La cita de {$attendee} ({$serviceName}) cambió al {$dayLabel} a las {$timeLabel}.",
                    'action_url' => '/barbero/agenda',
                    'action_label' => 'Ver mi agenda',
                    'include_calendar' => true,
                ],
            };
        }

        return [
            'title' => $this->eventType === 'cancelled' ? 'Cita cancelada' : 'Cita actualizada',
            'message' => "Cita #{$this->appointment->id} ({$attendee} · {$serviceName}) — {$dayLabel} {$timeLabel} con {$barberName}.",
            'action_url' => '/admin/agenda',
            'action_label' => 'Ver agenda',
            'include_calendar' => false,
        ];
    }
}
