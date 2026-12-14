<?php

namespace App\Http\Controllers\Barber;

use App\Enums\AttendanceStatus;
use App\Enums\BarberAvailability;
use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Services\AuditLogService;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class BarberAttendanceController extends Controller
{
    public function __construct(
        private readonly AuditLogService $auditLog,
    ) {}

    public function checkIn(Request $request): RedirectResponse
    {
        $user = $request->user();
        $barber = $user->barber()->with('schedules')->firstOrFail();
        $now = CarbonImmutable::now();
        $workDate = $now->toDateString();

        $existing = Attendance::query()
            ->where('barber_id', $barber->id)
            ->whereDate('work_date', $workDate)
            ->first();

        if ($existing && $existing->check_in_at !== null) {
            return back()->with('status', 'Ya registraste tu entrada hoy.');
        }

        $schedule = $barber->schedules->firstWhere('day_of_week', $now->dayOfWeek);
        $status = AttendanceStatus::Present;

        if ($schedule && $schedule->is_working && $schedule->start_time) {
            $shiftStart = $now->startOfDay()->setTimeFromTimeString($schedule->start_time)->addMinutes(15);
            if ($now->gt($shiftStart)) {
                $status = AttendanceStatus::Late;
            }
        }

        $attendance = Attendance::updateOrCreate(
            [
                'barber_id' => $barber->id,
                'work_date' => $workDate,
            ],
            [
                'check_in_at' => $now,
                'status' => $status,
            ],
        );

        $barber->forceFill(['availability_status' => BarberAvailability::Available])->save();

        $this->auditLog->record(
            action: 'attendance.check_in',
            description: "El barbero {$user->name} registró su entrada ({$now->format('H:i')}).",
            auditable: $attendance,
            newValues: ['check_in_at' => $now->toISOString(), 'status' => $status->value],
            actor: $user,
        );

        return back()->with('success', 'Entrada registrada. Tu estado es Disponible.');
    }

    public function checkOut(Request $request): RedirectResponse
    {
        $user = $request->user();
        $barber = $user->barber()->firstOrFail();
        $now = CarbonImmutable::now();
        $workDate = $now->toDateString();

        $attendance = Attendance::query()
            ->where('barber_id', $barber->id)
            ->whereDate('work_date', $workDate)
            ->first();

        if (! $attendance || $attendance->check_in_at === null) {
            return back()->with('error', 'Primero debes registrar tu entrada.');
        }

        $attendance->forceFill(['check_out_at' => $now])->save();
        $barber->forceFill(['availability_status' => BarberAvailability::Offline])->save();

        $this->auditLog->record(
            action: 'attendance.check_out',
            description: "El barbero {$user->name} registró su salida ({$now->format('H:i')}).",
            auditable: $attendance,
            newValues: ['check_out_at' => $now->toISOString()],
            actor: $user,
        );

        return back()->with('success', 'Salida registrada. Buen descanso.');
    }
}
