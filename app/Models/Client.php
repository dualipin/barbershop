<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int|null $user_id
 * @property string $name
 * @property string|null $phone
 * @property string|null $email
 * @property bool $is_provisional
 * @property string|null $notes
 * @property Carbon|null $booking_suspended_at
 * @property string|null $booking_suspended_reason
 * @property array<string, mixed>|null $notification_preferences
 * @property int|null $merged_into_client_id
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 */
#[Fillable([
    'user_id',
    'name',
    'phone',
    'email',
    'is_provisional',
    'notes',
    'booking_suspended_at',
    'booking_suspended_reason',
    'notification_preferences',
    'merged_into_client_id',
])]
class Client extends Model
{
    use SoftDeletes;

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<Client, $this>
     */
    public function mergedInto(): BelongsTo
    {
        return $this->belongsTo(self::class, 'merged_into_client_id');
    }

    /**
     * @return HasMany<Client, $this>
     */
    public function mergedClients(): HasMany
    {
        return $this->hasMany(self::class, 'merged_into_client_id');
    }

    /**
     * @return HasMany<ClientGuest, $this>
     */
    public function guests(): HasMany
    {
        return $this->hasMany(ClientGuest::class);
    }

    /**
     * @return HasMany<Appointment, $this>
     */
    public function appointments(): HasMany
    {
        return $this->hasMany(Appointment::class);
    }

    /**
     * @return HasMany<Order, $this>
     */
    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    /**
     * @return HasMany<Sale, $this>
     */
    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class);
    }

    /**
     * @return HasMany<Review, $this>
     */
    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function isBookingSuspended(): bool
    {
        return $this->booking_suspended_at !== null;
    }

    public function wantsEmailNotification(string $key): bool
    {
        $prefs = $this->notification_preferences;

        if (! is_array($prefs) || ! array_key_exists($key, $prefs)) {
            return true;
        }

        return (bool) $prefs[$key];
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_provisional' => 'boolean',
            'booking_suspended_at' => 'datetime',
            'notification_preferences' => 'array',
        ];
    }
}
