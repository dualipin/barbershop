<?php

namespace App\Http\Controllers\Admin;

use App\Enums\BarberStatus;
use App\Enums\ScheduleBlockStatus;
use App\Enums\ScheduleBlockType;
use App\Http\Controllers\Controller;
use App\Models\Barber;
use App\Models\ScheduleBlock;
use App\Notifications\AbsenceRejectedNotification;
use App\Services\AbsenceReassignmentService;
use App\Services\AuditLogService;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class BarberAbsenceController extends Controller
{
    public function __construct(
        private readonly AbsenceReassignmentService $reassignmentService,
        private readonly AuditLogService $auditLog,
    ) {}

    public function index(): Response
    {
        $barbers = Barber::query()
            ->with(['user:id,name,username,phone,email,avatar_path,is_active', 'services:id,name'])
            ->orderBy('display_order')
            ->orderBy('id')
            ->get()
            ->map(static fn (Barber $b): array => [
                'id' => $b->id,
                'name' => $b->user->name ?? 'Barbero',
                'username' => $b->user?->username,
                'phone' => $b->user?->phone,
                'email' => $b->user?->email,
                'avatar_path' => $b->user?->avatar_path,
                'specialty' => $b->specialty,
                'status' => $b->status->value,
                'status_label' => $b->status->label(),
                'availability_label' => $b->availability_status->label(),
                'commission_rate' => $b->commission_rate,
                'can_operate_cash_register' => (bool) $b->can_operate_cash_register,
                'services' => $b->services->pluck('name')->values()->all(),
            ])
            ->values();

        $absences = ScheduleBlock::query()
            ->whereNotNull('barber_id')
            ->with('barber.user:id,name')
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->orderByDesc('created_at')
            ->limit(30)
            ->get()
            ->map(function (ScheduleBlock $b): array {
                return [
                    'id' => $b->id,
                    'barber_id' => $b->barber_id,
                    'barber_name' => $b->barber?->user->name ?? 'Barbero',
                    'type' => $b->type->label(),
                    'status' => $b->status->value,
                    'status_label' => $b->status->label(),
                    'starts_at' => $b->starts_at->format('d/m/Y'),
                    'ends_at' => $b->ends_at?->format('d/m/Y') ?? 'Indefinido',
                    'reason' => $b->reason,
                    'affected_count' => $b->status === ScheduleBlockStatus::Pending
                        ? $this->reassignmentService->getAffectedAppointments($b)->count()
                        : 0,
                ];
            })
            ->values();

        return Inertia::render('admin/barbers', [
            'barbers' => $barbers,
            'absences' => $absences,
        ]);
    }

    public function updateStatus(Request $request, Barber $barber): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::enum(BarberStatus::class)],
        ]);

        $oldStatus = $barber->status->value;
        $newStatus = BarberStatus::from((string) $validated['status']);

        $barber->forceFill(['status' => $newStatus])->save();

        $this->auditLog->record(
            action: 'barber.status_updated',
            description: "Estado del barbero {$barber->user?->name} actualizado de {$oldStatus} a {$newStatus->value}.",
            auditable: $barber,
            oldValues: ['status' => $oldStatus],
            newValues: ['status' => $newStatus->value],
            actor: $request->user(),
        );

        return back()->with('success', 'Estado del barbero actualizado.');
    }

    public function updateCashPermission(Request $request, Barber $barber): RedirectResponse
    {
        $validated = $request->validate([
            'can_operate_cash_register' => ['required', 'boolean'],
        ]);

        $old = (bool) $barber->can_operate_cash_register;
        $new = (bool) $validated['can_operate_cash_register'];

        $barber->forceFill(['can_operate_cash_register' => $new])->save();

        $this->auditLog->record(
            action: 'barber.cash_permission_updated',
            description: "Permiso 'Puede operar caja' de {$barber->user?->name} "
                .($new ? 'activado' : 'desactivado').'.',
            auditable: $barber,
            oldValues: ['can_operate_cash_register' => $old],
            newValues: ['can_operate_cash_register' => $new],
            actor: $request->user(),
        );

        return back()->with('success', 'Permiso de caja actualizado.');
    }

    public function createBlockForBarber(Request $request, Barber $barber): RedirectResponse
    {
        $validated = $request->validate([
            'start_date' => ['required', 'date'],
            'end_date' => ['nullable', 'date', 'after_or_equal:start_date'],
            'indefinite' => ['boolean'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $startsAt = CarbonImmutable::parse((string) $validated['start_date'])->startOfDay();
        $endsAt = ($validated['indefinite'] ?? false)
            ? null
            : CarbonImmutable::parse((string) ($validated['end_date'] ?? $validated['start_date']))->endOfDay();

        $block = ScheduleBlock::create([
            'barber_id' => $barber->id,
            'type' => ScheduleBlockType::ManualBlock,
            'status' => ScheduleBlockStatus::Pending,
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
            'reason' => filled($validated['reason'] ?? null) ? trim((string) $validated['reason']) : 'Bloqueo programado por administrador',
            'reported_by_user_id' => $request->user()->id,
        ]);

        return redirect()->route('admin.absences.show', $block);
    }

    public function showAbsence(ScheduleBlock $scheduleBlock): Response
    {
        $scheduleBlock->loadMissing('barber.user:id,name');
        $plan = $this->reassignmentService->buildReassignmentPlan($scheduleBlock);

        return Inertia::render('admin/absence-reassignment', [
            'block' => [
                'id' => $scheduleBlock->id,
                'barber_id' => $scheduleBlock->barber_id,
                'barber_name' => $scheduleBlock->barber?->user->name ?? 'Barbero',
                'type_label' => $scheduleBlock->type->label(),
                'status' => $scheduleBlock->status->value,
                'status_label' => $scheduleBlock->status->label(),
                'starts_at' => $scheduleBlock->starts_at->format('d/m/Y'),
                'ends_at' => $scheduleBlock->ends_at?->format('d/m/Y') ?? 'Indefinido',
                'reason' => $scheduleBlock->reason,
            ],
            'plan' => $plan,
        ]);
    }

    public function resolveAbsence(Request $request, ScheduleBlock $scheduleBlock): RedirectResponse
    {
        $validated = $request->validate([
            'decisions' => ['nullable', 'array'],
        ]);

        $summary = $this->reassignmentService->approveAndResolve(
            block: $scheduleBlock,
            admin: $request->user(),
            decisions: $validated['decisions'] ?? [],
        );

        return redirect()->route('admin.barbers.index')
            ->with(
                'success',
                "Ausencia aprobada. Reasignadas: {$summary['reassigned']}, movidas mismo día: {$summary['moved']}, canceladas: {$summary['cancelled']}.",
            );
    }

    public function rejectAbsence(Request $request, ScheduleBlock $scheduleBlock): RedirectResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:250'],
        ]);

        $scheduleBlock->forceFill([
            'status' => ScheduleBlockStatus::Rejected,
            'approved_by_user_id' => $request->user()->id,
        ])->save();

        $this->auditLog->record(
            action: 'schedule_block.rejected',
            description: "Aviso de ausencia #{$scheduleBlock->id} rechazado.",
            auditable: $scheduleBlock,
            actor: $request->user(),
        );

        if ($scheduleBlock->barber?->user) {
            $scheduleBlock->barber->user->notify(
                new AbsenceRejectedNotification($scheduleBlock, $validated['reason'] ?? null),
            );
        }

        return redirect()->route('admin.barbers.index')->with('success', 'Aviso de ausencia rechazado.');
    }
}
