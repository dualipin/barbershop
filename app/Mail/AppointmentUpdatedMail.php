<?php

namespace App\Mail;

use App\Models\Appointment;
use App\Services\CalendarLinkService;
use App\Services\SettingsService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class AppointmentUpdatedMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly Appointment $appointment,
        public readonly string $subjectLine,
        public readonly string $heading,
        public readonly string $bodyMessage,
        public readonly ?string $actionUrl = null,
        public readonly ?string $actionLabel = null,
        public readonly bool $includeCalendar = true,
    ) {}

    public function envelope(): Envelope
    {
        $businessName = (string) app(SettingsService::class)->get('business.name', 'Barbería Jadhi');

        return new Envelope(subject: "{$this->subjectLine} — {$businessName}");
    }

    public function content(): Content
    {
        $this->appointment->loadMissing(['service', 'barber.user']);
        $settings = app(SettingsService::class);
        $calendar = app(CalendarLinkService::class);

        return new Content(
            view: 'emails.appointment-updated',
            with: [
                'businessName' => (string) $settings->get('business.name', 'Barbería Jadhi'),
                'businessPhone' => (string) $settings->get('business.phone', '9361033091'),
                'address' => (string) $settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
                'serviceName' => $this->appointment->service->name ?? 'Servicio',
                'barberName' => $this->appointment->barber->user->name ?? 'Barbero',
                'dateTimeLabel' => $this->appointment->starts_at->translatedFormat('l d/m/Y H:i'),
                'googleCalendarUrl' => $this->includeCalendar ? $calendar->googleCalendarUrl($this->appointment) : null,
            ],
        );
    }

    /**
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        if (! $this->includeCalendar) {
            return [];
        }

        $ics = app(CalendarLinkService::class)->generateIcs($this->appointment);

        return [
            Attachment::fromData(static fn (): string => $ics, 'cita-barberia-jadhi.ics')
                ->withMime('text/calendar; charset=utf-8'),
        ];
    }
}
