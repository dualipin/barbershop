<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\AuditLog;
use App\Models\Barber;
use App\Models\Client;
use App\Models\Product;
use App\Models\Service;
use App\Services\SettingsService;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    public function __construct(
        private readonly SettingsService $settings,
    ) {}

    public function index(): Response
    {
        $completedSteps = $this->settings->get('onboarding.completed_steps', []);
        $skippedSteps = $this->settings->get('onboarding.skipped_steps', []);

        return Inertia::render('admin/dashboard', [
            'onboarding' => [
                'completed' => (bool) $this->settings->get('onboarding.completed', false),
                'completedSteps' => is_array($completedSteps) ? $completedSteps : [],
                'skippedSteps' => is_array($skippedSteps) ? $skippedSteps : [],
                'totalSteps' => 8,
            ],
            'stats' => [
                'servicesCount' => Service::query()->where('is_active', true)->count(),
                'barbersCount' => Barber::query()->count(),
                'productsCount' => Product::query()->where('is_active', true)->count(),
                'clientsCount' => Client::query()->count(),
                'todayAppointmentsCount' => Appointment::query()->whereDate('starts_at', now()->toDateString())->count(),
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
