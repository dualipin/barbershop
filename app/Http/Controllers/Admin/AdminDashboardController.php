<?php

namespace App\Http\Controllers\Admin;

use App\Enums\AppointmentStatus;
use App\Enums\AttendanceStatus;
use App\Enums\BarberStatus;
use App\Enums\OrderPaymentOption;
use App\Enums\OrderStatus;
use App\Enums\SaleItemType;
use App\Enums\SaleStatus;
use App\Enums\ScheduleBlockStatus;
use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\Client;
use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\ScheduleBlock;
use App\Models\Service;
use App\Services\AnalyticsService;
use App\Services\CashRegisterService;
use App\Services\SettingsService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    public function __construct(
        private readonly SettingsService $settings,
        private readonly CashRegisterService $cashService,
        private readonly AnalyticsService $analytics,
    ) {}

    public function index(Request $request): Response
    {
        $activeTab = $request->query('tab') === 'rendimiento' ? 'rendimiento' : 'hoy';
        $performancePeriod = in_array($request->query('period'), ['day', 'week', 'month'], true)
            ? (string) $request->query('period')
            : 'month';
        $completedSteps = $this->settings->get('onboarding.completed_steps', []);
        $skippedSteps = $this->settings->get('onboarding.skipped_steps', []);
        $today = now()->toDateString();

        $todayStatusCounts = Appointment::query()
            ->whereDate('starts_at', $today)
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->all();

        $pendingAbsences = ScheduleBlock::query()
            ->whereNotNull('barber_id')
            ->where('status', ScheduleBlockStatus::Pending)
            ->with('barber.user:id,name')
            ->orderBy('starts_at')
            ->get()
            ->map(static fn (ScheduleBlock $b): array => [
                'id' => $b->id,
                'barber_name' => $b->barber?->user->name ?? 'Barbero',
                'starts_at' => $b->starts_at->format('d/m/Y'),
                'ends_at' => $b->ends_at?->format('d/m/Y') ?? 'Indefinido',
                'reason' => $b->reason,
            ])
            ->values();

        $mailFailureAlerts = $request->user()
            ->unreadNotifications()
            ->get()
            ->filter(static fn ($n): bool => ($n->data['category'] ?? '') === 'mail_failure')
            ->map(static fn ($n): array => [
                'id' => $n->id,
                'title' => (string) ($n->data['title'] ?? 'Fallo de correo'),
                'message' => (string) ($n->data['message'] ?? ''),
                'created_at' => $n->created_at?->format('d/m H:i'),
            ])
            ->values();

        $upcomingToday = Appointment::query()
            ->whereDate('starts_at', $today)
            ->whereIn('status', Appointment::activeStatusValues())
            ->with(['client:id,name', 'barber.user:id,name', 'service:id,name'])
            ->orderBy('starts_at')
            ->limit(6)
            ->get()
            ->map(static fn (Appointment $a): array => [
                'id' => $a->id,
                'time' => $a->starts_at->format('H:i'),
                'attendee' => $a->attendeeDisplayForBarber(),
                'barber_name' => $a->barber->user->name ?? 'Barbero',
                'service_name' => $a->service->name ?? 'Servicio',
                'status_label' => $a->status->label(),
            ])
            ->values();

        $barbersInShift = Barber::query()
            ->where('status', BarberStatus::Active)
            ->with('user:id,name')
            ->orderBy('display_order')
            ->get();

        $todayAttendances = Attendance::query()
            ->whereDate('work_date', $today)
            ->get()
            ->keyBy('barber_id');

        $barbersInShiftSerialized = $barbersInShift->map(static function (Barber $b) use ($todayAttendances): array {
            $att = $todayAttendances->get($b->id);
            $attLabel = null;
            if ($att && $att->status === AttendanceStatus::Absent) {
                $attLabel = 'No asistió';
            } elseif ($att && $att->status === AttendanceStatus::ExcusedAbsence) {
                $attLabel = 'Ausente';
            }

            return [
                'id' => $b->id,
                'name' => $b->user->name ?? 'Barbero',
                'availability' => $b->availability_status->value,
                'availability_label' => $attLabel ?? $b->availability_status->label(),
            ];
        })->values();

        $openRegister = $this->cashService->getCurrentOpen();
        $todayCashSummary = $this->cashService->buildSummary($openRegister);

        $todayWalkInAndApptServices = (int) SaleItem::query()
            ->where('item_type', SaleItemType::Service)
            ->whereHas('sale', fn ($q) => $q->where('status', SaleStatus::Paid)->whereDate('paid_at', $today))
            ->sum('quantity');

        $completedTodayAppointmentsWithoutSale = Appointment::query()
            ->whereDate('starts_at', $today)
            ->where('status', AppointmentStatus::Completed)
            ->whereDoesntHave('sale')
            ->count();

        $lowStockProducts = Product::query()
            ->where('is_active', true)
            ->where('min_stock', '>', 0)
            ->whereColumn('stock', '<=', 'min_stock')
            ->orderBy('stock')
            ->limit(6)
            ->get(['id', 'name', 'stock', 'min_stock', 'unit'])
            ->map(static fn (Product $p): array => [
                'id' => $p->id,
                'name' => $p->name,
                'stock' => $p->stock,
                'min_stock' => $p->min_stock,
                'unit' => $p->unit,
            ])
            ->values();

        $pendingDiscountsCount = Sale::query()
            ->where('status', SaleStatus::PendingDiscountApproval)
            ->count();

        $pendingPaymentsCount = Sale::query()
            ->where('status', SaleStatus::PendingPayment)
            ->count();

        $pendingWebOrdersCount = Order::query()
            ->where('status', OrderStatus::Pending)
            ->count();

        $pendingReceiptsCount = Order::query()
            ->where('status', OrderStatus::Pending)
            ->where('payment_option', OrderPaymentOption::TransferUpfront)
            ->whereNotNull('transfer_receipt_path')
            ->count();

        $newReviewsCount = Review::query()
            ->where('created_at', '>=', now()->subDay())
            ->count();

        $discountThresholdAlerts = $request->user()
            ->unreadNotifications()
            ->get()
            ->filter(static fn ($n): bool => in_array($n->data['category'] ?? '', ['discount_threshold', 'discount_approval'], true))
            ->map(static fn ($n): array => [
                'id' => $n->id,
                'title' => (string) ($n->data['title'] ?? 'Alerta de descuento'),
                'message' => (string) ($n->data['message'] ?? ''),
                'action_url' => (string) ($n->data['action_url'] ?? '/admin/ventas'),
            ])
            ->values();

        return Inertia::render('admin/dashboard', [
            'activeTab' => $activeTab,
            'performancePeriod' => $performancePeriod,
            'performance' => $this->analytics->getPerformanceSummary($performancePeriod),
            'onboarding' => [
                'completed' => (bool) $this->settings->get('onboarding.completed', false),
                'completedSteps' => is_array($completedSteps) ? $completedSteps : [],
                'skippedSteps' => is_array($skippedSteps) ? $skippedSteps : [],
                'totalSteps' => 8,
            ],
            'cashRegister' => $openRegister ? [
                'id' => $openRegister->id,
                'opened_at' => $openRegister->opened_at->format('H:i'),
                'opening_balance' => (float) $openRegister->opening_balance,
            ] : null,
            'todayCashSummary' => [
                'gross_sales' => (float) $todayCashSummary['gross_sales'],
                'expenses_total' => (float) $todayCashSummary['expenses_total'],
                'tips_total' => (float) $todayCashSummary['tips_total'],
                'net_income' => (float) $todayCashSummary['net_income'],
            ],
            'stats' => [
                'servicesCount' => Service::query()->where('is_active', true)->count(),
                'barbersCount' => Barber::query()->count(),
                'productsCount' => Product::query()->where('is_active', true)->count(),
                'clientsCount' => Client::query()->count(),
                'todayAppointmentsCount' => Appointment::query()->whereDate('starts_at', $today)->count(),
                'todayServicesTotal' => $todayWalkInAndApptServices + $completedTodayAppointmentsWithoutSale,
                'todayStatusCounts' => [
                    'pending' => (int) ($todayStatusCounts[AppointmentStatus::Pending->value] ?? 0),
                    'confirmed' => (int) ($todayStatusCounts[AppointmentStatus::Confirmed->value] ?? 0),
                    'in_progress' => (int) ($todayStatusCounts[AppointmentStatus::InProgress->value] ?? 0),
                    'completed' => (int) ($todayStatusCounts[AppointmentStatus::Completed->value] ?? 0),
                    'cancelled' => (int) ($todayStatusCounts[AppointmentStatus::Cancelled->value] ?? 0),
                    'no_show' => (int) ($todayStatusCounts[AppointmentStatus::NoShow->value] ?? 0),
                ],
                'upcomingToday' => $upcomingToday,
                'barbersInShift' => $barbersInShiftSerialized,
                'pendingAbsences' => $pendingAbsences,
                'mailFailureAlerts' => $mailFailureAlerts,
                'lowStockProducts' => $lowStockProducts,
                'pendingDiscountsCount' => $pendingDiscountsCount,
                'pendingPaymentsCount' => $pendingPaymentsCount,
                'pendingWebOrdersCount' => $pendingWebOrdersCount,
                'pendingReceiptsCount' => $pendingReceiptsCount,
                'newReviewsCount' => $newReviewsCount,
                'discountThresholdAlerts' => $discountThresholdAlerts,
                'recentAuditLogs' => AuditLog::query()
                    ->with('user:id,name,username')
                    ->latest('created_at')
                    ->limit(5)
                    ->get(['id', 'user_id', 'action', 'description', 'created_at']),
            ],
        ]);
    }

    public function module(string $module): Response
    {
        $modules = [
            'agenda' => ['title' => 'Agenda y citas', 'phase' => 'Fase 2', 'description' => 'Calendario operativo, reservas en línea y control de horarios.'],
            'sin-cita' => ['title' => 'Servicio sin cita', 'phase' => 'Fase 3', 'description' => 'Captura rápida de cortes de paso y cobro inmediato.'],
            'ventas' => ['title' => 'Ventas y caja', 'phase' => 'Fase 3', 'description' => 'Apertura y cierre de caja, cobros, gastos y pedidos de tienda.'],
            'barberos' => ['title' => 'Barberos', 'phase' => 'Fase 2', 'description' => 'Gestión del equipo, horarios, ausencias y permisos de caja.'],
            'asistencia' => ['title' => 'Asistencia', 'phase' => 'Fase 2', 'description' => 'Control de entradas, salidas, retardos y faltas del equipo.'],
            'liquidacion' => ['title' => 'Liquidación diaria', 'phase' => 'Fase 3', 'description' => 'Comisiones, propinas, adelantos y pagos al equipo.'],
            'clientes' => ['title' => 'Clientes', 'phase' => 'Fase 2', 'description' => 'Directorio, historial de visitas, fusiones y reactivación de reservas.'],
            'servicios' => ['title' => 'Servicios', 'phase' => 'Fase 2', 'description' => 'Catálogo de cortes, paquetes y precios con/sin cita.'],
            'inventario' => ['title' => 'Inventario y productos', 'phase' => 'Fase 4', 'description' => 'Productos de tienda, insumos internos y movimientos de stock.'],
            'promociones' => ['title' => 'Promociones', 'phase' => 'Fase 4', 'description' => 'Descuentos automáticos, cupones y topes para barberos.'],
            'galeria' => ['title' => 'Galería', 'phase' => 'Fase 4', 'description' => 'Portafolio de cortes y moderación de fotografías.'],
            'resenas' => ['title' => 'Reseñas', 'phase' => 'Fase 4', 'description' => 'Calificaciones de clientes y respuestas públicas.'],
            'reportes' => ['title' => 'Reportes', 'phase' => 'Fase 5', 'description' => 'Analítica operativa, financiera y exportación PDF/Excel.'],
        ];

        $meta = $modules[$module] ?? ['title' => 'Módulo', 'phase' => 'Próximamente', 'description' => 'Disponible en una fase posterior.'];

        return Inertia::render('admin/module-placeholder', [
            'moduleKey' => $module,
            'title' => $meta['title'],
            'phase' => $meta['phase'],
            'description' => $meta['description'],
        ]);
    }
}
