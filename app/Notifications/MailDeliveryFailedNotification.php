<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class MailDeliveryFailedNotification extends Notification
{
    public function __construct(
        public readonly string $jobName,
        public readonly string $errorMessage,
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
            'category' => 'mail_failure',
            'title' => 'Fallo al enviar correo automático',
            'message' => "No se pudo enviar un correo ({$this->jobName}): {$this->errorMessage}",
            'action_url' => '/admin/configuracion',
            'action_label' => 'Revisar SMTP',
            'occurred_at' => now()->toISOString(),
        ];
    }
}
