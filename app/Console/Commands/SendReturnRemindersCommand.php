<?php

namespace App\Console\Commands;

use App\Enums\AppointmentStatus;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Models\Appointment;
use App\Models\Client;
use App\Models\SaleItem;
use App\Notifications\ReturnReminderNotification;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;

class SendReturnRemindersCommand extends Command
{
    protected $signature = 'clients:send-return-reminders';

    protected $description = 'Envía recordatorios amistosos cuando se cumple el tiempo sugerido de regreso del último servicio.';

    public function handle(): int
    {
        $now = CarbonImmutable::now();
        $sentCount = 0;

        $clients = Client::query()
            ->whereNotNull('user_id')
            ->where('is_provisional', false)
            ->with('user')
            ->get();

        foreach ($clients as $client) {
            if ($client->user === null || ! $client->user->is_active) {
                continue;
            }

            $prefs = $client->notification_preferences;
            $wantsReturn = is_array($prefs) ? ($prefs['return_reminder'] ?? true) : true;
            if (! $wantsReturn) {
                continue;
            }

            $hasUpcoming = Appointment::query()
                ->where('client_id', $client->id)
                ->whereIn('status', Appointment::activeStatusValues())
                ->where('starts_at', '>=', $now->subMinutes(30))
                ->exists();

            if ($hasUpcoming) {
                continue;
            }

            $latestAppt = Appointment::query()
                ->where('client_id', $client->id)
                ->where('status', AppointmentStatus::Completed)
                ->with(['service', 'barber.user'])
                ->orderByDesc('starts_at')
                ->first();

            $latestSaleItem = SaleItem::query()
                ->where('item_type', SaleItemType::Service)
                ->whereHas('sale', fn ($q) => $q->where('client_id', $client->id)->where('status', SaleStatus::Paid))
                ->with(['service', 'barber.user', 'sale'])
                ->latest('id')
                ->first();

            $apptDate = $latestAppt ? ($latestAppt->completed_at ?? $latestAppt->starts_at) : null;
            $saleDate = $latestSaleItem?->sale->paid_at;

            $useSaleItem = $latestSaleItem !== null
                && ($apptDate === null || ($saleDate !== null && $saleDate->greaterThan($apptDate)));

            if ($useSaleItem) {
                if ($latestSaleItem->return_reminder_sent_at !== null || $latestSaleItem->service === null) {
                    continue;
                }
                $returnDays = $latestSaleItem->service->suggested_return_days;
                if ($returnDays === null || $returnDays <= 0 || $saleDate === null) {
                    continue;
                }
                $daysElapsed = (int) $saleDate->diffInDays($now);
                if ($daysElapsed < $returnDays) {
                    continue;
                }

                $barberId = $latestSaleItem->barber_id ?? $latestSaleItem->sale->barber_id;
                if ($barberId === null) {
                    continue;
                }

                $client->user->notify(new ReturnReminderNotification(
                    clientName: $client->name,
                    serviceName: $latestSaleItem->service->name,
                    barberName: $latestSaleItem->barber?->user->name ?? 'tu barbero',
                    daysSinceLastVisit: $daysElapsed,
                    serviceId: $latestSaleItem->service->id,
                    barberId: $barberId,
                ));

                $latestSaleItem->forceFill(['return_reminder_sent_at' => $now])->save();
                $sentCount++;
            } elseif ($latestAppt !== null && $latestAppt->service !== null) {
                if ($latestAppt->return_reminder_sent_at !== null) {
                    continue;
                }
                $returnDays = $latestAppt->service->suggested_return_days;
                if ($returnDays === null || $returnDays <= 0 || $apptDate === null) {
                    continue;
                }
                $daysElapsed = (int) $apptDate->diffInDays($now);
                if ($daysElapsed < $returnDays) {
                    continue;
                }

                $client->user->notify(new ReturnReminderNotification(
                    clientName: $client->name,
                    serviceName: $latestAppt->service->name,
                    barberName: $latestAppt->barber->user->name ?? 'tu barbero',
                    daysSinceLastVisit: $daysElapsed,
                    serviceId: $latestAppt->service->id,
                    barberId: $latestAppt->barber_id,
                ));

                $latestAppt->forceFill(['return_reminder_sent_at' => $now])->save();
                $sentCount++;
            }
        }

        $this->info("Recordatorios de regreso enviados: {$sentCount}");

        return self::SUCCESS;
    }
}
