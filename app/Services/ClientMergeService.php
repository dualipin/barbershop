<?php

namespace App\Services;

use App\Models\Client;
use App\Models\ClientGuest;
use App\Models\User;
use DomainException;
use Illuminate\Support\Facades\DB;

class ClientMergeService
{
    public function __construct(
        private readonly AuditLogService $auditLog,
        private readonly NoShowPolicyService $noShowPolicy,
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

    public function mergeClients(Client $source, Client $target, User $actor): Client
    {
        if ($source->id === $target->id) {
            throw new DomainException('No se puede fusionar un perfil consigo mismo.');
        }

        if ($source->merged_into_client_id !== null || $target->merged_into_client_id !== null) {
            throw new DomainException('Uno de los perfiles ya fue fusionado anteriormente.');
        }

        return DB::transaction(function () use ($source, $target, $actor): Client {
            /** @var Client $lockedSource */
            $lockedSource = Client::query()->with('guests')->lockForUpdate()->findOrFail($source->id);
            /** @var Client $lockedTarget */
            $lockedTarget = Client::query()->with('guests')->lockForUpdate()->findOrFail($target->id);

            $transferredCounts = [
                'appointments' => $lockedSource->appointments()->count(),
                'orders' => $lockedSource->orders()->count(),
                'sales' => $lockedSource->sales()->count(),
                'reviews' => $lockedSource->reviews()->count(),
                'guests' => $lockedSource->guests->count(),
            ];

            $oldTargetSnapshot = [
                'id' => $lockedTarget->id,
                'name' => $lockedTarget->name,
                'phone' => $lockedTarget->phone,
                'email' => $lockedTarget->email,
                'user_id' => $lockedTarget->user_id,
                'is_provisional' => $lockedTarget->is_provisional,
                'booking_suspended_at' => $lockedTarget->booking_suspended_at?->toISOString(),
            ];

            $lockedSource->appointments()->update(['client_id' => $lockedTarget->id]);
            $lockedSource->orders()->update(['client_id' => $lockedTarget->id]);
            $lockedSource->sales()->update(['client_id' => $lockedTarget->id]);
            $lockedSource->reviews()->update(['client_id' => $lockedTarget->id]);

            $existingGuestNames = $lockedTarget->guests->pluck('name')->all();
            foreach ($lockedSource->guests as $guest) {
                if (! in_array($guest->name, $existingGuestNames, true)) {
                    ClientGuest::create([
                        'client_id' => $lockedTarget->id,
                        'name' => $guest->name,
                    ]);
                    $existingGuestNames[] = $guest->name;
                }
            }

            $mergedNotes = trim(collect([$lockedTarget->notes, $lockedSource->notes])->filter()->unique()->implode("\n"));

            $targetUpdates = [
                'phone' => $lockedTarget->phone ?: $lockedSource->phone,
                'email' => $lockedTarget->email ?: $lockedSource->email,
                'notes' => $mergedNotes !== '' ? $mergedNotes : null,
            ];

            if ($lockedTarget->user_id === null && $lockedSource->user_id !== null) {
                $targetUpdates['user_id'] = $lockedSource->user_id;
                $targetUpdates['is_provisional'] = false;
            } elseif ($lockedTarget->user_id !== null) {
                $targetUpdates['is_provisional'] = false;
            }

            if ($lockedSource->booking_suspended_at !== null && $lockedTarget->booking_suspended_at === null) {
                $targetUpdates['booking_suspended_at'] = $lockedSource->booking_suspended_at;
                $targetUpdates['booking_suspended_reason'] = $lockedSource->booking_suspended_reason;
            }

            $lockedTarget->update($targetUpdates);

            $lockedSource->update([
                'merged_into_client_id' => $lockedTarget->id,
                'user_id' => null,
            ]);
            $lockedSource->delete();

            $freshTarget = $lockedTarget->fresh();
            $this->noShowPolicy->evaluateSuspension($freshTarget, $actor);
            $freshTarget = $freshTarget->fresh();

            $this->auditLog->record(
                action: 'client.merged',
                description: "Se fusionó el cliente #{$lockedSource->id} ({$lockedSource->name}) en #{$freshTarget->id} ({$freshTarget->name}).",
                auditable: $freshTarget,
                oldValues: [
                    'source_client_id' => $lockedSource->id,
                    'source_name' => $lockedSource->name,
                    'target_before' => $oldTargetSnapshot,
                    'transferred' => $transferredCounts,
                ],
                newValues: [
                    'target_client_id' => $freshTarget->id,
                    'name' => $freshTarget->name,
                    'phone' => $freshTarget->phone,
                    'email' => $freshTarget->email,
                    'user_id' => $freshTarget->user_id,
                    'is_provisional' => $freshTarget->is_provisional,
                    'booking_suspended_at' => $freshTarget->booking_suspended_at?->toISOString(),
                ],
                actor: $actor,
            );

            return $freshTarget;
        });
    }
}
