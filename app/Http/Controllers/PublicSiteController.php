<?php

namespace App\Http\Controllers;

use App\Enums\BarberStatus;
use App\Models\Barber;
use App\Models\Service;
use App\Services\AvailabilityService;
use App\Services\SettingsService;
use Inertia\Inertia;
use Inertia\Response;

class PublicSiteController extends Controller
{
    public function __construct(
        private readonly SettingsService $settings,
        private readonly AvailabilityService $availability,
    ) {}

    public function home(): Response
    {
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
            ]);

        $barbers = Barber::query()
            ->whereIn('status', [BarberStatus::Active->value, BarberStatus::OnLeave->value])
            ->whereHas('user', fn ($q) => $q->where('is_active', true))
            ->with([
                'user:id,name,avatar_path',
                'services' => fn ($q) => $q->where('is_active', true)->select('services.id', 'services.name'),
            ])
            ->orderBy('display_order')
            ->orderBy('id')
            ->get()
            ->map(function (Barber $barber): array {
                $absence = $this->availability->getBarberAbsenceSummary($barber);

                return [
                    'id' => $barber->id,
                    'name' => $barber->user->name ?? 'Barbero',
                    'avatar_path' => $barber->user?->avatar_path,
                    'specialty' => $barber->specialty,
                    'bio' => $barber->bio,
                    'status' => $barber->status->value,
                    'services' => $barber->services->map(static fn (Service $s): array => [
                        'id' => $s->id,
                        'name' => $s->name,
                    ])->values()->all(),
                    'absence_info' => $absence,
                ];
            })
            ->values();

        return Inertia::render('welcome', [
            'business' => [
                'name' => (string) $this->settings->get('business.name', 'Barbería Jadhi'),
                'slogan' => (string) $this->settings->get('business.slogan', 'Precisión, filo y oficio en cada corte.'),
                'welcome_text' => (string) $this->settings->get('business.welcome_text', 'Bienvenido a Barbería Jadhi. Reserva tu lugar en segundos o visítanos directamente en el local.'),
                'address' => (string) $this->settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
                'phone' => (string) $this->settings->get('business.phone', '9361033091'),
                'hours_summary' => (string) $this->settings->get('business.hours_summary', '9:00 a.m. – 6:00 p.m.'),
                'logo_path' => (string) $this->settings->get('business.logo_path', ''),
            ],
            'services' => $services,
            'barbers' => $barbers,
        ]);
    }

    public function showBarber(Barber $barber): Response
    {
        $barber->loadMissing([
            'user:id,name,avatar_path,is_active',
            'services' => fn ($q) => $q->where('is_active', true)->orderBy('display_order'),
        ]);

        if ($barber->status === BarberStatus::Inactive || ! $barber->user?->is_active) {
            abort(404);
        }

        $absence = $this->availability->getBarberAbsenceSummary($barber);

        return Inertia::render('public/barber-profile', [
            'barber' => [
                'id' => $barber->id,
                'name' => $barber->user->name ?? 'Barbero',
                'avatar_path' => $barber->user->avatar_path,
                'specialty' => $barber->specialty,
                'bio' => $barber->bio,
                'status' => $barber->status->value,
                'services' => $barber->services->map(static fn (Service $s): array => [
                    'id' => $s->id,
                    'name' => $s->name,
                    'duration_minutes' => $s->duration_minutes,
                    'appointment_price' => $s->appointment_price,
                    'walk_in_price' => $s->walk_in_price,
                ])->values()->all(),
                'absence_info' => $absence,
            ],
        ]);
    }
}
