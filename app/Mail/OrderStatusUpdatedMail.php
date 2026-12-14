<?php

namespace App\Mail;

use App\Models\Order;
use App\Services\SettingsService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OrderStatusUpdatedMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly Order $order,
    ) {}

    public function envelope(): Envelope
    {
        $businessName = (string) app(SettingsService::class)->get('business.name', 'Barbería Jadhi');

        return new Envelope(
            subject: "Actualización de tu pedido {$this->order->order_number} — {$businessName}",
        );
    }

    public function content(): Content
    {
        $this->order->loadMissing(['client', 'items', 'shippingZone']);
        $settings = app(SettingsService::class);

        return new Content(
            view: 'emails.order-status-updated',
            with: [
                'businessName' => (string) $settings->get('business.name', 'Barbería Jadhi'),
                'businessPhone' => (string) $settings->get('business.phone', '9361033091'),
                'address' => (string) $settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
                'order' => $this->order,
                'statusLabel' => $this->order->status->label(),
                'actionUrl' => url('/cliente/tienda?tab=pedidos'),
            ],
        );
    }
}
