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

class AppointmentBookedMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly Appointment $appointment,
        public readonly string $recipientRole = 'client',
    ) {}

    public function envelope(): Envelope
    {
        $businessName = (string) app(SettingsService::class)->get('business.name', 'Barbería Jadhi');
        $subject = $this->recipientRole === 'barber'
            ? "Nueva cita asignada — {$businessName}"
            : "Cita confirmada — {$businessName}";

        return new Envelope(subject: $subject);
    }

    public function content(): Content
    {
        $this->appointment->loadMissing(['service', 'barber.user', 'client']);
        $settings = app(SettingsService::class);
        $calendar = app(CalendarLinkService::class);

        return new Content(
            view: 'emails.appointment-booked',
            with: [
                'businessName' => (string) $settings->get('business.name', 'Barbería Jadhi'),
                'businessPhone' => (string) $settings->get('business.phone', '9361033091'),
                'address' => (string) $settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
                'toleranceMinutes' => (int) $settings->get('booking.tolerance_minutes', 15),
                'serviceName' => $this->appointment->service->name ?? 'Servicio',
                'barberName' => $this->appointment->barber->user->name ?? 'Barbero',
                'dateTimeLabel' => $this->appointment->starts_at->translatedFormat('l d/m/Y H:i'),
                'quotedPrice' => number_format((float) $this->appointment->quoted_price, 2),
                'attendeeLabel' => $this->appointment->guest_name
                    ? $this->appointment->attendeeDisplayForBarber()
                    : null,
                'googleCalendarUrl' => $calendar->googleCalendarUrl($this->appointment),
            ],
        );
    }

    /**
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        $ics = app(CalendarLinkService::class)->generateIcs($this->appointment);

        return [
            Attachment::fromData(static fn (): string => $ics, 'cita-barberia-jadhi.ics')
                ->withMime('text/calendar; charset=utf-8'),
        ];
    }
}
