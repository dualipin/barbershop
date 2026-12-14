<?php

namespace App\Http\Controllers\Barber;

use App\Enums\AppointmentStatus;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Attendance;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Service;
use App\Services\AuditLogService;
use App\Services\AvailabilityService;
use App\Services\NoShowPolicyService;
use App\Services\SaleService;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class BarberPanelController extends Controller
{
    public function __construct(
        private readonly AuditLogService $auditLog,
        private readonly AvailabilityService $availability,
        private readonly NoShowPolicyService $noShowPolicy,
        private readonly SaleService $saleService,
    ) {}

    public function today(Request $request): Response
    {
        $barber = $request->user()->barber()->with('services:id,name')->firstOrFail();
        $today = CarbonImmutable::now();

        $attendance = Attendance::query()
            ->where('barber_id', $barber->id)
            ->whereDate('work_date', $today->toDateString())
            ->first();

        $nextAppointment = Appointment::query()
            ->where('barber_id', $barber->id)
            ->whereIn('status', [AppointmentStatus::InProgress->value, AppointmentStatus::Confirmed->value, AppointmentStatus::Pending->value])
            ->whereDate('starts_at', $today->toDateString())
            ->with(['client:id,name,notes', 'service:id,name,duration_minutes'])
            ->orderByRaw("CASE WHEN status = 'in_progress' THEN 0 ELSE 1 END")
            ->orderBy('starts_at')
            ->first();

        $completedToday = Appointment::query()
            ->where('barber_id', $barber->id)
            ->where('status', AppointmentStatus::Completed)
            ->whereDate('starts_at', $today->toDateString())
            ->whereDoesntHave('sale')
            ->get(['id', 'quoted_price']);

        $paidServiceItemsToday = SaleItem::query()
            ->where('barber_id', $barber->id)
            ->where('item_type', SaleItemType::Service)
            ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid)->whereDate('paid_at', $today->toDateString()))
            ->get(['id', 'quantity', 'commission_amount']);

        $paidTipsToday = (float) Sale::query()
            ->where('barber_id', $barber->id)
            ->where('status', SaleStatus::Paid)
            ->whereDate('paid_at', $today->toDateString())
            ->sum('tip_amount');

        $commissionRate = (float) $barber->commission_rate;
        $estimatedEarnings = $completedToday->sum(static fn (Appointment $a): float => (float) $a->quoted_price * ($commissionRate / 100))
            + $paidServiceItemsToday->sum(static fn (SaleItem $i): float => (float) $i->commission_amount)
            + $paidTipsToday;

        $completedCount = $completedToday->count() + (int) $paidServiceItemsToday->sum('quantity');

        $undoDeadline = CarbonImmutable::now()->subSeconds(SaleService::UNDO_WINDOW_SECONDS);
        $recentSale = Sale::query()
            ->where('created_by_user_id', $request->user()->id)
            ->where('status', SaleStatus::Paid)
            ->where('paid_at', '>=', $undoDeadline)
            ->with('payments')
            ->latest('paid_at')
            ->first();

        return Inertia::render('barber/today', [
            'barber' => [
                'id' => $barber->id,
                'specialty' => $barber->specialty,
                'availability_status' => $barber->availability_status->value,
                'can_operate_cash_register' => $barber->can_operate_cash_register,
                'services_count' => $barber->services->count(),
            ],
            'attendance' => $attendance ? [
                'checked_in' => $attendance->check_in_at !== null,
                'checked_out' => $attendance->check_out_at !== null,
                'check_in_time' => $attendance->check_in_at?->format('H:i'),
                'check_out_time' => $attendance->check_out_at?->format('H:i'),
            ] : [
                'checked_in' => false,
                'checked_out' => false,
                'check_in_time' => null,
                'check_out_time' => null,
            ],
            'nextAppointment' => $nextAppointment ? [
                'id' => $nextAppointment->id,
                'attendee_display' => $nextAppointment->attendeeDisplayForBarber(),
                'service_name' => $nextAppointment->service->name ?? 'Servicio',
                'quoted_price' => (float) $nextAppointment->quoted_price,
                'time_label' => $nextAppointment->starts_at->format('H:i'),
                'status' => $nextAppointment->status->value,
                'client_notes' => $nextAppointment->client->notes,
                'appointment_notes' => $nextAppointment->notes,
            ] : null,
            'todayStats' => [
                'completed_count' => $completedCount,
                'estimated_earnings' => round($estimatedEarnings, 2),
                'is_walk_in_only' => $this->availability->isWalkInOnlyDate($today),
            ],
            'quickChargeConfig' => $this->saleService->getQuickChargeConfig(),
            'recentUndoableSale' => $recentSale ? [
                'id' => $recentSale->id,
                'receipt_number' => $recentSale->receipt_number,
                'total' => (float) $recentSale->total,
                'payment_label' => $recentSale->payments->map(fn ($p) => $p->method->label())->implode(' + '),
                'expires_at' => $recentSale->paid_at->addSeconds(SaleService::UNDO_WINDOW_SECONDS)->toISOString(),
            ] : null,
        ]);
    }

    public function agenda(Request $request): Response
    {
        $barber = $request->user()->barber()->firstOrFail();
        $dateParam = $request->query('date');
        $view = in_array($request->query('view'), ['day', 'week'], true) ? (string) $request->query('view') : 'day';
        $statusFilter = is_string($request->query('status')) ? $request->query('status') : 'all';

        $selectedDate = is_string($dateParam) && $dateParam !== ''
            ? CarbonImmutable::parse($dateParam)->startOfDay()
            : CarbonImmutable::now()->startOfDay();

        $rangeStart = $view === 'week' ? $selectedDate->startOfWeek() : $selectedDate;
        $rangeEnd = $view === 'week' ? $selectedDate->endOfWeek() : $selectedDate->endOfDay();

        $appointments = Appointment::query()
            ->where(function ($q) use ($barber): void {
                $q->where('barber_id', $barber->id)
                    ->orWhere('original_barber_id', $barber->id);
            })
            ->whereBetween('starts_at', [$rangeStart, $rangeEnd])
            ->when(
                $statusFilter !== 'all' && $statusFilter !== '',
                fn ($q) => $q->where('status', $statusFilter),
            )
            ->with([
                'client:id,name,notes',
                'service:id,name,duration_minutes',
                'barber.user:id,name',
                'sale:id,appointment_id',
            ])
            ->orderBy('starts_at')
            ->get();

        $clientIds = $appointments->pluck('client_id')->unique()->values()->all();
        $historyByClient = Appointment::query()
            ->where('barber_id', $barber->id)
            ->whereIn('client_id', $clientIds)
            ->where('status', AppointmentStatus::Completed)
            ->with('service:id,name')
            ->orderByDesc('starts_at')
            ->get()
            ->groupBy('client_id');

        $serialized = $appointments->map(function (Appointment $appt) use ($barber, $historyByClient): array {
            $reassignedOut = $appt->original_barber_id === $barber->id && $appt->barber_id !== $barber->id;
            $clientHistory = $historyByClient->get($appt->client_id, collect())
                ->take(3)
                ->map(static fn (Appointment $h): string => $h->starts_at->format('d/m').' · '.($h->service->name ?? 'Corte'))
                ->values()
                ->all();

            return [
                'id' => $appt->id,
                'attendee_display' => $appt->attendeeDisplayForBarber(),
                'service_name' => $appt->service->name ?? 'Servicio',
                'duration_minutes' => $appt->service->duration_minutes ?? 30,
                'quoted_price' => (float) $appt->quoted_price,
                'has_sale' => $appt->sale !== null,
                'date_label' => $appt->starts_at->translatedFormat('D d/m'),
                'time_label' => $appt->starts_at->format('H:i'),
                'starts_at' => $appt->starts_at->toISOString(),
                'status' => $appt->status->value,
                'status_label' => $appt->status->label(),
                'client_notes' => $appt->client->notes,
                'appointment_notes' => $appt->notes,
                'previous_cuts' => $clientHistory,
                'can_mark_no_show' => ! $reassignedOut && $this->noShowPolicy->canMarkNoShow($appt),
                'no_show_enabled_at' => $this->noShowPolicy->noShowEnabledAt($appt)->format('H:i'),
                'reschedule_requested' => $appt->reschedule_requested_at !== null,
                'reassigned_out' => $reassignedOut,
                'reassigned_to_name' => $reassignedOut ? ($appt->barber->user->name ?? 'otro compañero') : null,
            ];
        })->values();

        return Inertia::render('barber/agenda', [
            'barberId' => $barber->id,
            'selectedDate' => $selectedDate->toDateString(),
            'view' => $view,
            'statusFilter' => $statusFilter,
            'isWalkInOnly' => $this->availability->isWalkInOnlyDate($selectedDate),
            'toleranceMinutes' => $this->noShowPolicy->toleranceMinutes(),
            'appointments' => $serialized,
            'quickChargeConfig' => $this->saleService->getQuickChargeConfig(),
        ]);
    }

    public function walkIn(Request $request): Response
    {
        $barber = $request->user()->barber()->firstOrFail();

        return Inertia::render('barber/walk-in', [
            'barberId' => $barber->id,
        ]);
    }

    public function earnings(Request $request): Response
    {
        $barber = $request->user()->barber()->firstOrFail();

        return Inertia::render('barber/earnings', [
            'commissionRate' => $barber->commission_rate,
        ]);
    }

    public function more(Request $request): Response
    {
        $barber = $request->user()->barber()->firstOrFail();

        return Inertia::render('barber/more', [
            'barberId' => $barber->id,
        ]);
    }

    public function profile(Request $request): Response
    {
        $user = $request->user();
        $barber = $user->barber()
            ->with(['schedules' => fn ($q) => $q->orderBy('day_of_week'), 'services:id,name'])
            ->firstOrFail();

        $allServices = Service::query()
            ->where('is_active', true)
            ->orderBy('display_order')
            ->get(['id', 'name']);

        return Inertia::render('barber/profile', [
            'profile' => [
                'name' => $user->name ?? '',
                'username' => $user->username ?? '',
                'email' => $user->email ?? '',
                'phone' => $user->phone ?? '',
                'avatar_path' => $user->avatar_path,
                'specialty' => $barber->specialty ?? '',
                'bio' => $barber->bio ?? '',
                'commission_rate' => $barber->commission_rate,
                'can_operate_cash_register' => $barber->can_operate_cash_register,
                'service_ids' => $barber->services->pluck('id')->values(),
                'services' => $barber->services->pluck('name')->values(),
                'schedules' => $barber->schedules->map(fn ($s) => [
                    'day_of_week' => $s->day_of_week,
                    'is_working' => $s->is_working,
                    'start_time' => $s->start_time ? substr($s->start_time, 0, 5) : null,
                    'end_time' => $s->end_time ? substr($s->end_time, 0, 5) : null,
                ])->values(),
            ],
            'availableServices' => $allServices,
        ]);
    }

    public function updateProfile(Request $request): RedirectResponse
    {
        $user = $request->user();
        $barber = $user->barber()->firstOrFail();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:191', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:20', Rule::unique('users', 'phone')->ignore($user->id)],
            'specialty' => ['nullable', 'string', 'max:120'],
            'bio' => ['nullable', 'string', 'max:500'],
            'service_ids' => ['nullable', 'array'],
            'service_ids.*' => ['integer', 'exists:services,id'],
            'avatar' => ['nullable', 'image', 'max:2048'],
        ]);

        $avatarPath = $user->avatar_path;
        if ($request->hasFile('avatar')) {
            $avatarPath = '/storage/'.$request->file('avatar')->store('barbers', 'public');
        }

        $user->forceFill([
            'name' => trim($validated['name']),
            'email' => filled($validated['email'] ?? null) ? mb_strtolower(trim((string) $validated['email'])) : null,
            'phone' => filled($validated['phone'] ?? null) ? preg_replace('/\D+/', '', (string) $validated['phone']) : null,
            'avatar_path' => $avatarPath,
        ])->save();

        $barber->update([
            'specialty' => $validated['specialty'] ?? null,
            'bio' => $validated['bio'] ?? null,
        ]);

        if (array_key_exists('service_ids', $validated)) {
            $barber->services()->sync($validated['service_ids'] ?? []);
        }

        $this->auditLog->record('barber.profile_updated', 'El barbero actualizó su perfil.', $barber, actor: $user);

        return back()->with('success', 'Perfil actualizado.');
    }

    public function updatePassword(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
            'password' => ['required', 'string', Password::min(8), 'confirmed'],
        ], [
            'current_password.current_password' => 'La contraseña actual no es correcta.',
            'password.min' => 'La nueva contraseña debe tener al menos 8 caracteres.',
            'password.confirmed' => 'La confirmación de la contraseña no coincide.',
        ]);

        $user->forceFill([
            'password' => $validated['password'],
            'must_change_password' => false,
        ])->save();

        $this->auditLog->record('auth.password_changed', 'El barbero actualizó su contraseña desde Mi perfil y horario.', $user, actor: $user);

        return back()->with('success', 'Contraseña actualizada correctamente.');
    }
}
