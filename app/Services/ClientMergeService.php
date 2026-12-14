<?php

namespace App\Services;

use App\Models\Client;
use App\Models\ClientGuest;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ClientMergeService
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function normalizePhone(string $phone): string
    {
        return preg_replace('/\D+/', '', $phone) ?? '';
    }

    /**
     * Link a user to their Client profile, automatically merging any provisional
     * walk-in client record matching the same normalized phone number.
     *
     * @return array{client: Client, merged: bool}
     */
    public function linkOrCreateForUser(User $user, string $name, string $phone): array
    {
        $normalizedPhone = $this->normalizePhone($phone);

        return DB::transaction(function () use ($user, $name, $normalizedPhone): array {
            $existingClient = $user->client()->first();

            $provisional = $normalizedPhone !== ''
                ? Client::query()
                    ->where('is_provisional', true)
                    ->whereNull('user_id')
                    ->whereNull('merged_into_client_id')
                    ->where('phone', $normalizedPhone)
                    ->first()
                : null;

            if (! $existingClient && $provisional) {
                $oldValues = [
                    'id' => $provisional->id,
                    'name' => $provisional->name,
                    'is_provisional' => true,
                ];

                $provisional->update([
                    'user_id' => $user->id,
                    'name' => $name,
                    'phone' => $normalizedPhone,
                    'email' => $user->email,
                    'is_provisional' => false,
                ]);

                $this->auditLog->record(
                    action: 'client.provisional_merged',
                    description: "Se vinculó el perfil provisional #{$provisional->id} al usuario {$user->email}.",
                    auditable: $provisional,
                    oldValues: $oldValues,
                    newValues: ['user_id' => $user->id, 'name' => $name, 'phone' => $normalizedPhone],
                    actor: $user,
                );

                return ['client' => $provisional->fresh(), 'merged' => true];
            }

            if ($existingClient && $provisional && $provisional->id !== $existingClient->id) {
                $provisional->appointments()->update(['client_id' => $existingClient->id]);
                $provisional->orders()->update(['client_id' => $existingClient->id]);
                $provisional->sales()->update(['client_id' => $existingClient->id]);
                $provisional->reviews()->update(['client_id' => $existingClient->id]);

                $existingGuestNames = $existingClient->guests()->pluck('name')->all();
                foreach ($provisional->guests as $guest) {
                    if (! in_array($guest->name, $existingGuestNames, true)) {
                        ClientGuest::create([
                            'client_id' => $existingClient->id,
                            'name' => $guest->name,
                        ]);
                    }
                }

                $provisional->update(['merged_into_client_id' => $existingClient->id]);
                $provisional->delete();

                $existingClient->update([
                    'name' => $name,
                    'phone' => $normalizedPhone,
                    'email' => $user->email,
                    'is_provisional' => false,
                ]);

                $this->auditLog->record(
                    action: 'client.provisional_merged',
                    description: "Se fusionó el perfil provisional #{$provisional->id} en el cliente #{$existingClient->id}.",
                    auditable: $existingClient,
                    oldValues: ['provisional_client_id' => $provisional->id],
                    newValues: ['merged_into_client_id' => $existingClient->id, 'phone' => $normalizedPhone],
                    actor: $user,
                );

                return ['client' => $existingClient->fresh(), 'merged' => true];
            }

            $client = Client::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'name' => $name,
                    'phone' => $normalizedPhone,
                    'email' => $user->email,
                    'is_provisional' => false,
                    'notification_preferences' => $existingClient->notification_preferences ?? [
                        'appointment_reminder' => true,
                        'return_reminder' => true,
                        'order_updates' => true,
                    ],
                ],
            );

            return ['client' => $client, 'merged' => false];
        });
    }
}
