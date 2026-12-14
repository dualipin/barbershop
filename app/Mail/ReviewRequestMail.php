<?php

namespace App\Mail;

use App\Services\SettingsService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ReviewRequestMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $clientName,
        public readonly string $barberName,
        public readonly string $serviceName,
        public readonly ?int $saleItemId = null,
        public readonly ?int $appointmentId = null,
    ) {}

    public function envelope(): Envelope
    {
        $businessName = (string) app(SettingsService::class)->get('business.name', 'Barbería Jadhi');

        return new Envelope(
            subject: "¿Cómo te fue con {$this->barberName}? — {$businessName}",
        );
    }

    public function content(): Content
    {
        $settings = app(SettingsService::class);
        $query = array_filter([
            'sale_item_id' => $this->saleItemId,
            'appointment_id' => $this->appointmentId,
        ], static fn ($v): bool => $v !== null);

        $baseUrl = url('/cliente/calificar').'?'.http_build_query($query);

        return new Content(
            view: 'emails.review-request',
            with: [
                'businessName' => (string) $settings->get('business.name', 'Barbería Jadhi'),
                'businessPhone' => (string) $settings->get('business.phone', '9361033091'),
                'address' => (string) $settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
                'clientName' => $this->clientName,
                'barberName' => $this->barberName,
                'serviceName' => $this->serviceName,
                'baseUrl' => $baseUrl,
            ],
        );
    }
}
