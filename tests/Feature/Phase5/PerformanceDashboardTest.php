<?php

use App\Enums\AppointmentStatus;
use App\Enums\BarberStatus;
use App\Enums\PaymentMethod;
use App\Enums\PricingTier;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Enums\SettlementStatus;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\BarberSettlement;
use App\Models\Client;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\SalePayment;
use App\Models\Service;
use App\Models\User;
use Carbon\CarbonImmutable;
use Inertia\Testing\AssertableInertia as Assert;

test('admin can configure monthly revenue goal and view rendimiento tab metrics across periods without double counting', function () {
    $admin = User::factory()->admin()->create();

    $barberUser1 = User::factory()->barber()->create(['name' => 'Carlos Pro']);
    $barber1 = Barber::create(['user_id' => $barberUser1->id, 'status' => BarberStatus::Active, 'commission_rate' => 50, 'display_order' => 1]);

    $barberUser2 = User::factory()->barber()->create(['name' => 'Luis Junior']);
    $barber2 = Barber::create(['user_id' => $barberUser2->id, 'status' => BarberStatus::Active, 'commission_rate' => 50, 'display_order' => 2]);

    $svcFade = Service::create([
        'name' => 'Fade Clásico',
        'duration_minutes' => 30,
        'appointment_price' => 200,
        'walk_in_price' => 220,
        'is_active' => true,
        'display_order' => 1,
    ]);
    $svcBeard = Service::create([
        'name' => 'Perfilado Barba',
        'duration_minutes' => 20,
        'appointment_price' => 150,
        'walk_in_price' => 160,
        'is_active' => true,
        'display_order' => 2,
    ]);

    $returningClient = Client::create(['name' => 'Cliente Frecuente', 'phone' => '9361110001']);
    $newClient = Client::create(['name' => 'Cliente Nuevo', 'phone' => '9361110002']);

    $now = CarbonImmutable::now();
    $prevMonthDate = $now->subMonthNoOverflow()->startOfMonth()->addDays(5);

    // Previous month sale for returningClient (and establishes previous period revenue = 200)
    $prevSale = Sale::create([
        'receipt_number' => 'REC-PREV-1',
        'client_id' => $returningClient->id,
        'barber_id' => $barber2->id,
        'created_by_user_id' => $admin->id,
        'status' => SaleStatus::Paid,
        'subtotal' => 200,
        'discount_total' => 0,
        'tip_amount' => 0,
        'total' => 200,
        'paid_at' => $prevMonthDate,
    ]);
    SaleItem::create([
        'sale_id' => $prevSale->id,
        'item_type' => SaleItemType::Service,
        'service_id' => $svcFade->id,
        'barber_id' => $barber2->id,
        'pricing_tier' => PricingTier::Appointment,
        'item_name' => $svcFade->name,
        'quantity' => 1,
        'unit_price' => 200,
        'discount_amount' => 0,
        'line_total' => 200,
        'commission_rate' => 50,
        'commission_amount' => 100,
    ]);

    // Current month: 1 appointment with paid sale (200) + 1 walk-in (220) + 1 unbilled completed appointment (150)
    $apptWithSale = Appointment::create([
        'client_id' => $returningClient->id,
        'barber_id' => $barber1->id,
        'service_id' => $svcFade->id,
        'starts_at' => $now->startOfDay()->addHours(10),
        'ends_at' => $now->startOfDay()->addHours(10)->addMinutes(30),
        'status' => AppointmentStatus::Completed,
        'quoted_price' => 200,
        'completed_at' => $now,
    ]);
    $sale1 = Sale::create([
        'receipt_number' => 'REC-CUR-1',
        'appointment_id' => $apptWithSale->id,
        'client_id' => $returningClient->id,
        'barber_id' => $barber1->id,
        'created_by_user_id' => $admin->id,
        'status' => SaleStatus::Paid,
        'subtotal' => 200,
        'discount_total' => 0,
        'tip_amount' => 30,
        'total' => 200,
        'paid_at' => $now,
    ]);
    SaleItem::create([
        'sale_id' => $sale1->id,
        'item_type' => SaleItemType::Service,
        'service_id' => $svcFade->id,
        'barber_id' => $barber1->id,
        'pricing_tier' => PricingTier::Appointment,
        'item_name' => $svcFade->name,
        'quantity' => 1,
        'unit_price' => 200,
        'discount_amount' => 0,
        'line_total' => 200,
        'commission_rate' => 50,
        'commission_amount' => 100,
    ]);
    SalePayment::create(['sale_id' => $sale1->id, 'method' => PaymentMethod::Cash, 'amount' => 200, 'paid_at' => $now]);

    // Walk-in for newClient by barber1
    $sale2 = Sale::create([
        'receipt_number' => 'REC-CUR-2',
        'client_id' => $newClient->id,
        'barber_id' => $barber1->id,
        'created_by_user_id' => $admin->id,
        'status' => SaleStatus::Paid,
        'subtotal' => 220,
        'discount_total' => 0,
        'tip_amount' => 0,
        'total' => 220,
        'paid_at' => $now,
    ]);
    SaleItem::create([
        'sale_id' => $sale2->id,
        'item_type' => SaleItemType::Service,
        'service_id' => $svcFade->id,
        'barber_id' => $barber1->id,
        'pricing_tier' => PricingTier::WalkIn,
        'item_name' => $svcFade->name,
        'quantity' => 1,
        'unit_price' => 220,
        'discount_amount' => 0,
        'line_total' => 220,
        'commission_rate' => 50,
        'commission_amount' => 110,
    ]);

    // Unbilled completed appointment by barber2
    Appointment::create([
        'client_id' => $newClient->id,
        'barber_id' => $barber2->id,
        'service_id' => $svcBeard->id,
        'starts_at' => $now->startOfDay()->addHours(12),
        'ends_at' => $now->startOfDay()->addHours(12)->addMinutes(20),
        'status' => AppointmentStatus::Completed,
        'quoted_price' => 150,
        'completed_at' => $now,
    ]);

    // Pending settlement
    BarberSettlement::create([
        'barber_id' => $barber1->id,
        'settlement_date' => $now->toDateString(),
        'commissions_total' => 100,
        'tips_total' => 30,
        'advances_deducted' => 0,
        'calculated_amount' => 130,
        'final_amount' => 130,
        'status' => SettlementStatus::Pending,
    ]);

    // Update monthly goal via Settings
    $this->actingAs($admin)
        ->post('/admin/configuracion/comercial', ['monthly_revenue_goal' => 1140])
        ->assertRedirect();

    expect(AuditLog::query()->where('action', 'settings.commercial_updated')->exists())->toBeTrue();

    // Verify Rendimiento tab (month)
    $this->actingAs($admin)
        ->get('/admin?tab=rendimiento&period=month')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/dashboard')
            ->where('activeTab', 'rendimiento')
            ->where('performancePeriod', 'month')
            ->where('performance.revenue.current', 570)
            ->where('performance.revenue.previous', 200)
            ->where('performance.revenue.delta_percent', 185)
            ->where('performance.monthly_goal.goal_amount', 1140)
            ->where('performance.monthly_goal.progress_percent', 50)
            ->where('performance.clients_breakdown.new_clients', 1)
            ->where('performance.clients_breakdown.returning_clients', 1)
            ->where('performance.top_services.0.name', 'Fade Clásico')
            ->where('performance.top_services.0.count', 2)
            ->where('performance.barber_performance.0.name', 'Carlos Pro')
            ->where('performance.barber_performance.0.is_top_earner', true)
            ->where('performance.pending_settlements.barbers_pending_count', 2)
        );

    // Day & Week periods also work cleanly
    $this->actingAs($admin)->get('/admin?tab=rendimiento&period=day')->assertOk();
    $this->actingAs($admin)->get('/admin?tab=rendimiento&period=week')->assertOk();
});
