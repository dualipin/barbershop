<?php

use App\Enums\BarberStatus;
use App\Enums\ProductType;
use App\Enums\PromotionType;
use App\Models\Barber;
use App\Models\PortfolioPhoto;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\Service;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed();
});

it('hides empty sections on public index and shows only active non-empty sections', function () {
    // Initially no portfolio photos, no retail products, no promotions, and no active barbers
    $this->get('/')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->has('gallery', 0)
            ->has('barbers', 0)
            ->has('products', 0)
            ->has('promotions', 0)
        );

    $service = Service::create([
        'name' => 'Corte Clásico',
        'duration_minutes' => 30,
        'appointment_price' => '150.00',
        'walk_in_price' => '180.00',
        'is_active' => true,
    ]);

    $activeBarberUser = User::factory()->barber()->create(['name' => 'Carlos']);
    $activeBarber = Barber::create([
        'user_id' => $activeBarberUser->id,
        'specialty' => 'Fades',
        'status' => BarberStatus::Active,
    ]);
    $activeBarber->services()->attach($service->id);

    $inactiveBarberUser = User::factory()->barber()->create(['name' => 'Baja']);
    Barber::create([
        'user_id' => $inactiveBarberUser->id,
        'status' => BarberStatus::Inactive,
    ]);

    $admin = User::query()->where('username', 'ADMIN')->firstOrFail();

    PortfolioPhoto::create([
        'barber_id' => $activeBarber->id,
        'service_id' => $service->id,
        'uploaded_by_user_id' => $admin->id,
        'photo_path' => '/storage/portfolio/cut1.jpg',
        'title' => 'Fade limpio',
        'is_visible' => true,
    ]);

    Product::create([
        'name' => 'Pomada Mate',
        'type' => ProductType::Retail,
        'price' => '180.00',
        'stock' => 5,
        'min_stock' => 2,
        'unit' => 'pz',
        'is_active' => true,
    ]);

    Promotion::create([
        'name' => 'Promo Activa',
        'type' => PromotionType::Percentage,
        'value' => 15,
        'starts_at' => now()->subDay()->toDateString(),
        'ends_at' => now()->addDays(5)->toDateString(),
        'is_active' => true,
        'applies_to_all' => true,
    ]);

    // Expired promo should not appear
    Promotion::create([
        'name' => 'Promo Expirada',
        'type' => PromotionType::Percentage,
        'value' => 50,
        'starts_at' => now()->subDays(10)->toDateString(),
        'ends_at' => now()->subDays(2)->toDateString(),
        'is_active' => true,
        'applies_to_all' => true,
    ]);

    $this->get('/')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->has('gallery', 1)
            ->has('barbers', 1)
            ->where('barbers.0.name', 'Carlos')
            ->has('products', 1)
            ->has('promotions', 1)
            ->where('promotions.0.name', 'Promo Activa')
        );
});
