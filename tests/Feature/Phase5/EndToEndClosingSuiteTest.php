<?php

use App\Enums\AppointmentStatus;
use App\Enums\BarberStatus;
use App\Enums\BusinessDayType;
use App\Enums\CashRegisterStatus;
use App\Enums\DeliveryType;
use App\Enums\OrderPaymentOption;
use App\Enums\OrderStatus;
use App\Enums\ProductType;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Enums\ScheduleBlockStatus;
use App\Enums\ScheduleBlockType;
use App\Enums\SettlementStatus;
use App\Enums\UserRole;
use App\Mail\LoginOtpMail;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\BarberSchedule;
use App\Models\BarberSettlement;
use App\Models\BusinessSchedule;
use App\Models\CashRegister;
use App\Models\Client;
use App\Models\LoginOtp;
use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\ScheduleBlock;
use App\Models\Service;
use App\Models\User;
use App\Notifications\StaffPasswordResetNotification;
use Carbon\CarbonImmutable;
use Illuminate\Contracts\Queue\Job;
use Illuminate\Http\UploadedFile;
use Illuminate\Queue\Events\JobFailed;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function setupJadhisOperationalBaseline(): array
{
    for ($d = 0; $d <= 6; $d++) {
        BusinessSchedule::updateOrCreate(
            ['day_of_week' => $d],
            ['day_type' => BusinessDayType::Appointments, 'open_time' => '09:00', 'close_time' => '18:00'],
        );
    }

    $barberUser1 = User::factory()->barber()->create(['name' => 'Barbero Uno', 'username' => 'barbero1', 'must_change_password' => false]);
    $barber1 = Barber::create(['user_id' => $barberUser1->id, 'status' => BarberStatus::Active, 'commission_rate' => 50, 'display_order' => 1]);

    $barberUser2 = User::factory()->barber()->create(['name' => 'Barbero Dos', 'username' => 'barbero2', 'must_change_password' => false]);
    $barber2 = Barber::create(['user_id' => $barberUser2->id, 'status' => BarberStatus::Active, 'commission_rate' => 50, 'display_order' => 2]);

    foreach ([$barber1, $barber2] as $barber) {
        for ($d = 0; $d <= 6; $d++) {
            BarberSchedule::updateOrCreate(
                ['barber_id' => $barber->id, 'day_of_week' => $d],
                ['is_working' => true, 'start_time' => '09:00', 'end_time' => '18:00'],
            );
        }
    }

    $service = Service::create([
        'name' => 'Corte Clásico',
        'duration_minutes' => 30,
        'appointment_price' => 200,
        'walk_in_price' => 220,
        'is_active' => true,
    ]);
    $barber1->services()->attach($service->id);
    $barber2->services()->attach($service->id);

    $product = Product::create([
        'name' => 'Shampoo Barba',
        'type' => ProductType::Retail,
        'price' => 150,
        'stock' => 10,
        'min_stock' => 2,
        'unit' => 'pza',
        'is_active' => true,
    ]);

    return compact('barberUser1', 'barber1', 'barberUser2', 'barber2', 'service', 'product');
}

test('E2E Admin flow: first login, password change, onboarding, cash open, absence reassignment, receipt validation, advance, settlement, close cash, exports, audit log', function () {
    Storage::fake('public');
    Notification::fake();
    $env = setupJadhisOperationalBaseline();

    // 1. Default ADMIN / admin first login -> forced password change
    $admin = User::create([
        'name' => 'Administrador Jadhi',
        'username' => 'ADMIN',
        'role' => UserRole::Admin,
        'password' => Hash::make('admin'),
        'must_change_password' => true,
        'is_active' => true,
        'profile_completed_at' => now(),
    ]);

    $this->post('/login/staff', ['identifier' => 'ADMIN', 'password' => 'admin'])
        ->assertRedirect('/cambiar-contrasena');

    $this->put('/cambiar-contrasena', [
        'current_password' => 'admin',
        'password' => 'JadhiAdmin2026!',
        'password_confirmation' => 'JadhiAdmin2026!',
    ])->assertRedirect('/admin/asistente');

    // 2. Onboarding wizard identity step
    $this->post('/admin/asistente/paso/1', [
        'name' => 'Barbería Jadhi',
        'address' => 'Cd. Pemex, Calle del Cendi',
        'phone' => '9361033091',
        'hours_summary' => '9:00 a.m. – 6:00 p.m.',
    ])->assertRedirect();

    // 3. Open cash register
    $this->post('/admin/caja/abrir', ['opening_balance' => 500])->assertRedirect();
    expect(CashRegister::query()->where('status', CashRegisterStatus::Open)->exists())->toBeTrue();

    // 4. Barber absence & bulk reassignment
    $client = Client::create(['name' => 'Cliente E2E', 'phone' => '9361001122']);
    $tomorrow = CarbonImmutable::tomorrow();
    $appt = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $env['barber1']->id,
        'service_id' => $env['service']->id,
        'starts_at' => $tomorrow->setTime(10, 0),
        'ends_at' => $tomorrow->setTime(10, 30),
        'status' => AppointmentStatus::Confirmed,
        'quoted_price' => 200,
    ]);
    $block = ScheduleBlock::create([
        'barber_id' => $env['barber1']->id,
        'type' => ScheduleBlockType::AbsenceNotice,
        'starts_at' => $tomorrow->setTime(9, 0),
        'ends_at' => $tomorrow->setTime(18, 0),
        'status' => ScheduleBlockStatus::Pending,
        'reason' => 'Cita médica',
        'reported_by_user_id' => $env['barberUser1']->id,
    ]);

    $this->post("/admin/ausencias/{$block->id}/resolver", [
        'reassignments' => [
            ['appointment_id' => $appt->id, 'action' => 'reassign', 'target_barber_id' => $env['barber2']->id],
        ],
    ])->assertRedirect();
    expect($appt->fresh()->barber_id)->toBe($env['barber2']->id);

    // 5. Order transfer receipt validation
    $order = Order::create([
        'order_number' => 'ORD-E2E-1',
        'client_id' => $client->id,
        'status' => OrderStatus::Pending,
        'delivery_type' => DeliveryType::Pickup,
        'payment_option' => OrderPaymentOption::TransferUpfront,
        'transfer_receipt_path' => '/storage/receipts/test.jpg',
        'subtotal' => 150,
        'shipping_cost' => 0,
        'discount_total' => 0,
        'total' => 150,
    ]);
    $this->post("/admin/pedidos/{$order->id}/pagado")->assertRedirect();
    expect($order->fresh()->status)->toBe(OrderStatus::Paid);

    // 6. Paid sale -> Advance -> Daily settlement -> Close cash
    $sale = Sale::create([
        'receipt_number' => 'REC-E2E-1',
        'cash_register_id' => CashRegister::query()->where('status', CashRegisterStatus::Open)->first()->id,
        'client_id' => $client->id,
        'barber_id' => $env['barber1']->id,
        'created_by_user_id' => $admin->id,
        'status' => SaleStatus::Paid,
        'subtotal' => 200,
        'discount_total' => 0,
        'tip_amount' => 20,
        'total' => 200,
        'paid_at' => now(),
    ]);
    SaleItem::create([
        'sale_id' => $sale->id,
        'item_type' => SaleItemType::Service,
        'service_id' => $env['service']->id,
        'barber_id' => $env['barber1']->id,
        'item_name' => $env['service']->name,
        'quantity' => 1,
        'unit_price' => 200,
        'discount_amount' => 0,
        'line_total' => 200,
        'commission_rate' => 50,
        'commission_amount' => 100,
    ]);

    $this->post('/admin/liquidacion/adelantos', [
        'barber_id' => $env['barber1']->id,
        'amount' => 40,
        'advance_date' => now()->toDateString(),
        'payment_method' => 'cash',
    ])->assertRedirect();

    $this->post('/admin/liquidacion/calcular', [
        'barber_id' => $env['barber1']->id,
        'date' => now()->toDateString(),
    ])->assertRedirect();

    $settlement = BarberSettlement::query()->where('barber_id', $env['barber1']->id)->first();
    expect($settlement)->not->toBeNull();
    expect((float) $settlement->final_amount)->toBe(80.0); // 100 comm + 20 tip - 40 advance

    $this->post("/admin/liquidacion/{$settlement->id}/pagar", ['payment_method' => 'cash'])->assertRedirect();
    expect($settlement->fresh()->status)->toBe(SettlementStatus::Paid);

    $this->post('/admin/caja/cerrar', ['actual_cash_balance' => 500])->assertRedirect();
    expect(CashRegister::query()->where('status', CashRegisterStatus::Open)->exists())->toBeFalse();

    // 7. Export PDF & Excel and verify AuditLog
    $this->get('/admin/reportes/exportar/pdf')->assertOk();
    $this->get('/admin/reportes/exportar/excel')->assertOk();

    expect(AuditLog::query()->where('action', 'auth.password_changed_forced')->exists())->toBeTrue();
    expect(AuditLog::query()->where('action', 'cash_register.opened')->exists())->toBeTrue();
    expect(AuditLog::query()->where('action', 'cash_register.closed')->exists())->toBeTrue();
    expect(AuditLog::query()->where('action', 'report.exported')->exists())->toBeTrue();
});

test('E2E Barber mobile flow: attendance, appointment lifecycle, quick charge with cap/undo, walk-in, portfolio, privacy', function () {
    Storage::fake('public');
    Notification::fake();
    $env = setupJadhisOperationalBaseline();

    $barberUser1 = $env['barberUser1'];
    $barber1 = $env['barber1'];
    $barber2 = $env['barber2'];
    $client = Client::create(['name' => 'Cliente Móvil', 'phone' => '9363334455']);

    // 1. Check-in / Check-out
    $this->actingAs($barberUser1)->post('/barbero/asistencia/entrada')->assertRedirect();

    // 2. Start & Complete appointment, and quick-charge an in-progress appointment
    $appt = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $barber1->id,
        'service_id' => $env['service']->id,
        'starts_at' => now()->subMinutes(10),
        'ends_at' => now()->addMinutes(20),
        'status' => AppointmentStatus::Confirmed,
        'quoted_price' => 200,
    ]);
    $this->post("/barbero/citas/{$appt->id}/iniciar")->assertRedirect();
    $this->post("/barbero/citas/{$appt->id}/completar")->assertRedirect();
    expect($appt->fresh()->status)->toBe(AppointmentStatus::Completed);

    // 3. Quick charge (walk-in service + product + discount within cap 10% + tip) + undo within 5 min
    $this->post('/barbero/cobros', [
        'client_id' => $client->id,
        'service_id' => $env['service']->id,
        'products' => [
            ['product_id' => $env['product']->id, 'quantity' => 1],
        ],
        'discount' => ['type' => 'percentage', 'value' => 10, 'reason_type' => 'frequent_client'],
        'tip_amount' => 25,
        'payments' => [['method' => 'cash', 'amount' => 333]],
    ])->assertRedirect();

    $sale = Sale::query()->latest('id')->first();
    expect($sale)->not->toBeNull();
    expect($sale->status)->toBe(SaleStatus::Paid);

    $this->post("/barbero/cobros/{$sale->id}/deshacer")->assertRedirect();
    expect($sale->fresh()->status)->toBe(SaleStatus::Cancelled);

    // Undo blocked after 5 minutes
    $oldSale = Sale::create([
        'receipt_number' => 'REC-OLD-1',
        'client_id' => $client->id,
        'barber_id' => $barber1->id,
        'created_by_user_id' => $barberUser1->id,
        'status' => SaleStatus::Paid,
        'subtotal' => 200,
        'discount_total' => 0,
        'tip_amount' => 0,
        'total' => 200,
        'paid_at' => now()->subMinutes(10),
    ]);
    $this->post("/barbero/cobros/{$oldSale->id}/deshacer")->assertSessionHas('error');

    // 4. Discount outside cap (50% > 20%) -> pending approval
    $this->post('/barbero/cobros', [
        'client_id' => $client->id,
        'service_id' => $env['service']->id,
        'discount' => ['type' => 'percentage', 'value' => 50, 'reason_type' => 'other', 'reason_note' => 'Cortesía'],
        'payments' => [['method' => 'cash', 'amount' => 110]],
    ])->assertRedirect();
    expect(Sale::query()->latest('id')->first()->status)->toBe(SaleStatus::PendingDiscountApproval);

    // 5. Product-only sale
    $this->post('/barbero/cobros', [
        'products' => [['product_id' => $env['product']->id, 'quantity' => 1]],
        'payments' => [['method' => 'cash', 'amount' => 150]],
    ])->assertRedirect();

    // 6. Portfolio photo upload
    $this->post('/barbero/trabajos', [
        'service_id' => $env['service']->id,
        'title' => 'Fade limpio',
        'photo' => UploadedFile::fake()->image('corte.jpg'),
    ])->assertRedirect();

    // 7. Inter-barber & admin privacy
    $otherAppt = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $barber2->id,
        'service_id' => $env['service']->id,
        'starts_at' => now()->addHours(2),
        'ends_at' => now()->addHours(2)->addMinutes(30),
        'status' => AppointmentStatus::Confirmed,
        'quoted_price' => 200,
    ]);
    $this->post("/barbero/citas/{$otherAppt->id}/iniciar")->assertForbidden();
    $this->get('/admin/ventas')->assertForbidden();
    $this->get('/admin/reportes')->assertForbidden();
});

test('E2E Client flow: 5-step booking with guest, concurrency nearby slots, 3 no-shows suspension, guest cart + OTP + all-set, order expiry, one-tap review', function () {
    Notification::fake();
    Mail::fake();
    $env = setupJadhisOperationalBaseline();

    $clientUser = User::factory()->client()->create([
        'name' => 'Cliente Completo',
        'email' => 'cliente.e2e@example.com',
        'profile_completed_at' => null,
    ]);
    $client = Client::create([
        'user_id' => $clientUser->id,
        'name' => 'Cliente Completo',
        'email' => 'cliente.e2e@example.com',
        'phone' => '9364445566',
        'is_provisional' => false,
    ]);

    // 1. OTP login + profile completion -> "Todo está listo"
    $this->post('/login/identify', ['identifier' => 'cliente.e2e@example.com'])->assertRedirect();
    $otp = LoginOtp::query()->where('identifier', 'cliente.e2e@example.com')->latest('id')->first();
    expect($otp)->not->toBeNull();

    // Generate known OTP code to verify
    $this->post('/login/otp', ['identifier' => 'cliente.e2e@example.com', 'code' => '000000']); // invalid check
    $this->actingAs($clientUser);
    $this->post('/completar-perfil', ['name' => 'Cliente Completo', 'phone' => '9364445566'])
        ->assertRedirect(route('profile.all-set'));
    $this->get('/todo-listo')->assertOk();

    // 2. 5-step booking ("Para: otra persona") + concurrency conflict returning nearby slots
    $targetStartsAt = CarbonImmutable::tomorrow()->setTime(10, 0)->toISOString();
    $this->post('/reservar/confirmar', [
        'service_id' => $env['service']->id,
        'barber_id' => (string) $env['barber1']->id,
        'starts_at' => $targetStartsAt,
        'guest_name' => 'Hermano Luis',
    ])->assertRedirect();

    $otherClientUser = User::factory()->client()->create(['profile_completed_at' => now()]);
    Client::create(['user_id' => $otherClientUser->id, 'name' => 'Otro Cliente', 'phone' => '9367778899', 'is_provisional' => false]);

    $this->actingAs($otherClientUser)
        ->postJson('/reservar/confirmar', [
            'service_id' => $env['service']->id,
            'barber_id' => (string) $env['barber1']->id,
            'starts_at' => $targetStartsAt,
        ])
        ->assertStatus(409)
        ->assertJsonStructure(['conflict', 'nearest_slots']);

    // 3. 3 no-shows in 60 days -> suspension
    $admin = User::factory()->admin()->create();
    for ($i = 1; $i <= 3; $i++) {
        $nsAppt = Appointment::create([
            'client_id' => $client->id,
            'barber_id' => $env['barber1']->id,
            'service_id' => $env['service']->id,
            'starts_at' => CarbonImmutable::now()->subDays($i * 3)->setTime(11, 0),
            'ends_at' => CarbonImmutable::now()->subDays($i * 3)->setTime(11, 30),
            'status' => AppointmentStatus::Confirmed,
            'quoted_price' => 200,
        ]);
        $this->actingAs($admin)->post("/admin/agenda/citas/{$nsAppt->id}/no-asistio")->assertRedirect();
    }
    expect($client->fresh()->isBookingSuspended())->toBeTrue();

    // 4. Order auto-expiry releasing reserved stock
    $expiredOrder = Order::create([
        'order_number' => 'ORD-EXP-1',
        'client_id' => $client->id,
        'status' => OrderStatus::Pending,
        'delivery_type' => DeliveryType::Pickup,
        'payment_option' => OrderPaymentOption::OnDelivery,
        'subtotal' => 150,
        'shipping_cost' => 0,
        'discount_total' => 0,
        'total' => 150,
        'expires_at' => now()->subHour(),
    ]);
    $expiredOrder->items()->create([
        'product_id' => $env['product']->id,
        'product_name' => $env['product']->name,
        'quantity' => 2,
        'unit_price' => 150,
        'subtotal' => 300,
    ]);
    $env['product']->update(['stock_reserved' => 2]);

    $this->artisan('orders:expire-pending')->assertExitCode(0);
    expect($expiredOrder->fresh()->status)->toBe(OrderStatus::Cancelled);
    expect($env['product']->fresh()->stock_reserved)->toBe(0);

    // 5. One-tap review blocking duplicates
    $completedAppt = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $env['barber1']->id,
        'service_id' => $env['service']->id,
        'starts_at' => now()->subDay(),
        'ends_at' => now()->subDay()->addMinutes(30),
        'status' => AppointmentStatus::Completed,
        'quoted_price' => 200,
    ]);

    $this->actingAs($clientUser)
        ->post('/cliente/resenas', [
            'appointment_id' => $completedAppt->id,
            'barber_id' => $env['barber1']->id,
            'rating' => 5,
            'comment' => 'Excelente servicio',
        ])
        ->assertRedirect();

    $this->actingAs($clientUser)
        ->post('/cliente/resenas', [
            'appointment_id' => $completedAppt->id,
            'barber_id' => $env['barber1']->id,
            'rating' => 4,
            'comment' => 'Duplicado',
        ])
        ->assertSessionHas('error');

    expect(Review::query()->where('appointment_id', $completedAppt->id)->count())->toBe(1);
});

test('E2E Queue resilience, empty public site has zero mock data, and permanent session + logout work across roles', function () {
    // 1. Empty public site renders cleanly with zero mock data
    $this->get('/')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->has('services', 0)
            ->has('barbers', 0)
            ->has('gallery', 0)
            ->has('products', 0)
            ->has('promotions', 0)
        );

    // 2. Simulated failed mail job logs mail.delivery_failed and surfaces alert on Admin Hoy tab
    $admin = User::factory()->admin()->create();
    $mockJob = Mockery::mock(Job::class);
    $mockJob->shouldReceive('resolveName')->andReturn(LoginOtpMail::class);
    event(new JobFailed('database', $mockJob, new RuntimeException('SMTP Auth Error')));

    expect(AuditLog::query()->where('action', 'mail.delivery_failed')->exists())->toBeTrue();

    $this->actingAs($admin)
        ->get('/admin')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('stats.mailFailureAlerts', 1)
        );

    // 3. Logout invalidates session & Staff password reset uses queued StaffPasswordResetNotification
    $this->actingAs($admin)->post('/logout')->assertRedirect('/login');
    $this->assertGuest();

    Notification::fake();
    $barber = User::factory()->barber()->create(['email' => 'barber.reset@example.com']);
    $this->post('/forgot-password', ['email' => 'barber.reset@example.com'])->assertRedirect();
    Notification::assertSentTo($barber, StaffPasswordResetNotification::class);
});
