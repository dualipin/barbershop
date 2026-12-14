<?php

namespace App\Http\Controllers;

use App\Enums\AppointmentStatus;
use App\Enums\BarberStatus;
use App\Exceptions\ClientBookingSuspendedException;
use App\Exceptions\DuplicateServiceAppointmentException;
use App\Exceptions\SlotConflictException;
use App\Models\Appointment;
use App\Models\Barber;
use App\Models\ClientGuest;
use App\Models\PortfolioPhoto;
use App\Models\Service;
use App\Services\AppointmentBookingService;
use App\Services\AvailabilityService;
use App\Services\NoShowPolicyService;
use App\Services\SettingsService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BookingController extends Controller
{
    public function __construct(
        private readonly AvailabilityService $availability,
        private readonly AppointmentBookingService $bookingService,
        private readonly NoShowPolicyService $noShowPolicy,
        private readonly SettingsService $settings,
    ) {}

    public function show(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if ($user && $user->isClient() && ! $user->hasCompletedProfile()) {
            $request->session()->put('auth.return_to', $request->getRequestUri());
            $request->session()->put('auth.return_context', 'booking');

            return redirect()->route('profile.complete.edit');
        }

        $client = $user?->client;
        $suspension = $client ? $this->noShowPolicy->getSuspensionSummary($client) : null;

        // Entry points: ?servicio=, ?barbero=, ?foto=, ?repetir=1, ?paso=, ?fecha=, ?hora=
        $preselectedServiceId = $request->integer('servicio') ?: null;
        $preselectedBarberId = $request->query('barbero') === 'any'
            ? 'any'
            : ($request->integer('barbero') ?: null);
        $preselectedDate = is_string($request->query('fecha')) ? $request->query('fecha') : null;
        $preselectedTime = is_string($request->query('hora')) ? $request->query('hora') : null;
        $requestedStep = max(1, min(5, $request->integer('paso', 1)));

        $photoId = $request->integer('foto') ?: null;
        if ($photoId !== null) {
            $photo = PortfolioPhoto::query()->whereKey($photoId)->where('is_visible', true)->first();
            if ($photo) {
                $preselectedServiceId = $preselectedServiceId ?? $photo->service_id;
                $preselectedBarberId = $preselectedBarberId ?? $photo->barber_id;
            }
        }

        $favoriteServiceId = null;
        $habitualBarberId = null;

        if ($client) {
            $favoriteServiceId = Appointment::query()
                ->where('client_id', $client->id)
                ->where('status', AppointmentStatus::Completed)
                ->selectRaw('service_id, COUNT(*) as total')
                ->groupBy('service_id')
                ->orderByDesc('total')
                ->value('service_id');

            $habitualBarberId = Appointment::query()
                ->where('client_id', $client->id)
                ->where('status', AppointmentStatus::Completed)
                ->selectRaw('barber_id, COUNT(*) as total')
                ->groupBy('barber_id')
                ->orderByDesc('total')
                ->value('barber_id');

            if ($request->boolean('repetir')) {
                $lastAppt = Appointment::query()
                    ->where('client_id', $client->id)
                    ->whereIn('status', [AppointmentStatus::Completed->value, AppointmentStatus::Confirmed->value])
                    ->latest('starts_at')
                    ->first();

                if ($lastAppt) {
                    $preselectedServiceId = $preselectedServiceId ?? $lastAppt->service_id;
                    $preselectedBarberId = $preselectedBarberId ?? $lastAppt->barber_id;
                    $requestedStep = 3;
                }
            }
        }

        $services = Service::query()
            ->where('is_active', true)
            ->orderBy('display_order')
            ->orderBy('id')
            ->get([
                'id',
                'name',
                'description',
                'category',
                'photo_path',
                'duration_minutes',
                'appointment_price',
                'walk_in_price',
                'is_package',
            ])
            ->sortBy(static fn (Service $s): array => [
                $s->id === $favoriteServiceId ? 0 : 1,
                $s->display_order,
                $s->id,
            ])
            ->map(static fn (Service $s): array => [
                'id' => $s->id,
                'name' => $s->name,
                'description' => $s->description,
                'category' => $s->category,
                'photo_path' => $s->photo_path,
                'duration_minutes' => $s->duration_minutes,
                'appointment_price' => $s->appointment_price,
                'walk_in_price' => $s->walk_in_price,
                'is_package' => $s->is_package,
                'is_favorite' => $s->id === $favoriteServiceId,
            ])
            ->values();

        $barbers = Barber::query()
            ->whereIn('status', [BarberStatus::Active->value, BarberStatus::OnLeave->value])
            ->whereHas('user', fn ($q) => $q->where('is_active', true))
            ->with(['user:id,name,avatar_path', 'services:id'])
            ->orderBy('display_order')
            ->orderBy('id')
            ->get()
            ->sortBy(static fn (Barber $b): array => [
                $b->id === $habitualBarberId ? 0 : 1,
                $b->status === BarberStatus::Active ? 0 : 1,
                $b->display_order,
                $b->id,
            ])
            ->map(function (Barber $b) use ($habitualBarberId): array {
                return [
                    'id' => $b->id,
                    'name' => $b->user->name ?? 'Barbero',
                    'avatar_path' => $b->user?->avatar_path,
                    'specialty' => $b->specialty,
                    'status' => $b->status->value,
                    'is_habitual' => $b->id === $habitualBarberId,
                    'service_ids' => $b->services->pluck('id')->values()->all(),
                    'absence_info' => $this->availability->getBarberAbsenceSummary($b),
                ];
            })
            ->values();

        $savedGuests = $client
            ? ClientGuest::query()
                ->where('client_id', $client->id)
                ->orderBy('name')
                ->pluck('name')
                ->values()
                ->all()
            : [];

        return Inertia::render('public/booking', [
            'services' => $services,
            'barbers' => $barbers,
            'savedGuests' => $savedGuests,
            'suspension' => $suspension,
            'bookingRules' => [
                'min_advance_hours' => $this->availability->minAdvanceHours(),
                'open_days_ahead' => $this->availability->openDaysAhead(),
                'cancel_min_hours' => $this->bookingService->cancelMinHours(),
                'tolerance_minutes' => $this->noShowPolicy->toleranceMinutes(),
            ],
            'business' => [
                'name' => (string) $this->settings->get('business.name', 'Barbería Jadhi'),
                'address' => (string) $this->settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
                'phone' => (string) $this->settings->get('business.phone', '9361033091'),
            ],
            'initial' => [
                'service_id' => $preselectedServiceId,
                'barber_id' => $preselectedBarberId,
                'date' => $preselectedDate,
                'time' => $preselectedTime,
                'step' => $requestedStep,
            ],
        ]);
    }

    public function calendar(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'barber_id' => ['nullable', 'string'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
        ]);

        $service = Service::query()->findOrFail((int) $validated['service_id']);
        $barber = $this->resolveBarberParam($validated['barber_id'] ?? null);

        $from = isset($validated['from'])
            ? CarbonImmutable::parse((string) $validated['from'])
            : CarbonImmutable::now()->startOfDay();

        $to = isset($validated['to'])
            ? CarbonImmutable::parse((string) $validated['to'])
            : $from->addDays(min(30, $this->availability->openDaysAhead()));

        return response()->json([
            'days' => $this->availability->getCalendarOverview($service, $barber, $from, $to),
        ]);
    }

    public function availability(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'barber_id' => ['nullable', 'string'],
            'date' => ['required', 'date'],
        ]);

        $service = Service::query()->findOrFail((int) $validated['service_id']);
        $barber = $this->resolveBarberParam($validated['barber_id'] ?? null);
        $date = CarbonImmutable::parse((string) $validated['date']);

        return response()->json(
            $this->availability->getSlotsForDate($service, $barber, $date),
        );
    }

    public function confirm(Request $request): JsonResponse|RedirectResponse
    {
        $user = $request->user();
        $client = $user->client()->first();

        if (! $client) {
            abort(403, 'Solo los clientes pueden confirmar citas desde este flujo.');
        }

        $validated = $request->validate([
            'service_id' => ['required', 'integer', 'exists:services,id'],
            'barber_id' => ['nullable', 'string'],
            'starts_at' => ['required', 'date'],
            'guest_name' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $service = Service::query()->where('is_active', true)->findOrFail((int) $validated['service_id']);
        $barber = $this->resolveBarberParam($validated['barber_id'] ?? null);
        $startsAt = CarbonImmutable::parse((string) $validated['starts_at']);

        try {
            $appointment = $this->bookingService->confirmBooking(
                client: $client,
                service: $service,
                barber: $barber,
                startsAt: $startsAt,
                guestName: $validated['guest_name'] ?? null,
                notes: $validated['notes'] ?? null,
                actor: $user,
            );

            if ($request->wantsJson() && ! $request->header('X-Inertia')) {
                return response()->json([
                    'confirmed' => true,
                    'appointment_id' => $appointment->id,
                    'redirect_url' => route('client.appointments'),
                    'message' => 'Tu cita quedó confirmada.',
                ], 201);
            }

            return redirect()->route('client.appointments')
                ->with('success', 'Tu cita quedó confirmada. Te enviamos el comprobante a tu correo.');
        } catch (ClientBookingSuspendedException $e) {
            return response()->json([
                'suspended' => true,
                'message' => $e->getMessage(),
                'suspension' => $e->suspensionSummary,
            ], 403);
        } catch (DuplicateServiceAppointmentException $e) {
            return response()->json([
                'duplicate' => true,
                'message' => $e->getMessage(),
                'existing_appointment' => [
                    'id' => $e->existingAppointment->id,
                    'starts_at' => $e->existingAppointment->starts_at->toISOString(),
                    'time' => $e->existingAppointment->starts_at->format('H:i'),
                    'barber_name' => $e->existingAppointment->barber->user->name ?? 'Barbero',
                    'service_name' => $e->existingAppointment->service->name ?? $service->name,
                ],
            ], 422);
        } catch (SlotConflictException $e) {
            $refreshed = $this->availability->getSlotsForDate(
                $service,
                $barber,
                CarbonImmutable::parse($e->date),
            );

            return response()->json([
                'conflict' => true,
                'message' => $e->getMessage(),
                'refreshed_availability' => $refreshed,
                'nearest_slots' => $e->nearestSlots,
            ], 409);
        }
    }

    private function resolveBarberParam(?string $raw): ?Barber
    {
        if ($raw === null || $raw === '' || $raw === 'any') {
            return null;
        }

        return Barber::query()->find((int) $raw);
    }
}
