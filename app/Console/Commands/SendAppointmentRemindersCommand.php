<?php

namespace App\Console\Commands;

use App\Enums\AppointmentStatus;
use App\Models\Appointment;
use App\Notifications\AppointmentReminderNotification;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;

class SendAppointmentRemindersCommand extends Command
{
    protected $signature = 'appointments:send-reminders';

    protected $description = 'Envía recordatorios 1 día antes de las citas confirmadas.';

    public function handle(): int
    {
        $now = CarbonImmutable::now();
        $windowStart = $now->addHours(23);
        $windowEnd = $now->addHours(25);

        $appointments = Appointment::query()
            ->where('status', AppointmentStatus::Confirmed)
            ->whereNull('reminder_sent_at')
            ->whereBetween('starts_at', [$windowStart, $windowEnd])
            ->with(['client.user', 'service', 'barber.user'])
            ->get();

        $sentCount = 0;

        foreach ($appointments as $appointment) {
            if ($appointment->client?->user) {
                $appointment->client->user->notify(new AppointmentReminderNotification($appointment));
            }

            $appointment->forceFill(['reminder_sent_at' => $now])->save();
            $sentCount++;
        }

        $this->info("Recordatorios procesados: {$sentCount}");

        return self::SUCCESS;
    }
}
