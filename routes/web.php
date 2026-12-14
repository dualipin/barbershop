<?php

use App\Enums\UserRole;
use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AgendaController;
use App\Http\Controllers\Admin\AttendanceController;
use App\Http\Controllers\Admin\AuditLogController;
use App\Http\Controllers\Admin\BarberAbsenceController as AdminBarberAbsenceController;
use App\Http\Controllers\Admin\CashRegisterController;
use App\Http\Controllers\Admin\ClientController as AdminClientController;
use App\Http\Controllers\Admin\GalleryController;
use App\Http\Controllers\Admin\GlobalSearchController;
use App\Http\Controllers\Admin\InventoryController;
use App\Http\Controllers\Admin\OnboardingController;
use App\Http\Controllers\Admin\OrderController;
use App\Http\Controllers\Admin\PromotionController;
use App\Http\Controllers\Admin\ReportController;
use App\Http\Controllers\Admin\ReviewController;
use App\Http\Controllers\Admin\SaleController;
use App\Http\Controllers\Admin\ServiceController;
use App\Http\Controllers\Admin\SettingsController as AdminSettingsController;
use App\Http\Controllers\Admin\SettlementController;
use App\Http\Controllers\Admin\WalkInController;
use App\Http\Controllers\Auth\ForcePasswordChangeController;
use App\Http\Controllers\Auth\GoogleAuthController;
use App\Http\Controllers\Auth\ProfileCompletionController;
use App\Http\Controllers\Auth\StaffPasswordResetController;
use App\Http\Controllers\Auth\UnifiedAuthController;
use App\Http\Controllers\Barber\BarberAbsenceController;
use App\Http\Controllers\Barber\BarberAppointmentController;
use App\Http\Controllers\Barber\BarberAttendanceController;
use App\Http\Controllers\Barber\BarberCashRegisterController;
use App\Http\Controllers\Barber\BarberClientController;
use App\Http\Controllers\Barber\BarberEarningsController;
use App\Http\Controllers\Barber\BarberPanelController;
use App\Http\Controllers\Barber\BarberPortfolioController;
use App\Http\Controllers\Barber\BarberReviewController;
use App\Http\Controllers\Barber\BarberSaleController;
use App\Http\Controllers\Barber\BarberWalkInController;
use App\Http\Controllers\BookingController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\Client\ClientOrderController;
use App\Http\Controllers\Client\ClientPanelController;
use App\Http\Controllers\Client\ClientReviewController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PublicSiteController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', [PublicSiteController::class, 'home'])->name('home');
Route::get('barberos/{barber}', [PublicSiteController::class, 'showBarber'])->name('public.barbers.show');

Route::get('reservar', [BookingController::class, 'show'])->name('booking.show');
Route::get('reservar/calendario', [BookingController::class, 'calendar'])->name('booking.calendar');
Route::get('reservar/disponibilidad', [BookingController::class, 'availability'])->name('booking.availability');
Route::post('reservar/confirmar', [BookingController::class, 'confirm'])
    ->middleware(['auth', 'active', 'profile.completed', 'role:client'])
    ->name('booking.confirm');

Route::middleware(['auth', 'active', 'profile.completed', 'role:client'])->group(function () {
    Route::get('checkout', [CheckoutController::class, 'show'])->name('checkout.show');
    Route::post('checkout/pedidos', [CheckoutController::class, 'store'])->name('checkout.orders.store');
});

Route::post('cobros/validar-cupon', [SaleController::class, 'validateCoupon'])
    ->middleware(['auth', 'active', 'password.changed', 'role:admin,barber'])
    ->name('sales.validate-coupon');

// Public / Guest Authentication (Mercado Libre unified style)
Route::middleware('guest')->group(function () {
    Route::get('login', [UnifiedAuthController::class, 'show'])->name('login');
    Route::post('login/identify', [UnifiedAuthController::class, 'identify'])
        ->middleware('throttle:15,1')
        ->name('login.identify');
    Route::post('login/staff', [UnifiedAuthController::class, 'staffLogin'])
        ->middleware('throttle:login')
        ->name('login.staff');
    Route::post('login/otp', [UnifiedAuthController::class, 'verifyOtp'])
        ->middleware('throttle:login')
        ->name('login.otp.verify');
    Route::post('login/otp/resend', [UnifiedAuthController::class, 'resendOtp'])
        ->middleware('throttle:3,1')
        ->name('login.otp.resend');

    Route::get('auth/google', [GoogleAuthController::class, 'redirect'])->name('auth.google.redirect');
    Route::get('auth/google/callback', [GoogleAuthController::class, 'callback'])->name('auth.google.callback');

    Route::get('forgot-password', [StaffPasswordResetController::class, 'create'])->name('password.request');
    Route::post('forgot-password', [StaffPasswordResetController::class, 'store'])
        ->middleware('throttle:5,1')
        ->name('password.email');
    Route::get('reset-password/{token}', [StaffPasswordResetController::class, 'edit'])->name('password.reset');
    Route::post('reset-password', [StaffPasswordResetController::class, 'update'])->name('password.update');
});

// Logout & Notifications available for any authenticated user
Route::post('logout', [UnifiedAuthController::class, 'logout'])
    ->middleware('auth')
    ->name('logout');

Route::middleware(['auth', 'active'])->group(function () {
    Route::get('notificaciones', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('notificaciones/leer-todas', [NotificationController::class, 'markAllRead'])->name('notifications.read-all');
    Route::post('notificaciones/{notificationId}/leer', [NotificationController::class, 'markRead'])->name('notifications.read');
});

// Mandatory first-login password change & client profile completion
Route::middleware(['auth', 'active'])->group(function () {
    Route::get('cambiar-contrasena', [ForcePasswordChangeController::class, 'edit'])->name('password.force.edit');
    Route::put('cambiar-contrasena', [ForcePasswordChangeController::class, 'update'])->name('password.force.update');

    Route::get('completar-perfil', [ProfileCompletionController::class, 'edit'])->name('profile.complete.edit');
    Route::post('completar-perfil', [ProfileCompletionController::class, 'store'])->name('profile.complete.store');
    Route::get('todo-listo', [ProfileCompletionController::class, 'allSet'])->name('profile.all-set');
    Route::post('todo-listo/continuar', [ProfileCompletionController::class, 'continueAfterAllSet'])->name('profile.continue');
});

// Role dispatcher for /dashboard
Route::get('dashboard', function (Request $request) {
    $user = $request->user();

    return match ($user->role) {
        UserRole::Admin => redirect()->route('admin.dashboard'),
        UserRole::Barber => redirect()->route('barber.dashboard'),
        UserRole::Client => redirect()->route('client.dashboard'),
    };
})->middleware(['auth', 'active', 'password.changed', 'profile.completed'])->name('dashboard');

// Admin Panel
Route::prefix('admin')
    ->name('admin.')
    ->middleware(['auth', 'active', 'password.changed', 'role:admin'])
    ->group(function () {
        Route::get('/', [AdminDashboardController::class, 'index'])->name('dashboard');

        // 8-Step Onboarding Wizard
        Route::get('asistente', [OnboardingController::class, 'show'])->name('onboarding.show');
        Route::post('asistente/paso/1', [OnboardingController::class, 'saveIdentity'])->name('onboarding.step1');
        Route::post('asistente/paso/2', [OnboardingController::class, 'saveSchedule'])->name('onboarding.step2');
        Route::post('asistente/paso/3/servicios', [OnboardingController::class, 'storeService'])->name('onboarding.services.store');
        Route::delete('asistente/paso/3/servicios/{service}', [OnboardingController::class, 'destroyService'])->name('onboarding.services.destroy');
        Route::post('asistente/paso/3/completar', [OnboardingController::class, 'completeStep3'])->name('onboarding.step3.complete');
        Route::post('asistente/paso/4/barberos', [OnboardingController::class, 'storeBarber'])->name('onboarding.barbers.store');
        Route::delete('asistente/paso/4/barberos/{barber}', [OnboardingController::class, 'destroyBarber'])->name('onboarding.barbers.destroy');
        Route::post('asistente/paso/4/completar', [OnboardingController::class, 'completeStep4'])->name('onboarding.step4.complete');
        Route::post('asistente/paso/5/productos', [OnboardingController::class, 'storeProduct'])->name('onboarding.products.store');
        Route::delete('asistente/paso/5/productos/{product}', [OnboardingController::class, 'destroyProduct'])->name('onboarding.products.destroy');
        Route::post('asistente/paso/5/completar', [OnboardingController::class, 'completeStep5'])->name('onboarding.step5.complete');
        Route::post('asistente/paso/6', [OnboardingController::class, 'saveStoreRules'])->name('onboarding.step6');
        Route::post('asistente/paso/7', [OnboardingController::class, 'saveMail'])->name('onboarding.step7');
        Route::post('asistente/test-mail', [OnboardingController::class, 'sendTestMail'])->name('onboarding.test-mail');
        Route::post('asistente/paso/8', [OnboardingController::class, 'saveCommercial'])->name('onboarding.step8');
        Route::post('asistente/omitir', [OnboardingController::class, 'skipStep'])->name('onboarding.skip');
        Route::post('asistente/finalizar', [OnboardingController::class, 'finish'])->name('onboarding.finish');

        // Phase 2 Admin Operations: Agenda, Barbers/Absences, Clients
        Route::get('agenda', [AgendaController::class, 'index'])->name('agenda.index');
        Route::get('agenda/exportar/{format}', [AgendaController::class, 'export'])->name('agenda.export');
        Route::post('agenda/citas', [AgendaController::class, 'storeAppointment'])->name('agenda.appointments.store');
        Route::patch('agenda/citas/{appointment}', [AgendaController::class, 'updateAppointment'])->name('agenda.appointments.update');
        Route::post('agenda/citas/{appointment}/cancelar', [AgendaController::class, 'cancelAppointment'])->name('agenda.appointments.cancel');
        Route::post('agenda/citas/{appointment}/completar', [AgendaController::class, 'completeAppointment'])->name('agenda.appointments.complete');
        Route::post('agenda/citas/{appointment}/no-asistio', [AgendaController::class, 'markNoShow'])->name('agenda.appointments.no-show');
        Route::post('agenda/citas/{appointment}/anular-falta', [AgendaController::class, 'waiveNoShow'])->name('agenda.appointments.waive-no-show');
        Route::post('agenda/bloqueos', [AgendaController::class, 'storeBlock'])->name('agenda.blocks.store');
        Route::delete('agenda/bloqueos/{scheduleBlock}', [AgendaController::class, 'destroyBlock'])->name('agenda.blocks.destroy');

        Route::get('barberos', [AdminBarberAbsenceController::class, 'index'])->name('barbers.index');
        Route::patch('barberos/{barber}/estado', [AdminBarberAbsenceController::class, 'updateStatus'])->name('barbers.status');
        Route::patch('barberos/{barber}/caja-permiso', [AdminBarberAbsenceController::class, 'updateCashPermission'])->name('barbers.cash-permission');
        Route::post('barberos/{barber}/bloquear', [AdminBarberAbsenceController::class, 'createBlockForBarber'])->name('barbers.block');
        Route::get('ausencias/{scheduleBlock}', [AdminBarberAbsenceController::class, 'showAbsence'])->name('absences.show');
        Route::post('ausencias/{scheduleBlock}/resolver', [AdminBarberAbsenceController::class, 'resolveAbsence'])->name('absences.resolve');
        Route::post('ausencias/{scheduleBlock}/rechazar', [AdminBarberAbsenceController::class, 'rejectAbsence'])->name('absences.reject');

        // Phase 3 Admin Operations: Walk-in, Quick Charge, Cash Register, Settlements & Attendance
        Route::get('sin-cita', [WalkInController::class, 'index'])->name('walk-in.index');

        Route::post('cobros', [SaleController::class, 'store'])->name('sales.store');
        Route::post('cobros/{sale}/deshacer', [SaleController::class, 'undo'])->name('sales.undo');
        Route::post('cobros/{sale}/cancelar', [SaleController::class, 'cancel'])->name('sales.cancel');
        Route::post('cobros/{sale}/cobrar', [SaleController::class, 'settle'])->name('sales.settle');
        Route::post('cobros/{sale}/aprobar-descuento', [SaleController::class, 'approveDiscount'])->name('sales.approve-discount');
        Route::post('cobros/{sale}/rechazar-descuento', [SaleController::class, 'rejectDiscount'])->name('sales.reject-discount');

        Route::get('ventas', [CashRegisterController::class, 'index'])->name('sales.index');
        Route::post('caja/abrir', [CashRegisterController::class, 'open'])->name('cash.open');
        Route::post('caja/gastos', [CashRegisterController::class, 'storeExpense'])->name('cash.expenses.store');
        Route::post('caja/propinas', [CashRegisterController::class, 'storeTip'])->name('cash.tips.store');
        Route::post('caja/cerrar', [CashRegisterController::class, 'close'])->name('cash.close');

        Route::get('liquidacion', [SettlementController::class, 'index'])->name('settlements.index');
        Route::get('liquidacion/exportar/{format}', [SettlementController::class, 'export'])->name('settlements.export');
        Route::post('liquidacion/calcular', [SettlementController::class, 'calculate'])->name('settlements.calculate');
        Route::patch('liquidacion/{settlement}/monto', [SettlementController::class, 'adjustAmount'])->name('settlements.adjust');
        Route::post('liquidacion/{settlement}/pagar', [SettlementController::class, 'markPaid'])->name('settlements.pay');
        Route::post('liquidacion/adelantos', [SettlementController::class, 'storeAdvance'])->name('settlements.advances.store');

        Route::get('asistencia', [AttendanceController::class, 'index'])->name('attendance.index');
        Route::post('asistencia/corregir', [AttendanceController::class, 'adjust'])->name('attendance.adjust');

        Route::get('clientes', [AdminClientController::class, 'index'])->name('clients.index');
        Route::get('clientes/exportar/{format}', [AdminClientController::class, 'export'])->name('clients.export');
        Route::post('clientes/fusionar', [AdminClientController::class, 'merge'])->name('clients.merge');
        Route::get('clientes/{client}', [AdminClientController::class, 'show'])->name('clients.show');
        Route::post('clientes/{client}/reactivar', [AdminClientController::class, 'reactivate'])->name('clients.reactivate');

        // Read-only Audit Log (Bitácora)
        Route::get('bitacora', [AuditLogController::class, 'index'])->name('audit-logs.index');

        // Phase 5: Services, Reports & Exports
        Route::get('servicios', [ServiceController::class, 'index'])->name('services.index');
        Route::post('servicios', [ServiceController::class, 'store'])->name('services.store');
        Route::patch('servicios/{service}', [ServiceController::class, 'update'])->name('services.update');
        Route::patch('servicios/{service}/estado', [ServiceController::class, 'toggleActive'])->name('services.toggle');

        Route::get('reportes', [ReportController::class, 'index'])->name('reports.index');
        Route::get('reportes/exportar/pdf', [ReportController::class, 'exportPdf'])->name('reports.export.pdf');
        Route::get('reportes/exportar/excel', [ReportController::class, 'exportExcel'])->name('reports.export.excel');
        Route::get('buscar', GlobalSearchController::class)->name('search');

        // Admin Settings & Password
        Route::get('configuracion', [AdminSettingsController::class, 'edit'])->name('settings.edit');
        Route::patch('configuracion/perfil', [AdminSettingsController::class, 'updateProfile'])->name('settings.profile');
        Route::put('configuracion/contrasena', [AdminSettingsController::class, 'updatePassword'])->name('settings.password');
        Route::post('configuracion/correo', [AdminSettingsController::class, 'updateMail'])->name('settings.mail');
        Route::post('configuracion/descuentos', [AdminSettingsController::class, 'updateDiscountsAndBank'])->name('settings.discounts');
        Route::post('configuracion/tienda', [AdminSettingsController::class, 'updateStoreSettings'])->name('settings.store');
        Route::post('configuracion/comercial', [AdminSettingsController::class, 'updateCommercial'])->name('settings.commercial');

        // Phase 4 Admin Operations: Inventory, Orders, Promotions, Gallery, Reviews
        Route::get('inventario', [InventoryController::class, 'index'])->name('inventory.index');
        Route::post('inventario', [InventoryController::class, 'store'])->name('inventory.store');
        Route::post('inventario/{product}', [InventoryController::class, 'update'])->name('inventory.update');
        Route::patch('inventario/{product}/estado', [InventoryController::class, 'toggleActive'])->name('inventory.toggle');
        Route::post('inventario/{product}/movimiento', [InventoryController::class, 'storeMovement'])->name('inventory.movement');
        Route::get('inventario/{product}/movimientos', [InventoryController::class, 'movements'])->name('inventory.movements');

        Route::post('pedidos/{order}/pagado', [OrderController::class, 'markPaid'])->name('orders.paid');
        Route::post('pedidos/{order}/en-camino', [OrderController::class, 'markInTransit'])->name('orders.in-transit');
        Route::post('pedidos/{order}/entregado', [OrderController::class, 'markDelivered'])->name('orders.delivered');
        Route::post('pedidos/{order}/cancelar', [OrderController::class, 'cancel'])->name('orders.cancel');

        Route::get('promociones', [PromotionController::class, 'index'])->name('promotions.index');
        Route::post('promociones', [PromotionController::class, 'store'])->name('promotions.store');
        Route::post('promociones/{promotion}', [PromotionController::class, 'update'])->name('promotions.update');
        Route::patch('promociones/{promotion}/estado', [PromotionController::class, 'toggleActive'])->name('promotions.toggle');
        Route::delete('promociones/{promotion}', [PromotionController::class, 'destroy'])->name('promotions.destroy');

        Route::get('galeria', [GalleryController::class, 'index'])->name('gallery.index');
        Route::post('galeria', [GalleryController::class, 'store'])->name('gallery.store');
        Route::patch('galeria/{portfolioPhoto}/visibilidad', [GalleryController::class, 'toggleVisibility'])->name('gallery.toggle');
        Route::delete('galeria/{portfolioPhoto}', [GalleryController::class, 'destroy'])->name('gallery.destroy');
        Route::post('galeria/barberos/{barber}/foto', [GalleryController::class, 'updateBarberAvatar'])->name('gallery.barber-avatar');

        Route::get('resenas', [ReviewController::class, 'index'])->name('reviews.index');
        Route::post('resenas/{review}/responder', [ReviewController::class, 'reply'])->name('reviews.reply');
        Route::patch('resenas/{review}/visibilidad', [ReviewController::class, 'toggleVisibility'])->name('reviews.toggle');
        Route::delete('resenas/{review}', [ReviewController::class, 'destroy'])->name('reviews.destroy');

        // Phase 2-5 Module Placeholders (strictly honest, zero mock data)
        Route::get('modulo/{module}', [AdminDashboardController::class, 'module'])->name('module');
    });

// Barber Panel (Mobile-first)
Route::prefix('barbero')
    ->name('barber.')
    ->middleware(['auth', 'active', 'password.changed', 'role:barber'])
    ->group(function () {
        Route::get('/', [BarberPanelController::class, 'today'])->name('dashboard');
        Route::post('asistencia/entrada', [BarberAttendanceController::class, 'checkIn'])->name('attendance.check-in');
        Route::post('asistencia/salida', [BarberAttendanceController::class, 'checkOut'])->name('attendance.check-out');
        Route::get('agenda', [BarberPanelController::class, 'agenda'])->name('agenda');
        Route::post('citas/{appointment}/iniciar', [BarberAppointmentController::class, 'start'])->name('appointments.start');
        Route::post('citas/{appointment}/completar', [BarberAppointmentController::class, 'complete'])->name('appointments.complete');
        Route::post('citas/{appointment}/no-asistio', [BarberAppointmentController::class, 'markNoShow'])->name('appointments.no-show');
        Route::post('citas/{appointment}/solicitar-reprogramacion', [BarberAppointmentController::class, 'requestReschedule'])->name('appointments.request-reschedule');
        Route::get('clientes', [BarberClientController::class, 'index'])->name('clients.index');
        Route::patch('clientes/{client}/notas', [BarberClientController::class, 'updateNotes'])->name('clients.notes');
        Route::get('ausencias', [BarberAbsenceController::class, 'index'])->name('absences.index');
        Route::get('ausencias/citas-afectadas', [BarberAbsenceController::class, 'affectedAppointments'])->name('absences.affected');
        Route::post('ausencias', [BarberAbsenceController::class, 'store'])->name('absences.store');
        Route::get('sin-cita', [BarberWalkInController::class, 'index'])->name('walk-in');
        Route::post('cobros', [BarberSaleController::class, 'store'])->name('sales.store');
        Route::post('cobros/{sale}/deshacer', [BarberSaleController::class, 'undo'])->name('sales.undo');
        Route::get('ganancias', [BarberEarningsController::class, 'index'])->name('earnings');
        Route::get('caja', [BarberCashRegisterController::class, 'index'])->name('cash.index');
        Route::post('caja/abrir', [BarberCashRegisterController::class, 'open'])->name('cash.open');
        Route::post('caja/gastos', [BarberCashRegisterController::class, 'storeExpense'])->name('cash.expenses.store');
        Route::post('caja/cerrar', [BarberCashRegisterController::class, 'close'])->name('cash.close');
        Route::get('mas', [BarberPanelController::class, 'more'])->name('more');
        Route::get('trabajos', [BarberPortfolioController::class, 'index'])->name('portfolio.index');
        Route::post('trabajos', [BarberPortfolioController::class, 'store'])->name('portfolio.store');
        Route::delete('trabajos/{portfolioPhoto}', [BarberPortfolioController::class, 'destroy'])->name('portfolio.destroy');
        Route::get('resenas', [BarberReviewController::class, 'index'])->name('reviews.index');
        Route::get('perfil', [BarberPanelController::class, 'profile'])->name('profile');
        Route::patch('perfil', [BarberPanelController::class, 'updateProfile'])->name('profile.update');
        Route::put('perfil/contrasena', [BarberPanelController::class, 'updatePassword'])->name('profile.password');
    });

// Client Panel
Route::prefix('cliente')
    ->name('client.')
    ->middleware(['auth', 'active', 'profile.completed', 'role:client'])
    ->group(function () {
        Route::get('/', [ClientPanelController::class, 'home'])->name('dashboard');
        Route::get('citas', [ClientPanelController::class, 'appointments'])->name('appointments');
        Route::post('citas/{appointment}/cancelar', [ClientPanelController::class, 'cancelAppointment'])->name('appointments.cancel');
        Route::post('citas/{appointment}/reprogramar', [ClientPanelController::class, 'rescheduleAppointment'])->name('appointments.reschedule');
        Route::get('tienda', [ClientPanelController::class, 'store'])->name('store');
        Route::post('pedidos/{order}/cancelar', [ClientOrderController::class, 'cancel'])->name('orders.cancel');
        Route::post('pedidos/{order}/comprobante', [ClientOrderController::class, 'uploadReceipt'])->name('orders.receipt');
        Route::get('calificar', [ClientReviewController::class, 'create'])->name('reviews.create');
        Route::post('resenas', [ClientReviewController::class, 'store'])->name('reviews.store');
        Route::get('perfil', [ClientPanelController::class, 'profile'])->name('profile');
        Route::patch('perfil', [ClientPanelController::class, 'updateProfile'])->name('profile.update');
    });

Route::get('citas/{appointment}/calendario.ics', [ClientPanelController::class, 'downloadIcs'])
    ->middleware(['auth', 'active'])
    ->name('appointments.ics');
