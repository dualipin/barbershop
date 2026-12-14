<?php

namespace App\Http\Controllers\Admin;

use App\Enums\AttendanceStatus;
use App\Enums\BarberStatus;
use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Barber;
use App\Services\AuditLogService;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AttendanceController extends Controller
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function index(Request $request): Response
    {
        $monthParam = is_string($request->query('month')) && preg_match('/^\d{4}-\d{2}$/', (string) $request->query('month'))
            ? (string) $request->query('month')
            : CarbonImmutable::now()->format('Y-m');

        $monthStart = CarbonImmutable::parse("{$monthParam}-01")->startOfMonth();
        $monthEnd = $monthStart->endOfMonth();
        $barberFilter = $request->integer('barber_id') ?: null;

        $barbers = Barber::query()
            ->where('status', '!=', BarberStatus::Inactive->value)
            ->with('user:id,name')
            ->orderBy('display_order')
            ->get();

        $attendances = Attendance::query()
            ->whereBetween('work_date', [$monthStart->toDateString(), $monthEnd->toDateString()])
            ->when($barberFilter !== null, fn ($q) => $q->where('barber_id', $barberFilter))
            ->with(['barber.user:id,name', 'adjustedBy:id,name'])
            ->orderByDesc('work_date')
            ->get();

        $recordsByBarberDate = [];
        $summary = [
            'present' => 0,
            'late' => 0,
            'absent' => 0,
            'excused_absence' => 0,
        ];

        foreach ($attendances as $a) {
            $dateKey = $a->work_date->toDateString();
            $recordsByBarberDate[$a->barber_id][$dateKey] = [
                'id' => $a->id,
                'status' => $a->status->value,
                'status_label' => $a->status->label(),
                'check_in' => $a->check_in_at?->format('H:i'),
                'check_out' => $a->check_out_at?->format('H:i'),
                'notes' => $a->notes,
                'adjusted_by' => $a->adjustedBy?->name,
            ];
            $summary[$a->status->value] = ($summary[$a->status->value] ?? 0) + 1;
        }

        $days = [];
        $cursor = $monthStart;
        while ($cursor->lte($monthEnd)) {
            $days[] = [
                'date' => $cursor->toDateString(),
                'day' => $cursor->day,
                'weekday' => $cursor->translatedFormat('D'),
            ];
            $cursor = $cursor->addDay();
        }

        return Inertia::render('admin/attendance', [
            'month' => $monthParam,
            'monthLabel' => $monthStart->translatedFormat('F Y'),
            'barberFilter' => $barberFilter,
            'days' => $days,
            'summary' => $summary,
            'barbers' => $barbers->map(static fn (Barber $b): array => [
                'id' => $b->id,
                'name' => $b->user?->name ?? 'Barbero',
            ])->values(),
            'recordsByBarberDate' => $recordsByBarberDate,
            'statusOptions' => array_map(
                static fn (AttendanceStatus $s): array => ['value' => $s->value, 'label' => $s->label()],
                AttendanceStatus::cases(),
            ),
        ]);
    }

    public function adjust(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'barber_id' => ['required', 'integer', 'exists:barbers,id'],
            'work_date' => ['required', 'date'],
            'status' => ['required', Rule::enum(AttendanceStatus::class)],
            'check_in_time' => ['nullable', 'date_format:H:i'],
            'check_out_time' => ['nullable', 'date_format:H:i'],
            'notes' => ['required', 'string', 'max:250'],
        ]);

        $barber = Barber::query()->with('user')->findOrFail((int) $validated['barber_id']);
        $workDate = CarbonImmutable::parse((string) $validated['work_date'])->toDateString();
        $newStatus = AttendanceStatus::from((string) $validated['status']);

        $existing = Attendance::query()
            ->where('barber_id', $barber->id)
            ->whereDate('work_date', $workDate)
            ->first();

        $oldValues = $existing ? [
            'status' => $existing->status->value,
            'check_in_at' => $existing->check_in_at?->toISOString(),
            'check_out_at' => $existing->check_out_at?->toISOString(),
        ] : null;

        $checkInAt = filled($validated['check_in_time'] ?? null)
            ? CarbonImmutable::parse("{$workDate} {$validated['check_in_time']}:00")
            : $existing?->check_in_at;
        $checkOutAt = filled($validated['check_out_time'] ?? null)
            ? CarbonImmutable::parse("{$workDate} {$validated['check_out_time']}:00")
            : $existing?->check_out_at;

        $attendance = Attendance::updateOrCreate(
            [
                'barber_id' => $barber->id,
                'work_date' => $workDate,
            ],
            [
                'status' => $newStatus,
                'check_in_at' => $checkInAt,
                'check_out_at' => $checkOutAt,
                'notes' => trim((string) $validated['notes']),
                'adjusted_by_user_id' => $request->user()->id,
            ],
        );

        $this->auditLog->record(
            action: 'attendance.adjusted',
            description: "Asistencia corregida para {$barber->user?->name} ({$workDate}): {$newStatus->label()}. Motivo: {$attendance->notes}",
            auditable: $attendance,
            oldValues: $oldValues,
            newValues: [
                'status' => $newStatus->value,
                'check_in_at' => $checkInAt?->toISOString(),
                'check_out_at' => $checkOutAt?->toISOString(),
                'notes' => $attendance->notes,
            ],
            actor: $request->user(),
        );

        return back()->with('success', 'Registro de asistencia actualizado.');
    }
}
