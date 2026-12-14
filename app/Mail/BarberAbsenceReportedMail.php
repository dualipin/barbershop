<?php

namespace App\Mail;

use App\Services\SettingsService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class BarberAbsenceReportedMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $barberName,
        public readonly string $periodLabel,
        public readonly int $affectedCount,
        public readonly ?string $reason,
        public readonly string $reviewUrl,
    ) {}

    public function envelope(): Envelope
    {
        $businessName = (string) app(SettingsService::class)->get('business.name', 'Barbería Jadhi');

        return new Envelope(subject: "Aviso de ausencia de {$this->barberName} — {$businessName}");
    }

    public function content(): Content
    {
        $settings = app(SettingsService::class);

        return new Content(
            view: 'emails.barber-absence-reported',
            with: [
                'businessName' => (string) $settings->get('business.name', 'Barbería Jadhi'),
            ],
        );
    }
}
