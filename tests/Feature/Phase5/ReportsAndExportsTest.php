<?php

use App\Enums\AppointmentStatus;
use App\Enums\AttendanceStatus;
use App\Enums\BarberStatus;
use App\Enums\DiscountReason;
use App\Enums\DiscountStatus;
use App\Enums\InventoryMovementType;
use App\Enums\ProductType;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Enums\SettlementStatus;
use App\Models\Appointment;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\BarberSettlement;
use App\Models\Client;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleDiscount;
use App\Models\SaleItem;
use App\Models\Service;
use App\Models\User;
use Carbon\CarbonImmutable;
use Inertia\Testing\AssertableInertia as Assert;
use PhpOffice\PhpSpreadsheet\IOFactory;

test('admin reports aggregate all 7 operational views and export real pdf and excel files across modules', function () {
    $admin = User::factory()->admin()->create();
    $barberUser = User::factory()->barber()->create(['name' => 'Barbero Reportes']);
    $barber = Barber::create(['user_id' => $barberUser->id, 'status' => BarberStatus::Active, 'commission_rate' => 50]);

    $service = Service::create([
        'name' => 'Corte Premium',
        'duration_minutes' => 45,
        'appointment_price' => 300,
        'walk_in_price' => 320,
        'is_active' => true,
    ]);

    $product = Product::create([
        'name' => 'Cera Mate',
        'type' => ProductType::Retail,
        'price' => 180,
        'stock' => 10,
        'min_stock' => 2,
        'unit' => 'pza',
        'is_active' => true,
    ]);

    $client = Client::create(['name' => 'Cliente Reporte', 'phone' => '9362220001']);
    $now = CarbonImmutable::now();

    // Appointments (1 completed, 1 cancelled, 1 no_show)
    $completedAppt = Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'service_id' => $service->id,
        'starts_at' => $now->startOfDay()->addHours(10),
        'ends_at' => $now->startOfDay()->addHours(10)->addMinutes(45),
        'status' => AppointmentStatus::Completed,
        'quoted_price' => 300,
        'completed_at' => $now,
    ]);
    Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'service_id' => $service->id,
        'starts_at' => $now->startOfDay()->addHours(11),
        'ends_at' => $now->startOfDay()->addHours(11)->addMinutes(45),
        'status' => AppointmentStatus::Cancelled,
        'quoted_price' => 300,
    ]);
    Appointment::create([
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'service_id' => $service->id,
        'starts_at' => $now->startOfDay()->addHours(12),
        'ends_at' => $now->startOfDay()->addHours(12)->addMinutes(45),
        'status' => AppointmentStatus::NoShow,
        'quoted_price' => 300,
    ]);

    // Paid sale with service + product + tip + discount
    $sale = Sale::create([
        'receipt_number' => 'REC-RPT-1',
        'appointment_id' => $completedAppt->id,
        'client_id' => $client->id,
        'barber_id' => $barber->id,
        'created_by_user_id' => $barberUser->id,
        'status' => SaleStatus::Paid,
        'subtotal' => 480,
        'discount_total' => 30,
        'tip_amount' => 50,
        'total' => 450,
        'paid_at' => $now,
    ]);
    $saleItem = SaleItem::create([
        'sale_id' => $sale->id,
        'item_type' => SaleItemType::Service,
        'service_id' => $service->id,
        'barber_id' => $barber->id,
        'item_name' => $service->name,
        'quantity' => 1,
        'unit_price' => 300,
        'discount_amount' => 30,
        'line_total' => 270,
        'commission_rate' => 50,
        'commission_amount' => 135,
    ]);
    SaleItem::create([
        'sale_id' => $sale->id,
        'item_type' => SaleItemType::Product,
        'product_id' => $product->id,
        'barber_id' => $barber->id,
        'item_name' => $product->name,
        'quantity' => 1,
        'unit_price' => 180,
        'discount_amount' => 0,
        'line_total' => 180,
        'commission_rate' => 0,
        'commission_amount' => 0,
    ]);
    SaleDiscount::create([
        'sale_id' => $sale->id,
        'sale_item_id' => $saleItem->id,
        'applied_by_user_id' => $barberUser->id,
        'original_amount' => 300,
        'discount_amount' => 30,
        'reason_type' => DiscountReason::FrequentClient,
        'reason_note' => 'Descuento autorizado',
        'status' => DiscountStatus::Applied,
    ]);

    Attendance::create([
        'barber_id' => $barber->id,
        'work_date' => $now->toDateString(),
        'status' => AttendanceStatus::Present,
        'check_in_at' => $now->startOfDay()->addHours(9),
    ]);

    InventoryMovement::create([
        'product_id' => $product->id,
        'user_id' => $admin->id,
        'type' => InventoryMovementType::In,
        'quantity' => 10,
        'stock_after' => 10,
        'detail' => 'Compra inicial',
        'created_at' => $now,
    ]);

    BarberSettlement::create([
        'barber_id' => $barber->id,
        'settlement_date' => $now->toDateString(),
        'commissions_total' => 135,
        'tips_total' => 50,
        'advances_deducted' => 0,
        'calculated_amount' => 185,
        'final_amount' => 185,
        'status' => SettlementStatus::Pending,
    ]);

    // 1. Report page renders all 7 sections
    $this->actingAs($admin)
        ->get('/admin/reportes?period=month')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/reports')
            ->where('report.revenue_summary.total', 450)
            ->where('report.revenue_summary.services_revenue', 270)
            ->where('report.revenue_summary.products_revenue', 180)
            ->where('report.appointments_comparison.completed', 1)
            ->where('report.appointments_comparison.cancelled', 1)
            ->where('report.appointments_comparison.no_show', 1)
            ->where('report.tips_summary.total_tips', 50)
            ->where('report.attendance_summary.totals.present', 1)
            ->where('report.discounts_by_barber.total_discounted', 30)
        );

    // 2. Full Report PDF export
    $pdfRes = $this->actingAs($admin)->get('/admin/reportes/exportar/pdf?period=month');
    $pdfRes->assertOk();
    expect($pdfRes->headers->get('content-type'))->toContain('application/pdf');
    expect(substr($pdfRes->getContent(), 0, 4))->toBe('%PDF');

    // 3. Full Report Excel export (.xlsx readable by PhpSpreadsheet)
    $xlsxRes = $this->actingAs($admin)->get('/admin/reportes/exportar/excel?period=month');
    $xlsxRes->assertOk();
    $tmpFile = tempnam(sys_get_temp_dir(), 'rpt_xlsx_');
    file_put_contents($tmpFile, $xlsxRes->streamedContent());
    $spreadsheet = IOFactory::load($tmpFile);
    expect($spreadsheet->getSheetNames())->toContain('Resumen', 'Barberos y Servicios', 'Descuentos');
    @unlink($tmpFile);

    // 4. Operational exports (Agenda, Liquidación, Clientes)
    foreach (['/admin/agenda/exportar', '/admin/liquidacion/exportar', '/admin/clientes/exportar'] as $base) {
        $opPdf = $this->actingAs($admin)->get("{$base}/pdf");
        $opPdf->assertOk();
        expect(substr($opPdf->getContent(), 0, 4))->toBe('%PDF');

        $opXlsx = $this->actingAs($admin)->get("{$base}/xlsx");
        $opXlsx->assertOk();
        $tmpOp = tempnam(sys_get_temp_dir(), 'op_xlsx_');
        file_put_contents($tmpOp, $opXlsx->streamedContent());
        expect(IOFactory::load($tmpOp)->getSheetCount())->toBe(1);
        @unlink($tmpOp);
    }

    expect(AuditLog::query()->where('action', 'report.exported')->count())->toBe(2);

    // 5. Privacy: Barber cannot access reports or exports
    $this->actingAs($barberUser)->get('/admin/reportes')->assertForbidden();
    $this->actingAs($barberUser)->get('/admin/reportes/exportar/pdf')->assertForbidden();
    $this->actingAs($barberUser)->get('/admin/agenda/exportar/xlsx')->assertForbidden();
});
