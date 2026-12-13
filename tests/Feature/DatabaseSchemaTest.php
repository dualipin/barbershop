<?php

use App\Enums\AdvanceStatus;
use App\Enums\AppointmentStatus;
use App\Enums\AttendanceStatus;
use App\Enums\BarberAvailability;
use App\Enums\BarberStatus;
use App\Enums\BusinessDayType;
use App\Enums\CashMovementDirection;
use App\Enums\CashMovementType;
use App\Enums\CashRegisterStatus;
use App\Enums\DeliveryType;
use App\Enums\DiscountReason;
use App\Enums\DiscountStatus;
use App\Enums\InventoryMovementType;
use App\Enums\OrderPaymentOption;
use App\Enums\OrderStatus;
use App\Enums\OtpChannel;
use App\Enums\PaymentMethod;
use App\Enums\PricingTier;
use App\Enums\ProductType;
use App\Enums\PromotionType;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Enums\ScheduleBlockStatus;
use App\Enums\ScheduleBlockType;
use App\Enums\SettingType;
use App\Enums\SettlementStatus;
use App\Models\Appointment;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\BarberAdvance;
use App\Models\BarberSchedule;
use App\Models\BarberSettlement;
use App\Models\BusinessSchedule;
use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Models\Client;
use App\Models\ClientGuest;
use App\Models\InventoryMovement;
use App\Models\LoginOtp;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\PortfolioPhoto;
use App\Models\Product;
use App\Models\Promotion;
use App\Models\PromotionItem;
use App\Models\Review;
use App\Models\Sale;
use App\Models\SaleDiscount;
use App\Models\SaleItem;
use App\Models\SalePayment;
use App\Models\ScheduleBlock;
use App\Models\Service;
use App\Models\Setting;
use App\Models\ShippingZone;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;

uses(RefreshDatabase::class);

it('creates all expected barbershop tables', function () {
    $tables = [
        'users',
        'login_otps',
        'barbers',
        'clients',
        'client_guests',
        'services',
        'package_services',
        'barber_service',
        'promotions',
        'promotion_items',
        'business_schedules',
        'barber_schedules',
        'schedule_blocks',
        'attendances',
        'appointments',
        'products',
        'inventory_movements',
        'shipping_zones',
        'orders',
        'order_items',
        'cash_registers',
        'barber_settlements',
        'barber_advances',
        'sales',
        'sale_items',
        'sale_payments',
        'sale_discounts',
        'cash_movements',
        'portfolio_photos',
        'reviews',
        'settings',
        'notifications',
        'audit_logs',
    ];

    foreach ($tables as $table) {
        expect(Schema::hasTable($table))->toBeTrue("Expected table [{$table}] to exist.");
    }
});

it('persists full domain graph with enum casts, relationships, constraints, and soft deletes', function () {
    $admin = User::factory()->admin()->create(['username' => 'ADMIN']);
    $barberUser = User::factory()->barber()->create();
    $otherBarberUser = User::factory()->barber()->create();
    $clientUser = User::factory()->client()->create();

    expect($admin->isAdmin())->toBeTrue()
        ->and($barberUser->isBarber())->toBeTrue()
        ->and($clientUser->isClient())->toBeTrue();

    $barber = Barber::create([
        'user_id' => $barberUser->id,
        'specialty' => 'Fade y barba',
        'commission_rate' => '50.00',
        'can_operate_cash_register' => true,
        'status' => BarberStatus::Active,
        'availability_status' => BarberAvailability::Available,
    ]);

    $otherBarber = Barber::create([
        'user_id' => $otherBarberUser->id,
        'commission_rate' => '45.00',
        'status' => BarberStatus::Active,
        'availability_status' => BarberAvailability::Offline,
    ]);

    $client = Client::create([
        'user_id' => $clientUser->id,
        'name' => $clientUser->name,
        'phone' => '9361033091',
        'email' => $clientUser->email,
        'is_provisional' => false,
        'notification_preferences' => ['appointment_reminder' => true],
    ]);

    $guest = ClientGuest::create([
        'client_id' => $client->id,
        'name' => 'Mateo',
    ]);

    expect($client->guests)->toHaveCount(1)
        ->and($guest->client->is($client))->toBeTrue();

    $cutService = Service::create([
        'name' => 'Corte clásico',
        'duration_minutes' => 30,
        'appointment_price' => '150.00',
        'walk_in_price' => '180.00',
        'suggested_return_days' => 21,
        'is_package' => false,
    ]);

    $beardService = Service::create([
        'name' => 'Arreglo de barba',
        'duration_minutes' => 20,
        'appointment_price' => '100.00',
        'walk_in_price' => '120.00',
        'is_package' => false,
    ]);

    $package = Service::create([
        'name' => 'Corte + barba',
        'duration_minutes' => 50,
        'appointment_price' => '220.00',
        'walk_in_price' => '260.00',
        'is_package' => true,
    ]);

    $package->packageItems()->attach([$cutService->id, $beardService->id]);
    $barber->services()->attach([$cutService->id, $package->id]);

    expect($package->packageItems)->toHaveCount(2)
        ->and($cutService->includedInPackages)->toHaveCount(1)
        ->and($barber->services)->toHaveCount(2);

    $promotion = Promotion::create([
        'name' => 'Descuento apertura',
        'type' => PromotionType::Percentage,
        'value' => '10.00',
        'coupon_code' => 'JADHI10',
        'starts_at' => now()->toDateString(),
        'ends_at' => now()->addDays(15)->toDateString(),
    ]);

    $promoItem = PromotionItem::create([
        'promotion_id' => $promotion->id,
        'promotable_type' => Service::class,
        'promotable_id' => $cutService->id,
    ]);

    expect($promoItem->promotable->is($cutService))->toBeTrue();

    BusinessSchedule::create([
        'day_of_week' => 1,
        'day_type' => BusinessDayType::Appointments,
        'open_time' => '09:00:00',
        'close_time' => '18:00:00',
    ]);

    BarberSchedule::create([
        'barber_id' => $barber->id,
        'day_of_week' => 1,
        'is_working' => true,
        'start_time' => '09:00:00',
        'end_time' => '18:00:00',
    ]);

    $block = ScheduleBlock::create([
        'barber_id' => $barber->id,
        'type' => ScheduleBlockType::AbsenceNotice,
        'status' => ScheduleBlockStatus::Approved,
        'starts_at' => now()->addDays(3),
        'ends_at' => now()->addDays(4),
        'reported_by_user_id' => $barberUser->id,
        'approved_by_user_id' => $admin->id,
    ]);

    $attendance = Attendance::create([
        'barber_id' => $barber->id,
        'work_date' => now()->toDateString(),
        'check_in_at' => now(),
        'status' => AttendanceStatus::Present,
    ]);

    expect($block->type)->toBe(ScheduleBlockType::AbsenceNotice)
        ->and($attendance->status)->toBe(AttendanceStatus::Present);

    $appointment = Appointment::create([
        'client_id' => $client->id,
        'guest_name' => 'Mateo',
        'barber_id' => $barber->id,
        'original_barber_id' => $otherBarber->id,
        'service_id' => $cutService->id,
        'starts_at' => now()->addHours(3),
        'ends_at' => now()->addHours(3)->addMinutes(30),
        'status' => AppointmentStatus::Confirmed,
        'quoted_price' => '150.00',
    ]);

    expect($appointment->originalBarber->is($otherBarber))->toBeTrue()
        ->and($appointment->status)->toBe(AppointmentStatus::Confirmed);

    $product = Product::create([
        'name' => 'Cera mate',
        'type' => ProductType::Retail,
        'price' => '180.00',
        'stock' => 10,
        'stock_reserved' => 2,
        'min_stock' => 3,
    ]);

    expect($product->availableStock())->toBe(8);

    $zone = ShippingZone::create([
        'name' => 'Centro',
        'cost' => '35.00',
    ]);

    $order = Order::create([
        'order_number' => 'PED-2026-0001',
        'client_id' => $client->id,
        'shipping_zone_id' => $zone->id,
        'status' => OrderStatus::Pending,
        'delivery_type' => DeliveryType::Delivery,
        'shipping_address' => 'Calle del Cendi #10',
        'payment_option' => OrderPaymentOption::OnDelivery,
        'subtotal' => '180.00',
        'shipping_cost' => '35.00',
        'total' => '215.00',
    ]);

    OrderItem::create([
        'order_id' => $order->id,
        'product_id' => $product->id,
        'product_name' => $product->name,
        'quantity' => 1,
        'unit_price' => '180.00',
        'subtotal' => '180.00',
    ]);

    $invMovement = InventoryMovement::create([
        'product_id' => $product->id,
        'user_id' => $admin->id,
        'type' => InventoryMovementType::Reservation,
        'quantity' => -1,
        'stock_after' => 10,
        'reference_type' => Order::class,
        'reference_id' => $order->id,
    ]);

    expect($invMovement->reference->is($order))->toBeTrue();

    $cashRegister = CashRegister::create([
        'opened_by_user_id' => $admin->id,
        'opened_at' => now(),
        'opening_balance' => '500.00',
        'status' => CashRegisterStatus::Open,
    ]);

    $settlement = BarberSettlement::create([
        'barber_id' => $barber->id,
        'settlement_date' => now()->toDateString(),
        'commissions_total' => '67.50',
        'tips_total' => '20.00',
        'advances_deducted' => '20.00',
        'calculated_amount' => '67.50',
        'final_amount' => '67.50',
        'status' => SettlementStatus::Pending,
    ]);

    $advance = BarberAdvance::create([
        'barber_id' => $barber->id,
        'recorded_by_user_id' => $admin->id,
        'settlement_id' => $settlement->id,
        'amount' => '20.00',
        'advance_date' => now()->toDateString(),
        'status' => AdvanceStatus::Deducted,
    ]);

    expect($advance->settlement->is($settlement))->toBeTrue();

    $sale = Sale::create([
        'receipt_number' => 'VTA-2026-0001',
        'cash_register_id' => $cashRegister->id,
        'appointment_id' => $appointment->id,
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'created_by_user_id' => $barberUser->id,
        'status' => SaleStatus::Paid,
        'subtotal' => '330.00',
        'discount_total' => '15.00',
        'tip_amount' => '20.00',
        'total' => '315.00',
        'paid_at' => now(),
    ]);

    $serviceSaleItem = SaleItem::create([
        'sale_id' => $sale->id,
        'item_type' => SaleItemType::Service,
        'service_id' => $cutService->id,
        'barber_id' => $barber->id,
        'pricing_tier' => PricingTier::Appointment,
        'item_name' => $cutService->name,
        'quantity' => 1,
        'unit_price' => '150.00',
        'discount_amount' => '15.00',
        'line_total' => '135.00',
        'commission_rate' => '50.00',
        'commission_amount' => '67.50',
        'settlement_id' => $settlement->id,
    ]);

    SaleItem::create([
        'sale_id' => $sale->id,
        'item_type' => SaleItemType::Product,
        'product_id' => $product->id,
        'barber_id' => $barber->id,
        'pricing_tier' => PricingTier::Retail,
        'item_name' => $product->name,
        'quantity' => 1,
        'unit_price' => '180.00',
        'discount_amount' => '0.00',
        'line_total' => '180.00',
    ]);

    $payment = SalePayment::create([
        'sale_id' => $sale->id,
        'method' => PaymentMethod::Cash,
        'amount' => '315.00',
        'paid_at' => now(),
    ]);

    SaleDiscount::create([
        'sale_id' => $sale->id,
        'sale_item_id' => $serviceSaleItem->id,
        'promotion_id' => $promotion->id,
        'coupon_code' => 'JADHI10',
        'applied_by_user_id' => $barberUser->id,
        'original_amount' => '150.00',
        'discount_amount' => '15.00',
        'reason_type' => DiscountReason::Promotion,
        'status' => DiscountStatus::Applied,
    ]);

    $cashMovement = CashMovement::create([
        'cash_register_id' => $cashRegister->id,
        'user_id' => $barberUser->id,
        'type' => CashMovementType::SaleIncome,
        'direction' => CashMovementDirection::In,
        'payment_method' => PaymentMethod::Cash,
        'amount' => '315.00',
        'description' => 'Cobro ticket VTA-2026-0001',
        'reference_type' => SalePayment::class,
        'reference_id' => $payment->id,
        'occurred_at' => now(),
    ]);

    expect($sale->items)->toHaveCount(2)
        ->and($sale->payments)->toHaveCount(1)
        ->and($cashMovement->reference->is($payment))->toBeTrue();

    PortfolioPhoto::create([
        'barber_id' => $barber->id,
        'service_id' => $cutService->id,
        'uploaded_by_user_id' => $barberUser->id,
        'photo_path' => 'portfolio/fade.jpg',
        'title' => 'Mid fade',
    ]);

    $review = Review::create([
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'sale_item_id' => $serviceSaleItem->id,
        'appointment_id' => $appointment->id,
        'rating' => 5,
        'comment' => 'Excelente corte',
    ]);

    expect($serviceSaleItem->review->is($review))->toBeTrue();

    // Enforce 1 review per sale_item
    expect(fn () => Review::create([
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'sale_item_id' => $serviceSaleItem->id,
        'rating' => 4,
    ]))->toThrow(QueryException::class);

    $setting = Setting::create([
        'key' => 'booking.tolerance_minutes',
        'value' => '15',
        'type' => SettingType::Integer,
        'group' => 'booking',
    ]);

    $audit = AuditLog::create([
        'user_id' => $admin->id,
        'action' => 'cash_register.opened',
        'auditable_type' => CashRegister::class,
        'auditable_id' => $cashRegister->id,
        'description' => 'Apertura de caja inicial',
        'new_values' => ['opening_balance' => '500.00'],
    ]);

    expect($setting->type)->toBe(SettingType::Integer)
        ->and($audit->auditable->is($cashRegister))->toBeTrue();

    // SoftDeletes check
    $product->delete();
    expect(Product::find($product->id))->toBeNull()
        ->and(Product::withTrashed()->find($product->id))->not->toBeNull();
});

it('supports passwordless email OTPs and first-time profile completion', function () {
    $otpUser = User::factory()->client()->incompleteProfile()->create([
        'email' => 'cliente.otp@example.com',
        'password' => null,
    ]);

    expect($otpUser->name)->toBeNull()
        ->and($otpUser->hasCompletedProfile())->toBeFalse();

    $validOtp = LoginOtp::create([
        'channel' => OtpChannel::Email,
        'identifier' => 'cliente.otp@example.com',
        'code_hash' => bcrypt('123456'),
        'expires_at' => now()->addMinutes(10),
    ]);

    $expiredOtp = LoginOtp::create([
        'channel' => OtpChannel::Email,
        'identifier' => 'cliente.otp@example.com',
        'code_hash' => bcrypt('654321'),
        'expires_at' => now()->subMinute(),
    ]);

    expect($validOtp->channel)->toBe(OtpChannel::Email)
        ->and($validOtp->isValid())->toBeTrue()
        ->and($validOtp->isConsumed())->toBeFalse()
        ->and($expiredOtp->isExpired())->toBeTrue()
        ->and($expiredOtp->isValid())->toBeFalse();

    $validOtp->update(['consumed_at' => now()]);
    $otpUser->update([
        'name' => 'Juan Pérez',
        'profile_completed_at' => now(),
    ]);

    expect($validOtp->fresh()->isConsumed())->toBeTrue()
        ->and($validOtp->fresh()->isValid())->toBeFalse()
        ->and($otpUser->fresh()->hasCompletedProfile())->toBeTrue();
});
