<?php

namespace App\Http\Controllers;

use App\Enums\BarberStatus;
use App\Enums\ProductType;
use App\Models\Barber;
use App\Models\PortfolioPhoto;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\Review;
use App\Models\Service;
use App\Services\AvailabilityService;
use App\Services\SettingsService;
use Carbon\CarbonImmutable;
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
        $today = CarbonImmutable::now()->toDateString();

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
            ->withCount(['reviews as visible_reviews_count' => fn ($q) => $q->where('is_visible', true)])
            ->withAvg(['reviews as visible_reviews_avg' => fn ($q) => $q->where('is_visible', true)], 'rating')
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
                    'avg_rating' => $barber->getAttribute('visible_reviews_avg') !== null ? round((float) $barber->getAttribute('visible_reviews_avg'), 1) : null,
                    'reviews_count' => (int) ($barber->visible_reviews_count ?? 0),
                    'services' => $barber->services->map(static fn (Service $s): array => [
                        'id' => $s->id,
                        'name' => $s->name,
                    ])->values()->all(),
                    'absence_info' => $absence,
                ];
            })
            ->values();

        $barbersByService = [];
        foreach ($barbers as $b) {
            foreach ($b['services'] as $s) {
                $barbersByService[$s['id']][] = [
                    'id' => $b['id'],
                    'name' => $b['name'],
                ];
            }
        }

        $gallery = PortfolioPhoto::query()
            ->where('is_visible', true)
            ->whereHas('service', fn ($q) => $q->where('is_active', true))
            ->whereHas('barber', fn ($q) => $q->whereIn('status', [BarberStatus::Active->value, BarberStatus::OnLeave->value]))
            ->with([
                'barber.user:id,name',
                'service:id,name,description,appointment_price,walk_in_price,duration_minutes',
            ])
            ->latest('id')
            ->get()
            ->map(static fn (PortfolioPhoto $photo): array => [
                'id' => $photo->id,
                'photo_path' => $photo->photo_path,
                'title' => $photo->title ?: ($photo->service->name ?? 'Corte'),
                'barber_id' => $photo->barber_id,
                'barber_name' => $photo->barber->user->name ?? 'Barbero',
                'service_id' => $photo->service_id,
                'service_name' => $photo->service->name ?? 'Servicio',
                'service_description' => $photo->service->description,
                'duration_minutes' => $photo->service->duration_minutes ?? 30,
                'appointment_price' => (float) ($photo->service->appointment_price ?? 0),
                'walk_in_price' => (float) ($photo->service->walk_in_price ?? 0),
                'service_barbers' => $barbersByService[$photo->service_id] ?? [],
            ])
            ->values();

        $products = Product::query()
            ->where('type', ProductType::Retail)
            ->where('is_active', true)
            ->whereRaw('(stock - stock_reserved) > 0')
            ->orderBy('name')
            ->get(['id', 'name', 'description', 'photo_path', 'category', 'price', 'stock', 'stock_reserved', 'unit'])
            ->map(static fn (Product $p): array => [
                'id' => $p->id,
                'name' => $p->name,
                'description' => $p->description,
                'photo_path' => $p->photo_path,
                'category' => $p->category,
                'price' => (float) $p->price,
                'available_stock' => $p->availableStock(),
                'unit' => $p->unit,
            ])
            ->values();

        $promotions = Promotion::query()
            ->where('is_active', true)
            ->whereDate('starts_at', '<=', $today)
            ->whereDate('ends_at', '>=', $today)
            ->where(function ($q): void {
                $q->whereNull('max_uses')->orWhereColumn('uses_count', '<', 'max_uses');
            })
            ->orderBy('ends_at')
            ->get()
            ->map(static fn (Promotion $promo): array => [
                'id' => $promo->id,
                'name' => $promo->name,
                'description' => $promo->description,
                'type' => $promo->type->value,
                'type_label' => $promo->type->label(),
                'value' => (float) $promo->value,
                'coupon_code' => $promo->coupon_code,
                'ends_at_label' => $promo->ends_at->format('d/m/Y'),
                'image_path' => $promo->image_path,
            ])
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
                'map_lat' => (string) $this->settings->get('business.map_lat', '17.8939'),
                'map_lng' => (string) $this->settings->get('business.map_lng', '-92.4678'),
                'facebook_url' => (string) $this->settings->get('business.facebook_url', ''),
                'instagram_url' => (string) $this->settings->get('business.instagram_url', ''),
                'tiktok_url' => (string) $this->settings->get('business.tiktok_url', ''),
            ],
            'gallery' => $gallery,
            'services' => $services,
            'barbers' => $barbers,
            'products' => $products,
            'promotions' => $promotions,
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

        $reviews = Review::query()
            ->where('barber_id', $barber->id)
            ->where('is_visible', true)
            ->with('client:id,name')
            ->latest('id')
            ->limit(25)
            ->get()
            ->map(static fn (Review $r): array => [
                'id' => $r->id,
                'client_name' => $r->client->name ?? 'Cliente',
                'rating' => $r->rating,
                'comment' => $r->comment,
                'admin_reply' => $r->admin_reply,
                'created_at_label' => $r->created_at?->format('d/m/Y'),
            ])
            ->values();

        $avgRating = Review::query()
            ->where('barber_id', $barber->id)
            ->where('is_visible', true)
            ->avg('rating');

        $reviewsCount = Review::query()
            ->where('barber_id', $barber->id)
            ->where('is_visible', true)
            ->count();

        $portfolioPhotos = PortfolioPhoto::query()
            ->where('barber_id', $barber->id)
            ->where('is_visible', true)
            ->with('service:id,name')
            ->latest('id')
            ->get()
            ->map(static fn (PortfolioPhoto $p): array => [
                'id' => $p->id,
                'photo_path' => $p->photo_path,
                'title' => $p->title ?: ($p->service->name ?? 'Corte'),
                'service_name' => $p->service->name ?? 'Servicio',
            ])
            ->values();

        return Inertia::render('public/barber-profile', [
            'barber' => [
                'id' => $barber->id,
                'name' => $barber->user->name ?? 'Barbero',
                'avatar_path' => $barber->user->avatar_path,
                'specialty' => $barber->specialty,
                'bio' => $barber->bio,
                'status' => $barber->status->value,
                'avg_rating' => $avgRating !== null ? round((float) $avgRating, 1) : null,
                'reviews_count' => $reviewsCount,
                'services' => $barber->services->map(static fn (Service $s): array => [
                    'id' => $s->id,
                    'name' => $s->name,
                    'duration_minutes' => $s->duration_minutes,
                    'appointment_price' => $s->appointment_price,
                    'walk_in_price' => $s->walk_in_price,
                ])->values()->all(),
                'absence_info' => $absence,
                'reviews' => $reviews,
                'portfolio_photos' => $portfolioPhotos,
            ],
        ]);
    }
}
