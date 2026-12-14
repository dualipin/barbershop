<?php

use App\Enums\AppointmentStatus;
use App\Enums\BarberStatus;
use App\Enums\DeliveryType;
use App\Enums\OrderPaymentOption;
use App\Enums\OrderStatus;
use App\Enums\ProductType;
use App\Enums\SaleStatus;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\Client;
use App\Models\ClientGuest;
use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use App\Models\Sale;
use App\Models\Service;
use App\Models\User;
use Carbon\CarbonImmutable;
use Inertia\Testing\AssertableInertia as Assert;

test('admin global search finds clients, appointments, barbers, services, and products and blocks barbers', function () {
    $admin = User::factory()->admin()->create();
    $barberUser = User::factory()->barber()->create(['name' => 'Barbero Buscador']);
    $barber = Barber::create(['user_id' => $barberUser->id, 'status' => BarberStatus::Active, 'specialty' => 'Navaja Jadhi']);

    $service = Service::create([
        'name' => 'Corte Jadhi Especial',
        'duration_minutes' => 30,
        'appointment_price' => 250,
        'walk_in_price' => 270,
        'is_active' => true,
    ]);

    Product::create([
        'name' => 'Pomada Jadhi',
        'type' => ProductType::Retail,
        'price' => 190,
        'stock' => 5,
        'min_stock' => 1,
        'unit' => 'pza',
        'is_active' => true,
    ]);

    $client = Client::create(['name' => 'Jadhi Cliente', 'phone' => '9365558899']);
    Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'service_id' => $service->id,
        'starts_at' => CarbonImmutable::now()->addDay()->setTime(11, 0),
        'ends_at' => CarbonImmutable::now()->addDay()->setTime(11, 30),
        'status' => AppointmentStatus::Confirmed,
        'quoted_price' => 250,
    ]);

    $res = $this->actingAs($admin)->getJson('/admin/buscar?q=Jadhi');
    $res->assertOk()
        ->assertJsonCount(1, 'clients')
        ->assertJsonCount(1, 'appointments')
        ->assertJsonCount(1, 'barbers')
        ->assertJsonCount(1, 'services')
        ->assertJsonCount(1, 'products');

    // Phone search
    $this->actingAs($admin)->getJson('/admin/buscar?q=9365558899')
        ->assertOk()
        ->assertJsonPath('clients.0.id', $client->id);

    // Barber privacy check
    $this->actingAs($barberUser)->getJson('/admin/buscar?q=Jadhi')->assertForbidden();
});

test('admin can merge duplicate client profiles preserving full history and recording immutable audit log', function () {
    $admin = User::factory()->admin()->create();
    $barberUser = User::factory()->barber()->create();
    $barber = Barber::create(['user_id' => $barberUser->id, 'status' => BarberStatus::Active]);
    $service = Service::create([
        'name' => 'Corte Base',
        'duration_minutes' => 30,
        'appointment_price' => 200,
        'walk_in_price' => 220,
        'is_active' => true,
    ]);

    $provisional = Client::create([
        'name' => 'Juan Sin Cita',
        'phone' => '9360001234',
        'is_provisional' => true,
    ]);
    ClientGuest::create(['client_id' => $provisional->id, 'name' => 'Hijo de Juan']);

    $clientUser = User::factory()->client()->create(['name' => 'Juan Registrado', 'email' => 'juan@example.com']);
    $registered = Client::create([
        'user_id' => $clientUser->id,
        'name' => 'Juan Registrado',
        'email' => 'juan@example.com',
        'is_provisional' => false,
    ]);

    $now = CarbonImmutable::now();
    $appt = Appointment::create([
        'client_id' => $provisional->id,
        'barber_id' => $barber->id,
        'service_id' => $service->id,
        'starts_at' => $now->subDays(2),
        'ends_at' => $now->subDays(2)->addMinutes(30),
        'status' => AppointmentStatus::NoShow,
        'quoted_price' => 200,
    ]);
    $sale = Sale::create([
        'receipt_number' => 'REC-MRG-1',
        'client_id' => $provisional->id,
        'barber_id' => $barber->id,
        'created_by_user_id' => $admin->id,
        'status' => SaleStatus::Paid,
        'subtotal' => 200,
        'discount_total' => 0,
        'tip_amount' => 0,
        'total' => 200,
        'paid_at' => $now->subDay(),
    ]);
    $order = Order::create([
        'order_number' => 'ORD-MRG-1',
        'client_id' => $provisional->id,
        'status' => OrderStatus::Pending,
        'delivery_type' => DeliveryType::Pickup,
        'payment_option' => OrderPaymentOption::OnDelivery,
        'subtotal' => 150,
        'shipping_cost' => 0,
        'discount_total' => 0,
        'total' => 150,
    ]);
    $review = Review::create([
        'client_id' => $provisional->id,
        'barber_id' => $barber->id,
        'rating' => 5,
        'comment' => 'Excelente',
        'is_visible' => true,
    ]);

    $this->actingAs($admin)
        ->post('/admin/clientes/fusionar', [
            'source_client_id' => $provisional->id,
            'target_client_id' => $registered->id,
        ])
        ->assertRedirect();

    $provisional->refresh();
    $registered->refresh();

    expect($provisional->trashed())->toBeTrue();
    expect($provisional->merged_into_client_id)->toBe($registered->id);
    expect($registered->phone)->toBe('9360001234');
    expect($appt->fresh()->client_id)->toBe($registered->id);
    expect($sale->fresh()->client_id)->toBe($registered->id);
    expect($order->fresh()->client_id)->toBe($registered->id);
    expect($review->fresh()->client_id)->toBe($registered->id);
    expect(ClientGuest::query()->where('client_id', $registered->id)->where('name', 'Hijo de Juan')->exists())->toBeTrue();

    // Audit log check & immutability
    $log = AuditLog::query()->where('action', 'client.merged')->latest('id')->first();
    expect($log)->not->toBeNull();
    expect(fn () => $log->update(['description' => 'Alterado']))->toThrow(LogicException::class);
    expect(fn () => $log->delete())->toThrow(LogicException::class);

    // Filter audit log by user and action
    $this->actingAs($admin)
        ->get('/admin/bitacora?user_id='.$admin->id.'&action=client.merged')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/audit-logs')
            ->has('logs.data', 1)
        );
});
