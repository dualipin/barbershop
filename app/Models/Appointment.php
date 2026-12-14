<?php

namespace App\Models;

use App\Enums\AppointmentStatus;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $client_id
 * @property string|null $guest_name
 * @property int $barber_id
 * @property int|null $original_barber_id
 * @property int $service_id
 * @property Carbon $starts_at
 * @property Carbon $ends_at
 * @property AppointmentStatus $status
 * @property string|null $active_slot_key
 * @property string $quoted_price
 * @property string|null $notes
 * @property Carbon|null $started_at
 * @property Carbon|null $completed_at
 * @property Carbon|null $cancelled_at
 * @property int|null $cancelled_by_user_id
 * @property string|null $cancellation_reason
 * @property Carbon|null $no_show_marked_at
 * @property Carbon|null $no_show_waived_at
 * @property int|null $no_show_waived_by
 * @property string|null $no_show_waived_reason
 * @property Carbon|null $reminder_sent_at
 * @property Carbon|null $review_requested_at
 * @property Carbon|null $return_reminder_sent_at
 * @property Carbon|null $reschedule_requested_at
 * @property string|null $reschedule_request_reason
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'client_id',
    'guest_name',
    'barber_id',
    'original_barber_id',
    'service_id',
    'starts_at',
    'ends_at',
    'status',
    'active_slot_key',
    'quoted_price',
    'notes',
    'started_at',
    'completed_at',
    'cancelled_at',
    'cancelled_by_user_id',
    'cancellation_reason',
    'no_show_marked_at',
    'no_show_waived_at',
    'no_show_waived_by',
    'no_show_waived_reason',
    'reminder_sent_at',
    'review_requested_at',
    'return_reminder_sent_at',
    'reschedule_requested_at',
    'reschedule_request_reason',
])]
class Appointment extends Model
{
    /**
     * @var array<int, AppointmentStatus>
     */
    public const ACTIVE_STATUSES = [
        AppointmentStatus::Pending,
        AppointmentStatus::Confirmed,
        AppointmentStatus::InProgress,
    ];

    /**
     * @return array<int, string>
     */
    public static function activeStatusValues(): array
    {
        return array_map(
            static fn (AppointmentStatus $status): string => $status->value,
            self::ACTIVE_STATUSES,
        );
    }

    public static function buildActiveSlotKey(int $barberId, CarbonInterface $startsAt): string
    {
        return "{$barberId}:{$startsAt->format('YmdHis')}";
    }

    public function isActive(): bool
    {
        return in_array($this->status, self::ACTIVE_STATUSES, true);
    }

    public function attendeeDisplayForBarber(): string
    {
        $clientName = $this->client->name ?? 'Cliente';

        if (filled($this->guest_name)) {
            return "{$this->guest_name} (reservó {$clientName})";
        }

        return $clientName;
    }

    /**
     * @return BelongsTo<Client, $this>
     */
    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    /**
     * @return BelongsTo<Barber, $this>
     */
    public function barber(): BelongsTo
    {
        return $this->belongsTo(Barber::class);
    }

    /**
     * @return BelongsTo<Barber, $this>
     */
    public function originalBarber(): BelongsTo
    {
        return $this->belongsTo(Barber::class, 'original_barber_id');
    }

    /**
     * @return BelongsTo<Service, $this>
     */
    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function cancelledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelled_by_user_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function noShowWaivedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'no_show_waived_by');
    }

    /**
     * @return HasOne<Sale, $this>
     */
    public function sale(): HasOne
    {
        return $this->hasOne(Sale::class);
    }

    /**
     * @return HasOne<Review, $this>
     */
    public function review(): HasOne
    {
        return $this->hasOne(Review::class);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'status' => AppointmentStatus::class,
            'quoted_price' => 'decimal:2',
            'started_at' => 'datetime',
            'completed_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'no_show_marked_at' => 'datetime',
            'no_show_waived_at' => 'datetime',
            'reminder_sent_at' => 'datetime',
            'review_requested_at' => 'datetime',
            'return_reminder_sent_at' => 'datetime',
            'reschedule_requested_at' => 'datetime',
        ];
    }
}
