<?php

namespace App\Http\Controllers\Client;

use App\Enums\AppointmentStatus;
use App\Exceptions\DuplicateServiceAppointmentException;
use App\Exceptions\SlotConflictException;
use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Barber;
use App\Models\Client;
use App\Models\User;
use App\Services\AppointmentBookingService;
use App\Services\AuditLogService;
use App\Services\AvailabilityService;
use App\Services\CalendarLinkService;
use App\Services\ClientMergeService;
use App\Services\NoShowPolicyService;
use App\Services\SettingsService;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

class ClientPanelController extends Controller
{
    public function __construct(
        private readonly SettingsService $settings,
        private readonly ClientMergeService $clientMerge,
        private readonly AuditLogService $auditLog,
        private readonly AppointmentBookingService $bookingService,
        private readonly NoShowPolicyService $noShowPolicy,
        private readonly CalendarLinkService $calendarLinks,
        private readonly AvailabilityService $availability,
    ) {}

    public function home(Request $request): Response
    {
        $client = $request->user()->client;
        $suspension = $client ? $this->noShowPolicy->getSuspensionSummary($client) : null;

        $nextAppointment = null;
        $lastBooking = null;
        $loyaltySummary = null;

        if ($client) {
            $next = Appointment::query()
                ->where('client_id', $client->id)
                ->whereIn('status', Appointment::activeStatusValues())
                ->where('starts_at', '>=', CarbonImmutable::now()->subMinutes(30))
                ->with(['service:id,name,duration_minutes', 'barber.user:id,name,avatar_path'])
                ->orderBy('starts_at')
                ->first();

            if ($next) {
                $nextAppointment = $this->serializeAppointment($next);
            } else {
                $last = Appointment::query()
                    ->where('client_id', $client->id)
                    ->whereIn('status', [AppointmentStatus::Completed->value, AppointmentStatus::Confirmed->value])
                    ->with(['service:id,name', 'barber.user:id,name'])
                    ->latest('starts_at')
                    ->first();

                if ($last && $last->service && $last->barber) {
                    $lastBooking = [
                        'service_id' => $last->service_id,
                        'service_name' => $last->service->name,
                        'barber_id' => $last->barber_id,
                        'barber_name' => $last->barber->user->name ?? 'Barbero',
                    ];
                }
            }

            $completedQuery = Appointment::query()
                ->where('client_id', $client->id)
                ->where('status', AppointmentStatus::Completed);

            $completedCount = (clone $completedQuery)->count();
            if ($completedCount > 0) {
                $firstVisit = (clone $completedQuery)->orderBy('starts_at')->first();
                $topBarberId = (clone $completedQuery)
                    ->selectRaw('barber_id, COUNT(*) as total')
                    ->groupBy('barber_id')
                    ->orderByDesc('total')
                    ->value('barber_id');
                $topBarber = $topBarberId ? Barber::query()->with('user:id,name')->find((int) $topBarberId) : null;

                $loyaltySummary = [
                    'visits_count' => $completedCount,
                    'first_visit_diff' => $firstVisit ? $firstVisit->starts_at->diffForHumans(null, CarbonInterface::DIFF_ABSOLUTE) : null,
                    'habitual_barber_name' => $topBarber?->user?->name,
                ];
            }
        }

        return Inertia::render('client/home', [
            'client' => $client ? [
                'name' => $client->name,
                'phone' => $client->phone,
                'is_suspended' => $client->isBookingSuspended(),
                'suspension_reason' => $client->booking_suspended_reason,
            ] : null,
            'suspension' => $suspension,
            'nextAppointment' => $nextAppointment,
            'lastBooking' => $lastBooking,
            'loyaltySummary' => $loyaltySummary,
            'location' => [
                'name' => (string) $this->settings->get('business.name', 'Barbería Jadhi'),
                'address' => (string) $this->settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
                'phone' => (string) $this->settings->get('business.phone', '9361033091'),
                'hours_summary' => (string) $this->settings->get('business.hours_summary', '9:00 a.m. – 6:00 p.m.'),
                'map_lat' => (string) $this->settings->get('business.map_lat', ''),
                'map_lng' => (string) $this->settings->get('business.map_lng', ''),
            ],
        ]);
    }

    public function appointments(Request $request): Response
    {
        $client = $request->user()->client;
        $suspension = $client ? $this->noShowPolicy->getSuspensionSummary($client) : null;

        $upcoming = [];
        $past = [];

        if ($client) {
            $upcoming = Appointment::query()
                ->where('client_id', $client->id)
                ->whereIn('status', Appointment::activeStatusValues())
                ->with(['service:id,name,duration_minutes', 'barber.user:id,name,avatar_path'])
                ->orderBy('starts_at')
                ->get()
                ->map(fn (Appointment $a): array => $this->serializeAppointment($a))
                ->values()
                ->all();

            $past = Appointment::query()
                ->where('client_id', $client->id)
                ->whereNotIn('status', Appointment::activeStatusValues())
                ->with(['service:id,name,duration_minutes', 'barber.user:id,name,avatar_path'])
                ->orderByDesc('starts_at')
                ->limit(40)
                ->get()
                ->map(fn (Appointment $a): array => $this->serializeAppointment($a))
                ->values()
                ->all();
        }

        $phone = (string) $this->settings->get('business.phone', '9361033091');
        $digits = preg_replace('/\D+/', '', $phone) ?: '9361033091';

        return Inertia::render('client/appointments', [
            'upcomingAppointments' => $upcoming,
            'pastAppointments' => $past,
            'suspension' => $suspension,
            'whatsappUrl' => "https://wa.me/52{$digits}",
        ]);
    }

    public function cancelAppointment(Request $request, Appointment $appointment): RedirectResponse
    {
        $client = $this->assertClientOwnsAppointment($request->user(), $appointment);

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:250'],
        ]);

        try {
            $this->bookingService->cancel(
                appointment: $appointment,
                actor: $request->user(),
                reason: $validated['reason'] ?? 'Cancelada por el cliente',
                isAdmin: false,
            );
        } catch (DomainException $e) {
            return back()->with('error', $e->getMessage());
        }

        return back()->with('success', "Cita de {$client->name} cancelada correctamente.");
    }

    public function rescheduleAppointment(Request $request, Appointment $appointment): JsonResponse|RedirectResponse
    {
        $this->assertClientOwnsAppointment($request->user(), $appointment);

        $validated = $request->validate([
            'starts_at' => ['required', 'date'],
            'barber_id' => ['nullable', 'integer', 'exists:barbers,id'],
        ]);

        $newBarber = isset($validated['barber_id'])
            ? Barber::query()->findOrFail((int) $validated['barber_id'])
            : $appointment->barber;
        $newStartsAt = CarbonImmutable::parse((string) $validated['starts_at']);

        try {
            $this->bookingService->reschedule(
                appointment: $appointment,
                newBarber: $newBarber,
                newStartsAt: $newStartsAt,
                actor: $request->user(),
                isAdmin: false,
            );

            if ($request->wantsJson() && ! $request->header('X-Inertia')) {
                return response()->json([
                    'rescheduled' => true,
                    'message' => 'Tu cita fue reprogramada.',
                ]);
            }

            return back()->with('success', 'Tu cita fue reprogramada.');
        } catch (DuplicateServiceAppointmentException $e) {
            if ($request->wantsJson() && ! $request->header('X-Inertia')) {
                return response()->json(['duplicate' => true, 'message' => $e->getMessage()], 422);
            }

            return back()->with('error', $e->getMessage());
        } catch (SlotConflictException $e) {
            $refreshed = $this->availability->getSlotsForDate(
                $appointment->service,
                $newBarber,
                CarbonImmutable::parse($e->date),
                excludeAppointmentId: $appointment->id,
            );

            if ($request->wantsJson() && ! $request->header('X-Inertia')) {
                return response()->json([
                    'conflict' => true,
                    'message' => $e->getMessage(),
                    'refreshed_availability' => $refreshed,
                    'nearest_slots' => $e->nearestSlots,
                ], 409);
            }

            return back()->with('error', $e->getMessage());
        } catch (DomainException $e) {
            if ($request->wantsJson() && ! $request->header('X-Inertia')) {
                return response()->json(['message' => $e->getMessage()], 422);
            }

            return back()->with('error', $e->getMessage());
        }
    }

    public function downloadIcs(Request $request, Appointment $appointment): HttpResponse
    {
        $user = $request->user();
        $isOwner = $user->isAdmin()
            || ($user->isClient() && $user->client?->id === $appointment->client_id)
            || ($user->isBarber() && $user->barber?->id === $appointment->barber_id);

        if (! $isOwner) {
            abort(403);
        }

        $ics = $this->calendarLinks->generateIcs($appointment);

        return response($ics, 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => "attachment; filename=\"cita-{$appointment->id}.ics\"",
        ]);
    }

    public function store(): Response
    {
        return Inertia::render('client/store');
    }

    public function profile(Request $request): Response
    {
        $user = $request->user();
        $client = $user->client;

        return Inertia::render('client/profile', [
            'profile' => [
                'name' => $user->name ?? '',
                'email' => $user->email ?? '',
                'phone' => $client->phone ?? $user->phone ?? '',
                'avatar_path' => $user->avatar_path,
                'notification_preferences' => $client->notification_preferences ?? [
                    'appointment_reminder' => true,
                    'return_reminder' => true,
                    'order_updates' => true,
                ],
            ],
        ]);
    }

    public function updateProfile(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'phone' => ['required', 'string', 'min:7', 'max:20'],
            'notification_preferences' => ['array'],
            'notification_preferences.appointment_reminder' => ['boolean'],
            'notification_preferences.return_reminder' => ['boolean'],
            'notification_preferences.order_updates' => ['boolean'],
        ]);

        $normalizedPhone = $this->clientMerge->normalizePhone($validated['phone']);

        if (strlen($normalizedPhone) < 7) {
            return back()->withErrors([
                'phone' => 'Ingresa un número de teléfono válido.',
            ]);
        }

        $phoneTaken = User::query()
            ->where('phone', $normalizedPhone)
            ->where('id', '!=', $user->id)
            ->exists();

        if ($phoneTaken) {
            return back()->withErrors([
                'phone' => 'Este número telefónico ya está registrado en otra cuenta.',
            ]);
        }

        $user->forceFill([
            'name' => trim($validated['name']),
            'phone' => $normalizedPhone,
        ])->save();

        if ($user->client) {
            $user->client->update([
                'name' => trim($validated['name']),
                'phone' => $normalizedPhone,
                'notification_preferences' => $validated['notification_preferences'] ?? $user->client->notification_preferences,
            ]);
        }

        $this->auditLog->record('client.profile_updated', 'El cliente actualizó su perfil y preferencias.', $user->client, actor: $user);

        return back()->with('success', 'Tus datos han sido guardados.');
    }

    private function assertClientOwnsAppointment(User $user, Appointment $appointment): Client
    {
        $client = $user->client;
        if (! $client || $appointment->client_id !== $client->id) {
            abort(403);
        }

        return $client;
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeAppointment(Appointment $appointment): array
    {
        $policy = $this->bookingService->canClientModify($appointment);

        return [
            'id' => $appointment->id,
            'service_id' => $appointment->service_id,
            'service_name' => $appointment->service->name ?? 'Servicio',
            'duration_minutes' => $appointment->service->duration_minutes ?? 30,
            'barber_id' => $appointment->barber_id,
            'barber_name' => $appointment->barber->user->name ?? 'Barbero',
            'guest_name' => $appointment->guest_name,
            'starts_at' => $appointment->starts_at->toISOString(),
            'date_label' => $appointment->starts_at->translatedFormat('D d/m/Y'),
            'time_label' => $appointment->starts_at->format('H:i'),
            'status' => $appointment->status->value,
            'status_label' => $appointment->status->label(),
            'quoted_price' => $appointment->quoted_price,
            'can_modify' => $policy['allowed'],
            'modify_deadline_label' => $policy['deadline']->translatedFormat('D d/m H:i'),
            'google_calendar_url' => $this->calendarLinks->googleCalendarUrl($appointment),
            'ics_url' => route('appointments.ics', $appointment),
        ];
    }
}
