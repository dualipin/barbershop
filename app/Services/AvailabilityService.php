<?php

namespace App\Services;

use App\Enums\BarberStatus;
use App\Enums\BusinessDayType;
use App\Enums\ScheduleBlockStatus;
use App\Enums\ScheduleBlockType;
use App\Models\Appointment;
use App\Models\Barber;
use App\Models\BusinessSchedule;
use App\Models\ScheduleBlock;
use App\Models\Service;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;

class AvailabilityService
{
    public const SLOT_STEP_MINUTES = 15;

    public const WALK_IN_ONLY_MESSAGE = 'Este día solo atendemos sin cita, ven directo';

    private const DAY_NAMES_ES = [
        0 => 'domingo',
        1 => 'lunes',
        2 => 'martes',
        3 => 'miércoles',
        4 => 'jueves',
        5 => 'viernes',
        6 => 'sábado',
    ];

    public function __construct(
        private readonly SettingsService $settings,
    ) {}

    public function minAdvanceHours(): int
    {
        return max(0, (int) $this->settings->get('booking.min_advance_hours', 2));
    }

    public function openDaysAhead(): int
    {
        return max(1, (int) $this->settings->get('booking.open_days_ahead', 30));
    }

    public function isWalkInOnlyDate(CarbonInterface $date): bool
    {
        $dayStart = CarbonImmutable::instance($date)->startOfDay();
        $dayEnd = $dayStart->endOfDay();

        $globalWalkInBlock = ScheduleBlock::query()
            ->whereNull('barber_id')
            ->where('status', ScheduleBlockStatus::Approved)
            ->where('type', ScheduleBlockType::WalkInOnly)
            ->where('starts_at', '<=', $dayEnd)
            ->where(function ($q) use ($dayStart): void {
                $q->whereNull('ends_at')->orWhere('ends_at', '>=', $dayStart);
            })
            ->exists();

        if ($globalWalkInBlock) {
            return true;
        }

        $businessDay = BusinessSchedule::query()
            ->where('day_of_week', $dayStart->dayOfWeek)
            ->first();

        return $businessDay?->day_type === BusinessDayType::WalkInOnly;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getCalendarOverview(
        Service $service,
        ?Barber $barber,
        CarbonInterface $from,
        CarbonInterface $to,
    ): array {
        $start = CarbonImmutable::instance($from)->startOfDay();
        $end = CarbonImmutable::instance($to)->startOfDay();
        $today = CarbonImmutable::now()->startOfDay();
        $maxDate = $today->addDays($this->openDaysAhead());

        $days = [];
        $cursor = $start;

        while ($cursor->lte($end)) {
            if ($cursor->lt($today)) {
                $days[] = [
                    'date' => $cursor->toDateString(),
                    'status' => 'past',
                    'slots_count' => 0,
                    'message' => null,
                ];
            } elseif ($cursor->gt($maxDate)) {
                $days[] = [
                    'date' => $cursor->toDateString(),
                    'status' => 'out_of_window',
                    'slots_count' => 0,
                    'message' => null,
                ];
            } else {
                $result = $this->getSlotsForDate($service, $barber, $cursor);
                $days[] = [
                    'date' => $cursor->toDateString(),
                    'status' => $result['status'] === 'available' && count($result['slots']) === 0
                        ? 'full'
                        : $result['status'],
                    'slots_count' => count($result['slots']),
                    'message' => $result['message'],
                ];
            }

            $cursor = $cursor->addDay();
        }

        return $days;
    }

    /**
     * @return array{
     *     date: string,
     *     status: string,
     *     message: string|null,
     *     slots: array<int, array{time: string, starts_at: string, ends_at: string, barber_ids: array<int, int>}>,
     *     absence_info: array<string, mixed>|null
     * }
     */
    public function getSlotsForDate(
        Service $service,
        ?Barber $barber,
        CarbonInterface $date,
        ?int $excludeAppointmentId = null,
        bool $ignoreAdvanceRule = false,
    ): array {
        $day = CarbonImmutable::instance($date)->startOfDay();
        $today = CarbonImmutable::now()->startOfDay();
        $maxDate = $today->addDays($this->openDaysAhead());

        if ($day->lt($today)) {
            return [
                'date' => $day->toDateString(),
                'status' => 'past',
                'message' => 'Esta fecha ya pasó.',
                'slots' => [],
                'absence_info' => null,
            ];
        }

        if (! $ignoreAdvanceRule && $day->gt($maxDate)) {
            return [
                'date' => $day->toDateString(),
                'status' => 'out_of_window',
                'message' => "La agenda está abierta hasta {$this->openDaysAhead()} días hacia adelante.",
                'slots' => [],
                'absence_info' => null,
            ];
        }

        $dayEnd = $day->endOfDay();

        // 1. Check global date-specific blocks (WalkInOnly or Holiday/ManualBlock)
        $globalBlocks = ScheduleBlock::query()
            ->whereNull('barber_id')
            ->where('status', ScheduleBlockStatus::Approved)
            ->where('starts_at', '<=', $dayEnd)
            ->where(function ($q) use ($day): void {
                $q->whereNull('ends_at')->orWhere('ends_at', '>=', $day);
            })
            ->get();

        if ($globalBlocks->contains(fn (ScheduleBlock $b): bool => $b->type === ScheduleBlockType::WalkInOnly)) {
            return [
                'date' => $day->toDateString(),
                'status' => 'walk_in_only',
                'message' => self::WALK_IN_ONLY_MESSAGE,
                'slots' => [],
                'absence_info' => null,
            ];
        }

        // 2. Check weekly business schedule
        $businessDay = BusinessSchedule::query()
            ->where('day_of_week', $day->dayOfWeek)
            ->first();

        if (! $businessDay || $businessDay->day_type === BusinessDayType::Closed) {
            return [
                'date' => $day->toDateString(),
                'status' => 'closed',
                'message' => 'La barbería permanece cerrada este día.',
                'slots' => [],
                'absence_info' => null,
            ];
        }

        if ($businessDay->day_type === BusinessDayType::WalkInOnly) {
            return [
                'date' => $day->toDateString(),
                'status' => 'walk_in_only',
                'message' => self::WALK_IN_ONLY_MESSAGE,
                'slots' => [],
                'absence_info' => null,
            ];
        }

        if (! $businessDay->open_time || ! $businessDay->close_time) {
            return [
                'date' => $day->toDateString(),
                'status' => 'closed',
                'message' => 'No hay horario configurado para este día.',
                'slots' => [],
                'absence_info' => null,
            ];
        }

        // Check full-day global holiday/manual block
        foreach ($globalBlocks as $gBlock) {
            $blockStart = CarbonImmutable::instance($gBlock->starts_at);
            $blockEnd = $gBlock->ends_at ? CarbonImmutable::instance($gBlock->ends_at) : $dayEnd;
            $bizOpen = $day->setTimeFromTimeString($businessDay->open_time);
            $bizClose = $day->setTimeFromTimeString($businessDay->close_time);

            if ($blockStart->lte($bizOpen) && $blockEnd->gte($bizClose)) {
                return [
                    'date' => $day->toDateString(),
                    'status' => 'closed',
                    'message' => $gBlock->reason ?: 'Día no laborable en la barbería.',
                    'slots' => [],
                    'absence_info' => null,
                ];
            }
        }

        // 3. Determine eligible barbers
        if ($barber !== null) {
            $barber->loadMissing('user:id,name,is_active,avatar_path');

            if ($barber->status === BarberStatus::Inactive || ! $barber->user?->is_active) {
                return [
                    'date' => $day->toDateString(),
                    'status' => 'closed',
                    'message' => 'Este barbero no está disponible.',
                    'slots' => [],
                    'absence_info' => null,
                ];
            }

            if (! $barber->services()->where('services.id', $service->id)->exists()) {
                return [
                    'date' => $day->toDateString(),
                    'status' => 'closed',
                    'message' => 'Este barbero no realiza el servicio seleccionado.',
                    'slots' => [],
                    'absence_info' => null,
                ];
            }

            $absenceInfo = $this->getBarberAbsenceSummary($barber, $day, $service);

            if ($barber->status === BarberStatus::OnLeave) {
                return [
                    'date' => $day->toDateString(),
                    'status' => 'barber_absent',
                    'message' => $absenceInfo['message'] ?? 'Barbero temporalmente ausente.',
                    'slots' => [],
                    'absence_info' => $absenceInfo,
                ];
            }

            $eligibleBarbers = new Collection([$barber]);
        } else {
            $absenceInfo = null;
            $eligibleBarbers = Barber::query()
                ->where('status', BarberStatus::Active)
                ->whereHas('user', fn ($q) => $q->where('is_active', true))
                ->whereHas('services', fn ($q) => $q->where('services.id', $service->id))
                ->with('user:id,name,avatar_path')
                ->orderBy('display_order')
                ->orderBy('id')
                ->get();
        }

        if ($eligibleBarbers->isEmpty()) {
            return [
                'date' => $day->toDateString(),
                'status' => 'full',
                'message' => 'No hay barberos disponibles para este servicio.',
                'slots' => [],
                'absence_info' => $absenceInfo ?? null,
            ];
        }

        $barberIds = $eligibleBarbers->pluck('id')->all();

        $barberSchedules = $eligibleBarbers->loadMissing('schedules')
            ->mapWithKeys(function (Barber $b) use ($day): array {
                $row = $b->schedules->firstWhere('day_of_week', $day->dayOfWeek);

                return [$b->id => $row];
            });

        $barberBlocks = ScheduleBlock::query()
            ->whereIn('barber_id', $barberIds)
            ->where('status', ScheduleBlockStatus::Approved)
            ->where('starts_at', '<=', $dayEnd)
            ->where(function ($q) use ($day): void {
                $q->whereNull('ends_at')->orWhere('ends_at', '>=', $day);
            })
            ->get()
            ->groupBy('barber_id');

        $activeAppointments = Appointment::query()
            ->whereIn('barber_id', $barberIds)
            ->whereIn('status', Appointment::activeStatusValues())
            ->when($excludeAppointmentId !== null, fn ($q) => $q->where('id', '!=', $excludeAppointmentId))
            ->where('starts_at', '<', $dayEnd)
            ->where('ends_at', '>', $day)
            ->get(['id', 'barber_id', 'starts_at', 'ends_at'])
            ->groupBy('barber_id');

        $bizOpen = $day->setTimeFromTimeString($businessDay->open_time);
        $bizClose = $day->setTimeFromTimeString($businessDay->close_time);
        $minStart = $ignoreAdvanceRule
            ? CarbonImmutable::now()
            : CarbonImmutable::now()->addHours($this->minAdvanceHours());

        $duration = max(5, (int) $service->duration_minutes);
        $slotMap = [];

        foreach ($eligibleBarbers as $candidate) {
            $schedule = $barberSchedules->get($candidate->id);

            if (! $schedule || ! $schedule->is_working || ! $schedule->start_time || ! $schedule->end_time) {
                continue;
            }

            $shiftStart = $day->setTimeFromTimeString($schedule->start_time);
            $shiftEnd = $day->setTimeFromTimeString($schedule->end_time);

            $effectiveStart = $bizOpen->gt($shiftStart) ? $bizOpen : $shiftStart;
            $effectiveEnd = $bizClose->lt($shiftEnd) ? $bizClose : $shiftEnd;

            if ($effectiveStart->gte($effectiveEnd)) {
                continue;
            }

            $blocks = $globalBlocks->merge($barberBlocks->get($candidate->id, collect()));
            $appointments = $activeAppointments->get($candidate->id, collect());

            $cursor = $effectiveStart;

            while ($cursor->addMinutes($duration)->lte($effectiveEnd)) {
                $slotEnd = $cursor->addMinutes($duration);

                if ($cursor->lt($minStart)) {
                    $cursor = $cursor->addMinutes(self::SLOT_STEP_MINUTES);

                    continue;
                }

                $blocked = $blocks->contains(function (ScheduleBlock $block) use ($cursor, $slotEnd, $dayEnd): bool {
                    $bStart = CarbonImmutable::instance($block->starts_at);
                    $bEnd = $block->ends_at ? CarbonImmutable::instance($block->ends_at) : $dayEnd->addYears(5);

                    return $bStart->lt($slotEnd) && $bEnd->gt($cursor);
                });

                if ($blocked) {
                    $cursor = $cursor->addMinutes(self::SLOT_STEP_MINUTES);

                    continue;
                }

                $occupied = $appointments->contains(function (Appointment $appt) use ($cursor, $slotEnd): bool {
                    $aStart = CarbonImmutable::instance($appt->starts_at);
                    $aEnd = CarbonImmutable::instance($appt->ends_at);

                    return $aStart->lt($slotEnd) && $aEnd->gt($cursor);
                });

                if (! $occupied) {
                    $key = $cursor->format('H:i');
                    if (! isset($slotMap[$key])) {
                        $slotMap[$key] = [
                            'time' => $key,
                            'starts_at' => $cursor->toISOString(),
                            'ends_at' => $slotEnd->toISOString(),
                            'barber_ids' => [],
                        ];
                    }
                    $slotMap[$key]['barber_ids'][] = $candidate->id;
                }

                $cursor = $cursor->addMinutes(self::SLOT_STEP_MINUTES);
            }
        }

        ksort($slotMap);
        $slots = array_values($slotMap);

        if ($barber !== null && count($slots) === 0 && ($absenceInfo ?? null) !== null) {
            return [
                'date' => $day->toDateString(),
                'status' => 'barber_absent',
                'message' => $absenceInfo['message'],
                'slots' => [],
                'absence_info' => $absenceInfo,
            ];
        }

        return [
            'date' => $day->toDateString(),
            'status' => count($slots) > 0 ? 'available' : 'full',
            'message' => count($slots) > 0 ? null : 'No hay horarios libres para esta fecha.',
            'slots' => $slots,
            'absence_info' => $absenceInfo ?? null,
        ];
    }

    public function isBarberAvailableForSlot(
        Barber $barber,
        Service $service,
        CarbonInterface $startsAt,
        CarbonInterface $endsAt,
        ?int $excludeAppointmentId = null,
        bool $ignoreAdvanceRule = false,
    ): bool {
        $start = CarbonImmutable::instance($startsAt);
        $end = CarbonImmutable::instance($endsAt);
        $today = CarbonImmutable::now()->startOfDay();
        $maxDate = $today->addDays($this->openDaysAhead());

        if ($start->lt($today)) {
            return false;
        }

        if (! $ignoreAdvanceRule) {
            if ($start->startOfDay()->gt($maxDate)) {
                return false;
            }
            if ($start->lt(CarbonImmutable::now()->addHours($this->minAdvanceHours()))) {
                return false;
            }
        }

        $barber->loadMissing('user:id,is_active');
        if ($barber->status !== BarberStatus::Active || ! $barber->user?->is_active) {
            return false;
        }

        if (! $barber->services()->where('services.id', $service->id)->exists()) {
            return false;
        }

        if ($this->isWalkInOnlyDate($start)) {
            return false;
        }

        $businessDay = BusinessSchedule::query()
            ->where('day_of_week', $start->dayOfWeek)
            ->first();

        if (! $businessDay || $businessDay->day_type !== BusinessDayType::Appointments || ! $businessDay->open_time || ! $businessDay->close_time) {
            return false;
        }

        $barberSchedule = $barber->schedules()->where('day_of_week', $start->dayOfWeek)->first();
        if (! $barberSchedule || ! $barberSchedule->is_working || ! $barberSchedule->start_time || ! $barberSchedule->end_time) {
            return false;
        }

        $day = $start->startOfDay();
        $bizOpen = $day->setTimeFromTimeString($businessDay->open_time);
        $bizClose = $day->setTimeFromTimeString($businessDay->close_time);
        $shiftStart = $day->setTimeFromTimeString($barberSchedule->start_time);
        $shiftEnd = $day->setTimeFromTimeString($barberSchedule->end_time);

        $effectiveStart = $bizOpen->gt($shiftStart) ? $bizOpen : $shiftStart;
        $effectiveEnd = $bizClose->lt($shiftEnd) ? $bizClose : $shiftEnd;

        if ($start->lt($effectiveStart) || $end->gt($effectiveEnd)) {
            return false;
        }

        $hasBlock = ScheduleBlock::query()
            ->where('status', ScheduleBlockStatus::Approved)
            ->where(function ($q) use ($barber): void {
                $q->whereNull('barber_id')->orWhere('barber_id', $barber->id);
            })
            ->where('starts_at', '<', $end)
            ->where(function ($q) use ($start): void {
                $q->whereNull('ends_at')->orWhere('ends_at', '>', $start);
            })
            ->exists();

        if ($hasBlock) {
            return false;
        }

        $hasOverlap = Appointment::query()
            ->where('barber_id', $barber->id)
            ->whereIn('status', Appointment::activeStatusValues())
            ->when($excludeAppointmentId !== null, fn ($q) => $q->where('id', '!=', $excludeAppointmentId))
            ->where('starts_at', '<', $end)
            ->where('ends_at', '>', $start)
            ->exists();

        return ! $hasOverlap;
    }

    /**
     * Find the closest free slots around a target timestamp (for concurrency collision recovery or absence rescheduling).
     *
     * @return array<int, array{
     *     date: string,
     *     time: string,
     *     starts_at: string,
     *     ends_at: string,
     *     barber_id: int,
     *     barber_name: string,
     *     is_same_barber: bool,
     *     diff_minutes: int
     * }>
     */
    public function findNearestSlots(
        Service $service,
        ?Barber $preferredBarber,
        CarbonInterface $targetStartsAt,
        int $limit = 6,
        ?int $excludeAppointmentId = null,
        bool $sameDayOnly = false,
        ?int $excludeBarberId = null,
        bool $ignoreAdvanceRule = false,
    ): array {
        $target = CarbonImmutable::instance($targetStartsAt);
        $startDay = $target->startOfDay();
        $daysToScan = $sameDayOnly ? 0 : 7;

        $allBarbers = Barber::query()
            ->where('status', BarberStatus::Active)
            ->whereHas('user', fn ($q) => $q->where('is_active', true))
            ->whereHas('services', fn ($q) => $q->where('services.id', $service->id))
            ->when($excludeBarberId !== null, fn ($q) => $q->where('id', '!=', $excludeBarberId))
            ->with('user:id,name')
            ->get()
            ->keyBy('id');

        $candidates = [];

        for ($offset = 0; $offset <= $daysToScan; $offset++) {
            $scanDate = $startDay->addDays($offset);
            $dayAvailability = $this->getSlotsForDate($service, null, $scanDate, $excludeAppointmentId, $ignoreAdvanceRule);

            foreach ($dayAvailability['slots'] as $slot) {
                $slotStart = CarbonImmutable::parse($slot['starts_at']);
                $diffMinutes = (int) abs($slotStart->diffInMinutes($target, true));

                foreach ($slot['barber_ids'] as $bId) {
                    if ($excludeBarberId !== null && $bId === $excludeBarberId) {
                        continue;
                    }
                    $b = $allBarbers->get($bId);
                    if (! $b) {
                        continue;
                    }

                    $isSameBarber = $preferredBarber !== null && $bId === $preferredBarber->id;
                    $candidates[] = [
                        'date' => $scanDate->toDateString(),
                        'time' => $slot['time'],
                        'starts_at' => $slot['starts_at'],
                        'ends_at' => $slot['ends_at'],
                        'barber_id' => $b->id,
                        'barber_name' => $b->user->name ?? 'Barbero',
                        'is_same_barber' => $isSameBarber,
                        'diff_minutes' => $diffMinutes,
                    ];
                }
            }
        }

        usort($candidates, static function (array $a, array $b): int {
            if ($a['date'] !== $b['date']) {
                return $a['date'] <=> $b['date'];
            }
            if ($a['diff_minutes'] !== $b['diff_minutes']) {
                return $a['diff_minutes'] <=> $b['diff_minutes'];
            }
            if ($a['is_same_barber'] !== $b['is_same_barber']) {
                return $a['is_same_barber'] ? -1 : 1;
            }

            return $a['time'] <=> $b['time'];
        });

        // Deduplicate by starts_at + barber_id
        $unique = [];
        $seen = [];
        foreach ($candidates as $item) {
            $key = $item['starts_at'].'|'.$item['barber_id'];
            if (isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $unique[] = $item;
            if (count($unique) >= $limit) {
                break;
            }
        }

        return $unique;
    }

    /**
     * Build a friendly absence message and suggest alternative active barbers.
     *
     * @return array{
     *     is_absent: bool,
     *     message: string,
     *     returns_at: string|null,
     *     suggested_barbers: array<int, array{id: int, name: string, specialty: string|null, avatar_path: string|null}>
     * }|null
     */
    public function getBarberAbsenceSummary(
        Barber $barber,
        ?CarbonInterface $referenceDate = null,
        ?Service $service = null,
    ): ?array {
        $ref = CarbonImmutable::instance($referenceDate ?? CarbonImmutable::now());
        $refStart = $ref->startOfDay();
        $refEnd = $ref->endOfDay();

        $activeBlock = ScheduleBlock::query()
            ->where('barber_id', $barber->id)
            ->where('status', ScheduleBlockStatus::Approved)
            ->where('starts_at', '<=', $refEnd)
            ->where(function ($q) use ($refStart): void {
                $q->whereNull('ends_at')->orWhere('ends_at', '>=', $refStart);
            })
            ->orderByDesc('ends_at')
            ->first();

        if ($barber->status !== BarberStatus::OnLeave && ! $activeBlock) {
            return null;
        }

        $barber->loadMissing(['user:id,name', 'services:id', 'schedules']);
        $firstName = explode(' ', trim((string) ($barber->user->name ?? 'El barbero')))[0];

        $returnsAt = null;
        $message = "{$firstName} está de descanso temporalmente.";

        if ($activeBlock && $activeBlock->ends_at !== null) {
            $returnCandidate = CarbonImmutable::instance($activeBlock->ends_at)->addDay()->startOfDay();
            $barberWorkingDays = $barber->schedules->where('is_working', true)->pluck('day_of_week')->all();

            for ($i = 0; $i < 14; $i++) {
                $check = $returnCandidate->addDays($i);
                $biz = BusinessSchedule::query()->where('day_of_week', $check->dayOfWeek)->first();
                if ($biz && $biz->day_type !== BusinessDayType::Closed && in_array($check->dayOfWeek, $barberWorkingDays, true)) {
                    $dayName = self::DAY_NAMES_ES[$check->dayOfWeek] ?? $check->format('d/m');
                    $returnsAt = $check->toDateString();
                    $message = "{$firstName} está de descanso y regresa el {$dayName}";
                    break;
                }
            }
        }

        $serviceIds = $service !== null
            ? [$service->id]
            : $barber->services->pluck('id')->all();

        $suggested = Barber::query()
            ->where('id', '!=', $barber->id)
            ->where('status', BarberStatus::Active)
            ->whereHas('user', fn ($q) => $q->where('is_active', true))
            ->when(
                count($serviceIds) > 0,
                fn ($q) => $q->whereHas('services', fn ($sq) => $sq->whereIn('services.id', $serviceIds)),
            )
            ->with('user:id,name,avatar_path')
            ->orderBy('display_order')
            ->limit(3)
            ->get()
            ->map(static fn (Barber $b): array => [
                'id' => $b->id,
                'name' => $b->user->name ?? 'Barbero',
                'specialty' => $b->specialty,
                'avatar_path' => $b->user->avatar_path,
            ])
            ->values()
            ->all();

        return [
            'is_absent' => true,
            'message' => $message,
            'returns_at' => $returnsAt,
            'suggested_barbers' => $suggested,
        ];
    }
}
