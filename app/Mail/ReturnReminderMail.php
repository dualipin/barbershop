<?php

namespace App\Mail;

use App\Services\SettingsService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ReturnReminderMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $clientName,
        public readonly string $serviceName,
        public readonly string $barberName,
        public readonly int $daysSinceLastVisit,
        public readonly int $serviceId,
        public readonly int $barberId,
    ) {}

    public function envelope(): Envelope
    {
        $businessName = (string) app(SettingsService::class)->get('business.name', 'Barbería Jadhi');

        return new Envelope(
            subject: "¿Ya toca tu próximo {$this->serviceName}? — {$businessName}",
        );
    }

    public function content(): Content
    {
        $settings = app(SettingsService::class);

        return new Content(
            view: 'emails.return-reminder',
            with: [
                'businessName' => (string) $settings->get('business.name', 'Barbería Jadhi'),
                'businessPhone' => (string) $settings->get('business.phone', '9361033091'),
                'address' => (string) $settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
                'clientName' => $this->clientName,
                'serviceName' => $this->serviceName,
                'barberName' => $this->barberName,
                'daysSinceLastVisit' => $this->daysSinceLastVisit,
                'bookingUrl' => url("/reservar?servicio={$this->serviceId}&barbero={$this->barberId}"),
            ],
        );
    }
}
