import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    ArrowRight,
    BarChart3,
    Calendar,
    CalendarOff,
    CheckCircle2,
    CreditCard,
    Crown,
    FileText,
    MailWarning,
    Package,
    Percent,
    Scissors,
    Settings,
    ShoppingBag,
    Sparkles,
    Star,
    TrendingDown,
    TrendingUp,
    Unlock,
    Users,
    Wallet,
    X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';

type PerformanceSummary = {
    period: 'day' | 'week' | 'month';
    period_label: string;
    date_from: string;
    date_to: string;
    revenue: {
        current: number;
        previous: number;
        delta_percent: number | null;
    };
    monthly_goal: {
        goal_amount: number;
        month_revenue: number;
        progress_percent: number;
        bar_percent: number;
    };
    clients_breakdown: {
        new_clients: number;
        returning_clients: number;
        total_unique: number;
        new_percent: number;
        returning_percent: number;
    };
    top_services: Array<{
        service_id: number;
        name: string;
        count: number;
        revenue: number;
    }>;
    barber_performance: Array<{
        barber_id: number;
        name: string;
        services_count: number;
        revenue: number;
        tips_total: number;
        is_top_earner: boolean;
    }>;
    pending_settlements: {
        barbers_pending_count: number;
        total_pending_amount: number;
    };
};

type Props = {
    activeTab?: 'hoy' | 'rendimiento';
    performancePeriod?: 'day' | 'week' | 'month';
    performance: PerformanceSummary;
    onboarding: {
        completed: boolean;
        completedSteps: number[];
        skippedSteps: number[];
        totalSteps: number;
    };
    cashRegister: {
        id: number;
        opened_at: string;
        opening_balance: number;
    } | null;
    todayCashSummary: {
        gross_sales: number;
        expenses_total: number;
        tips_total: number;
        net_income: number;
    };
    stats: {
        servicesCount: number;
        barbersCount: number;
        productsCount: number;
        clientsCount: number;
        todayAppointmentsCount: number;
        todayServicesTotal: number;
        todayStatusCounts?: {
            pending: number;
            confirmed: number;
            in_progress: number;
            completed: number;
            cancelled: number;
            no_show: number;
        };
        upcomingToday?: Array<{
            id: number;
            time: string;
            attendee: string;
            barber_name: string;
            service_name: string;
            status_label: string;
        }>;
        barbersInShift?: Array<{
            id: number;
            name: string;
            availability: string;
            availability_label: string;
        }>;
        pendingAbsences?: Array<{
            id: number;
            barber_name: string;
            starts_at: string;
            ends_at: string;
            reason: string | null;
        }>;
        mailFailureAlerts?: Array<{
            id: string;
            title: string;
            message: string;
            created_at: string | null;
        }>;
        lowStockProducts?: Array<{
            id: number;
            name: string;
            stock: number;
            min_stock: number;
            unit: string;
        }>;
        pendingDiscountsCount?: number;
        pendingPaymentsCount?: number;
        pendingWebOrdersCount?: number;
        pendingReceiptsCount?: number;
        newReviewsCount?: number;
        discountThresholdAlerts?: Array<{
            id: string;
            title: string;
            message: string;
            action_url: string;
        }>;
        recentAuditLogs: Array<{
            id: number;
            action: string;
            description: string;
            created_at: string;
            user?: {
                id: number;
                name: string | null;
                username: string | null;
            } | null;
        }>;
    };
};

export default function AdminDashboard({
    activeTab: initialTab = 'hoy',
    performancePeriod = 'month',
    performance,
    onboarding,
    cashRegister,
    todayCashSummary,
    stats,
}: Props) {
    const [activeTab, setActiveTab] = useState<'hoy' | 'rendimiento'>(
        initialTab,
    );
    const [showOpenCashModal, setShowOpenCashModal] = useState(false);

    const switchPeriod = (period: 'day' | 'week' | 'month') => {
        setActiveTab('rendimiento');
        router.get(
            '/admin',
            { tab: 'rendimiento', period },
            { preserveState: true, preserveScroll: true },
        );
    };
    const openCashForm = useForm({
        opening_balance: '500',
        notes: '',
    });

    const handleOpenCash = (e: FormEvent) => {
        e.preventDefault();
        openCashForm.post('/admin/caja/abrir', {
            onSuccess: () => setShowOpenCashModal(false),
        });
    };

    const hasAnyAlert =
        (stats.pendingAbsences && stats.pendingAbsences.length > 0) ||
        (stats.mailFailureAlerts && stats.mailFailureAlerts.length > 0) ||
        (stats.lowStockProducts && stats.lowStockProducts.length > 0) ||
        (stats.pendingDiscountsCount ?? 0) > 0 ||
        (stats.pendingPaymentsCount ?? 0) > 0 ||
        (stats.pendingWebOrdersCount ?? 0) > 0 ||
        (stats.pendingReceiptsCount ?? 0) > 0 ||
        (stats.newReviewsCount ?? 0) > 0 ||
        (stats.discountThresholdAlerts &&
            stats.discountThresholdAlerts.length > 0);

    const progressPercent = Math.round(
        (onboarding.completedSteps.length / onboarding.totalSteps) * 100,
    );
    const hasPendingOnboarding =
        !onboarding.completed || onboarding.skippedSteps.length > 0;

    return (
        <>
            <Head title="Panel principal — Administrador" />

            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Panel principal
                        </h1>
                        <p className="text-sm text-[#9ba3af]">
                            Operación diaria y configuración de Barbería Jadhi.
                        </p>
                    </div>

                    <div className="inline-flex rounded-[2px] border border-[#262a34] bg-[#14171d] p-1">
                        <button
                            type="button"
                            onClick={() => setActiveTab('hoy')}
                            className={`rounded-[2px] px-4 py-1.5 text-xs font-semibold transition-colors ${
                                activeTab === 'hoy'
                                    ? 'bg-[#f59e0b] text-[#0e1013]'
                                    : 'text-[#9ba3af] hover:text-[#f9fafb]'
                            }`}
                        >
                            Hoy
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('rendimiento')}
                            className={`rounded-[2px] px-4 py-1.5 text-xs font-semibold transition-colors ${
                                activeTab === 'rendimiento'
                                    ? 'bg-[#f59e0b] text-[#0e1013]'
                                    : 'text-[#9ba3af] hover:text-[#f9fafb]'
                            }`}
                        >
                            Rendimiento
                        </button>
                    </div>
                </div>

                {activeTab === 'hoy' ? (
                    <div className="space-y-6">
                        {/* First card: Abrir caja if register is not open yet */}
                        {!cashRegister && (
                            <div className="flex flex-col gap-4 rounded-[4px] border border-[#f59e0b] bg-[#14171d] p-5 sm:flex-row sm:items-center sm:justify-between">
                                <div className="space-y-1">
                                    <p className="flex items-center gap-2 font-mono text-xs font-bold tracking-wider text-[#f59e0b] uppercase">
                                        <Unlock className="h-4 w-4" />
                                        Caja del día cerrada
                                    </p>
                                    <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                        Abre la caja para iniciar la jornada
                                    </h2>
                                    <p className="text-xs text-[#9ba3af]">
                                        Si los barberos ya registraron cobros
                                        hoy, se integrarán automáticamente al
                                        abrir.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowOpenCashModal(true)}
                                    className="inline-flex shrink-0 items-center gap-2 rounded-[2px] bg-[#f59e0b] px-5 py-3 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                                >
                                    <Unlock className="h-4 w-4" />
                                    Abrir caja
                                </button>
                            </div>
                        )}

                        {hasPendingOnboarding && (
                            <div className="rounded-[4px] border border-[#f59e0b]/40 bg-[#14171d] p-5">
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2 text-[#f59e0b]">
                                            <Sparkles className="h-4 w-4" />
                                            <span className="font-mono text-xs font-semibold tracking-wider uppercase">
                                                Asistente de configuración
                                                inicial ({progressPercent}%)
                                            </span>
                                        </div>
                                        <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                            {onboarding.completed
                                                ? 'Tienes pasos omitidos por completar'
                                                : 'Completa la puesta en marcha de tu barbería'}
                                        </h2>
                                        <p className="text-xs text-[#9ba3af]">
                                            {onboarding.completedSteps.length}{' '}
                                            de {onboarding.totalSteps} pasos
                                            completados
                                            {onboarding.skippedSteps.length >
                                                0 &&
                                                ` · Pasos omitidos: ${onboarding.skippedSteps.join(', ')}`}
                                        </p>
                                    </div>
                                    <Link
                                        href={
                                            onboarding.skippedSteps.length > 0
                                                ? `/admin/asistente?paso=${onboarding.skippedSteps[0]}`
                                                : '/admin/asistente'
                                        }
                                        className="inline-flex shrink-0 items-center gap-2 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                                    >
                                        <span>Retomar asistente</span>
                                        <ArrowRight className="h-4 w-4" />
                                    </Link>
                                </div>

                                <div className="mt-4 h-2 w-full overflow-hidden rounded-[2px] border border-[#262a34] bg-[#0e1013]">
                                    <div
                                        className="h-full bg-[#f59e0b] transition-all"
                                        style={{ width: `${progressPercent}%` }}
                                    />
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                                <div className="flex items-center justify-between text-[#9ba3af]">
                                    <span className="text-xs">Citas hoy</span>
                                    <Calendar className="h-4 w-4 text-[#f59e0b]" />
                                </div>
                                <p className="mt-2 font-mono text-2xl font-bold text-[#f9fafb]">
                                    {stats.todayAppointmentsCount}
                                </p>
                            </div>

                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                                <div className="flex items-center justify-between text-[#9ba3af]">
                                    <span className="text-xs">
                                        Servicios hoy
                                    </span>
                                    <Scissors className="h-4 w-4 text-[#f59e0b]" />
                                </div>
                                <p className="mt-2 font-mono text-2xl font-bold text-[#f9fafb] tabular-nums">
                                    {stats.todayServicesTotal}
                                </p>
                            </div>

                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                                <div className="flex items-center justify-between text-[#9ba3af]">
                                    <span className="text-xs">
                                        Ingresos caja
                                    </span>
                                    <CreditCard className="h-4 w-4 text-[#f59e0b]" />
                                </div>
                                <p className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                                    ${todayCashSummary.gross_sales.toFixed(2)}
                                </p>
                            </div>

                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                                <div className="flex items-center justify-between text-[#9ba3af]">
                                    <span className="text-xs">
                                        Ingreso neto hoy
                                    </span>
                                    <Activity className="h-4 w-4 text-[#f59e0b]" />
                                </div>
                                <p className="mt-2 font-mono text-2xl font-bold text-[#f59e0b] tabular-nums">
                                    ${todayCashSummary.net_income.toFixed(2)}
                                </p>
                            </div>

                            <div className="col-span-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 lg:col-span-1">
                                <div className="flex items-center justify-between text-[#9ba3af]">
                                    <span className="text-xs">
                                        Gastos / Propinas
                                    </span>
                                    <CheckCircle2 className="h-4 w-4 text-[#f59e0b]" />
                                </div>
                                <p className="mt-2 font-mono text-sm font-bold text-[#f9fafb] tabular-nums">
                                    -$
                                    {todayCashSummary.expenses_total.toFixed(
                                        2,
                                    )}{' '}
                                    / +${todayCashSummary.tips_total.toFixed(2)}
                                </p>
                            </div>
                        </div>

                        {/* Today Appointments Breakdown by Status */}
                        {stats.todayStatusCounts && (
                            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                                {[
                                    {
                                        label: 'Pendientes',
                                        val: stats.todayStatusCounts.pending,
                                    },
                                    {
                                        label: 'Confirmadas',
                                        val: stats.todayStatusCounts.confirmed,
                                    },
                                    {
                                        label: 'En curso',
                                        val: stats.todayStatusCounts
                                            .in_progress,
                                    },
                                    {
                                        label: 'Completadas',
                                        val: stats.todayStatusCounts.completed,
                                    },
                                    {
                                        label: 'Canceladas',
                                        val: stats.todayStatusCounts.cancelled,
                                    },
                                    {
                                        label: 'No asistió',
                                        val: stats.todayStatusCounts.no_show,
                                    },
                                ].map((st) => (
                                    <div
                                        key={st.label}
                                        className="rounded-[2px] border border-[#262a34] bg-[#14171d] px-3 py-2 text-center"
                                    >
                                        <p className="text-[10px] text-[#9ba3af]">
                                            {st.label}
                                        </p>
                                        <p className="font-mono text-base font-bold text-[#f9fafb] tabular-nums">
                                            {st.val}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="grid gap-6 lg:grid-cols-2">
                            {/* Alerts Panel */}
                            {hasAnyAlert && (
                                <div className="space-y-3 rounded-[4px] border border-amber-500/40 bg-amber-500/10 p-4 lg:col-span-2">
                                    <p className="flex items-center gap-2 font-mono text-xs font-bold tracking-wider text-amber-300 uppercase">
                                        <AlertTriangle className="h-4 w-4" />
                                        Alertas operativas
                                    </p>

                                    {(stats.pendingDiscountsCount ?? 0) > 0 && (
                                        <div className="flex items-center justify-between rounded-[2px] border border-[#262a34] bg-[#14171d] px-3.5 py-2.5 text-xs">
                                            <span className="flex items-center gap-2">
                                                <Percent className="h-4 w-4 text-[#f59e0b]" />
                                                <strong>
                                                    {
                                                        stats.pendingDiscountsCount
                                                    }
                                                </strong>{' '}
                                                descuento(s) sobre tope
                                                pendientes de autorización
                                            </span>
                                            <Link
                                                href="/admin/ventas?tab=pendientes"
                                                className="rounded-[2px] bg-[#f59e0b] px-3 py-1 font-bold text-[#0e1013]"
                                            >
                                                Revisar
                                            </Link>
                                        </div>
                                    )}

                                    {(stats.pendingPaymentsCount ?? 0) > 0 && (
                                        <div className="flex items-center justify-between rounded-[2px] border border-[#262a34] bg-[#14171d] px-3.5 py-2.5 text-xs">
                                            <span className="flex items-center gap-2">
                                                <CreditCard className="h-4 w-4 text-[#f59e0b]" />
                                                <strong>
                                                    {stats.pendingPaymentsCount}
                                                </strong>{' '}
                                                cobro(s) pendientes de liquidar
                                            </span>
                                            <Link
                                                href="/admin/ventas?tab=pendientes"
                                                className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1 font-semibold text-[#f9fafb]"
                                            >
                                                Cobrar
                                            </Link>
                                        </div>
                                    )}

                                    {stats.discountThresholdAlerts?.map(
                                        (alert) => (
                                            <div
                                                key={alert.id}
                                                className="flex items-center justify-between rounded-[2px] border border-[#262a34] bg-[#14171d] px-3.5 py-2.5 text-xs"
                                            >
                                                <span>{alert.message}</span>
                                                <Link
                                                    href={alert.action_url}
                                                    className="font-semibold text-[#f59e0b] hover:underline"
                                                >
                                                    Ver descuentos
                                                </Link>
                                            </div>
                                        ),
                                    )}

                                    {stats.lowStockProducts &&
                                        stats.lowStockProducts.length > 0 && (
                                            <div className="flex flex-col gap-2 rounded-[2px] border border-[#262a34] bg-[#14171d] px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                                                <div>
                                                    <span className="flex items-center gap-2 font-semibold text-[#f9fafb]">
                                                        <Package className="h-4 w-4 text-[#f59e0b]" />
                                                        Stock bajo en
                                                        inventario:
                                                    </span>
                                                    <p className="mt-0.5 text-[#9ba3af]">
                                                        {stats.lowStockProducts
                                                            .map(
                                                                (p) =>
                                                                    `${p.name} (${p.stock}/${p.min_stock} ${p.unit})`,
                                                            )
                                                            .join(' · ')}
                                                    </p>
                                                </div>
                                                <Link
                                                    href="/admin/inventario"
                                                    className="w-fit shrink-0 rounded-[2px] bg-[#f59e0b] px-3 py-1 font-bold text-[#0e1013]"
                                                >
                                                    Reponer stock
                                                </Link>
                                            </div>
                                        )}

                                    {((stats.pendingWebOrdersCount ?? 0) > 0 ||
                                        (stats.pendingReceiptsCount ?? 0) >
                                            0) && (
                                        <div className="flex items-center justify-between rounded-[2px] border border-[#262a34] bg-[#14171d] px-3.5 py-2.5 text-xs">
                                            <span className="flex items-center gap-2">
                                                <ShoppingBag className="h-4 w-4 text-[#f59e0b]" />
                                                <span>
                                                    <strong>
                                                        {stats.pendingWebOrdersCount ??
                                                            0}
                                                    </strong>{' '}
                                                    pedido(s) web pendientes
                                                    {(stats.pendingReceiptsCount ??
                                                        0) > 0 &&
                                                        ` (${stats.pendingReceiptsCount} comprobante(s) por validar)`}
                                                </span>
                                            </span>
                                            <Link
                                                href="/admin/ventas?tab=pedidos"
                                                className="rounded-[2px] bg-[#f59e0b] px-3 py-1 font-bold text-[#0e1013]"
                                            >
                                                Ver pedidos
                                            </Link>
                                        </div>
                                    )}

                                    {(stats.newReviewsCount ?? 0) > 0 && (
                                        <div className="flex items-center justify-between rounded-[2px] border border-[#262a34] bg-[#14171d] px-3.5 py-2.5 text-xs">
                                            <span className="flex items-center gap-2">
                                                <Star className="h-4 w-4 text-[#f59e0b]" />
                                                <strong>
                                                    {stats.newReviewsCount}
                                                </strong>{' '}
                                                reseña(s) nueva(s) recibidas hoy
                                            </span>
                                            <Link
                                                href="/admin/resenas"
                                                className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1 font-semibold text-[#f9fafb]"
                                            >
                                                Moderar
                                            </Link>
                                        </div>
                                    )}

                                    {stats.pendingAbsences?.map((abs) => (
                                        <div
                                            key={abs.id}
                                            className="flex flex-col gap-2 rounded-[2px] border border-[#262a34] bg-[#14171d] px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                                        >
                                            <div className="flex items-center gap-2">
                                                <CalendarOff className="h-4 w-4 text-[#f59e0b]" />
                                                <span>
                                                    <strong>
                                                        {abs.barber_name}
                                                    </strong>{' '}
                                                    reportó ausencia (
                                                    {abs.starts_at} –{' '}
                                                    {abs.ends_at})
                                                </span>
                                            </div>
                                            <Link
                                                href={`/admin/ausencias/${abs.id}`}
                                                className="w-fit rounded-[2px] bg-[#f59e0b] px-3 py-1 font-bold text-[#0e1013]"
                                            >
                                                Reasignar citas
                                            </Link>
                                        </div>
                                    ))}

                                    {stats.mailFailureAlerts?.map((alert) => (
                                        <div
                                            key={alert.id}
                                            className="flex flex-col gap-2 rounded-[2px] border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                                        >
                                            <div className="flex items-center gap-2 text-red-200">
                                                <MailWarning className="h-4 w-4 shrink-0 text-red-400" />
                                                <span>{alert.message}</span>
                                            </div>
                                            <Link
                                                href="/admin/configuracion"
                                                className="shrink-0 text-xs font-semibold text-[#f59e0b] hover:underline"
                                            >
                                                Revisar correo
                                            </Link>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Mini Agenda Today */}
                            <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                                <div className="flex items-center justify-between">
                                    <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                                        <Calendar className="h-4 w-4 text-[#f59e0b]" />
                                        Próximas citas de hoy
                                    </h3>
                                    <Link
                                        href="/admin/agenda"
                                        className="text-xs text-[#f59e0b] hover:underline"
                                    >
                                        Ver agenda
                                    </Link>
                                </div>

                                {!stats.upcomingToday ||
                                stats.upcomingToday.length === 0 ? (
                                    <p className="py-3 text-xs text-[#717b8f]">
                                        Sin citas activas restantes hoy.
                                    </p>
                                ) : (
                                    <ul className="divide-y divide-[#262a34] text-xs">
                                        {stats.upcomingToday.map((item) => (
                                            <li
                                                key={item.id}
                                                className="flex items-center justify-between gap-2 py-2"
                                            >
                                                <div>
                                                    <span className="mr-2 font-mono font-bold text-[#f59e0b]">
                                                        {item.time}
                                                    </span>
                                                    <span className="font-semibold text-[#f9fafb]">
                                                        {item.attendee}
                                                    </span>
                                                    <span className="text-[#9ba3af]">
                                                        {' '}
                                                        · {item.service_name} (
                                                        {item.barber_name})
                                                    </span>
                                                </div>
                                                <span className="font-mono text-[10px] text-[#9ba3af]">
                                                    {item.status_label}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            {/* Barbers in shift */}
                            <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                                <div className="flex items-center justify-between">
                                    <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                                        <Users className="h-4 w-4 text-[#f59e0b]" />
                                        Barberos en turno
                                    </h3>
                                    <Link
                                        href="/admin/barberos"
                                        className="text-xs text-[#f59e0b] hover:underline"
                                    >
                                        Gestionar
                                    </Link>
                                </div>

                                {!stats.barbersInShift ||
                                stats.barbersInShift.length === 0 ? (
                                    <p className="py-3 text-xs text-[#717b8f]">
                                        Sin barberos activos.
                                    </p>
                                ) : (
                                    <ul className="divide-y divide-[#262a34] text-xs">
                                        {stats.barbersInShift.map((b) => (
                                            <li
                                                key={b.id}
                                                className="flex items-center justify-between py-2"
                                            >
                                                <span className="font-semibold text-[#f9fafb]">
                                                    {b.name}
                                                </span>
                                                <span className="font-mono text-[11px] text-[#f59e0b]">
                                                    {b.availability_label}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                                <div className="flex items-center justify-between">
                                    <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                                        <FileText className="h-4 w-4 text-[#f59e0b]" />
                                        Actividad reciente (Bitácora)
                                    </h3>
                                    <Link
                                        href="/admin/bitacora"
                                        className="text-xs text-[#f59e0b] hover:underline"
                                    >
                                        Ver todo
                                    </Link>
                                </div>

                                {stats.recentAuditLogs.length === 0 ? (
                                    <p className="py-4 text-xs text-[#717b8f]">
                                        Aún no hay eventos registrados en la
                                        bitácora.
                                    </p>
                                ) : (
                                    <ul className="divide-y divide-[#262a34]">
                                        {stats.recentAuditLogs.map((log) => (
                                            <li
                                                key={log.id}
                                                className="py-2.5 text-xs"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-mono text-[#f59e0b]">
                                                        {log.action}
                                                    </span>
                                                    <span className="font-mono text-[11px] text-[#717b8f]">
                                                        {new Date(
                                                            log.created_at,
                                                        ).toLocaleString(
                                                            'es-MX',
                                                        )}
                                                    </span>
                                                </div>
                                                <p className="mt-0.5 text-[#e2e4e9]">
                                                    {log.description}
                                                </p>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                                <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                                    <Settings className="h-4 w-4 text-[#f59e0b]" />
                                    Accesos rápidos
                                </h3>
                                <div className="grid gap-2.5 sm:grid-cols-2">
                                    <Link
                                        href="/admin/asistente"
                                        className="rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-3 transition-colors hover:border-[#f59e0b]"
                                    >
                                        <p className="text-sm font-semibold text-[#f9fafb]">
                                            Asistente inicial
                                        </p>
                                        <p className="mt-0.5 text-xs text-[#9ba3af]">
                                            Servicios, barberos, horarios y
                                            SMTP.
                                        </p>
                                    </Link>
                                    <Link
                                        href="/admin/configuracion"
                                        className="rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-3 transition-colors hover:border-[#f59e0b]"
                                    >
                                        <p className="text-sm font-semibold text-[#f9fafb]">
                                            Configuración
                                        </p>
                                        <p className="mt-0.5 text-xs text-[#9ba3af]">
                                            Contraseña, correo y datos del
                                            local.
                                        </p>
                                    </Link>
                                    <Link
                                        href="/admin/bitacora"
                                        className="rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-3 transition-colors hover:border-[#f59e0b]"
                                    >
                                        <p className="text-sm font-semibold text-[#f9fafb]">
                                            Bitácora inalterable
                                        </p>
                                        <p className="mt-0.5 text-xs text-[#9ba3af]">
                                            Auditoría de seguridad de solo
                                            lectura.
                                        </p>
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {/* Period selector & Full Report CTA */}
                        <div className="flex flex-col gap-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-[11px] font-semibold tracking-wider text-[#9ba3af] uppercase">
                                    Periodo:
                                </span>
                                {(
                                    [
                                        { key: 'day', label: 'Día' },
                                        { key: 'week', label: 'Semana' },
                                        { key: 'month', label: 'Mes' },
                                    ] as const
                                ).map((opt) => (
                                    <button
                                        key={opt.key}
                                        type="button"
                                        onClick={() => switchPeriod(opt.key)}
                                        className={`rounded-[2px] border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                            performancePeriod === opt.key
                                                ? 'border-[#f59e0b] bg-[#f59e0b] text-[#0e1013]'
                                                : 'border-[#262a34] bg-[#0e1013] text-[#9ba3af] hover:text-[#f9fafb]'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                                <span className="ml-1 font-mono text-xs text-[#717b8f]">
                                    {performance.period_label}
                                </span>
                            </div>

                            <Link
                                href={`/admin/reportes?period=${performance.period}&from=${performance.date_from}&to=${performance.date_to}`}
                                className="inline-flex items-center gap-2 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                <BarChart3 className="h-4 w-4" />
                                Ver reporte completo
                            </Link>
                        </div>

                        {/* Top KPIs: Revenue + Monthly Goal + Clients + Pending Settlements */}
                        <div className="grid gap-4 lg:grid-cols-3">
                            {/* Revenue & Monthly Goal */}
                            <div className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                                <Link
                                    href={`/admin/ventas?from=${performance.date_from}&to=${performance.date_to}`}
                                    className="group block"
                                >
                                    <div className="flex items-center justify-between text-[#9ba3af]">
                                        <span className="text-xs font-medium">
                                            Ingresos totales del periodo
                                        </span>
                                        <CreditCard className="h-4 w-4 text-[#f59e0b]" />
                                    </div>
                                    <div className="mt-2 flex items-baseline justify-between gap-2">
                                        <p className="font-mono text-3xl font-bold text-emerald-400 tabular-nums group-hover:underline">
                                            $
                                            {performance.revenue.current.toLocaleString(
                                                'es-MX',
                                                {
                                                    minimumFractionDigits: 2,
                                                    maximumFractionDigits: 2,
                                                },
                                            )}
                                        </p>
                                        {performance.revenue.delta_percent !==
                                            null && (
                                            <span
                                                className={`inline-flex items-center gap-1 rounded-[2px] px-2 py-0.5 font-mono text-[11px] font-semibold ${
                                                    performance.revenue
                                                        .delta_percent >= 0
                                                        ? 'bg-emerald-500/15 text-emerald-300'
                                                        : 'bg-red-500/15 text-red-300'
                                                }`}
                                            >
                                                {performance.revenue
                                                    .delta_percent >= 0 ? (
                                                    <TrendingUp className="h-3 w-3" />
                                                ) : (
                                                    <TrendingDown className="h-3 w-3" />
                                                )}
                                                {performance.revenue
                                                    .delta_percent >= 0
                                                    ? '+'
                                                    : ''}
                                                {
                                                    performance.revenue
                                                        .delta_percent
                                                }
                                                %
                                            </span>
                                        )}
                                    </div>
                                    <p className="mt-1 text-[11px] text-[#717b8f]">
                                        Periodo anterior: $
                                        {performance.revenue.previous.toFixed(
                                            2,
                                        )}
                                    </p>
                                </Link>

                                <div className="border-t border-[#262a34] pt-3">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="text-[#9ba3af]">
                                            Meta mensual
                                        </span>
                                        {performance.monthly_goal.goal_amount >
                                        0 ? (
                                            <span className="font-mono font-bold text-[#f59e0b] tabular-nums">
                                                {
                                                    performance.monthly_goal
                                                        .progress_percent
                                                }
                                                % ($
                                                {performance.monthly_goal.month_revenue.toFixed(
                                                    0,
                                                )}{' '}
                                                / $
                                                {performance.monthly_goal.goal_amount.toFixed(
                                                    0,
                                                )}
                                                )
                                            </span>
                                        ) : (
                                            <Link
                                                href="/admin/configuracion"
                                                className="text-[11px] font-semibold text-[#f59e0b] hover:underline"
                                            >
                                                Configurar meta
                                            </Link>
                                        )}
                                    </div>
                                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-[2px] border border-[#262a34] bg-[#0e1013]">
                                        <div
                                            className="h-full bg-[#f59e0b] transition-all"
                                            style={{
                                                width: `${performance.monthly_goal.bar_percent}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* New vs Returning Clients */}
                            <Link
                                href="/admin/clientes"
                                className="flex flex-col justify-between rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 transition-colors hover:border-[#f59e0b]/60"
                            >
                                <div>
                                    <div className="flex items-center justify-between text-[#9ba3af]">
                                        <span className="text-xs font-medium">
                                            Clientes nuevos vs. frecuentes
                                        </span>
                                        <Users className="h-4 w-4 text-[#f59e0b]" />
                                    </div>
                                    <p className="mt-2 font-mono text-2xl font-bold text-[#f9fafb] tabular-nums">
                                        {
                                            performance.clients_breakdown
                                                .total_unique
                                        }{' '}
                                        <span className="text-xs font-normal text-[#9ba3af]">
                                            clientes atendidos
                                        </span>
                                    </p>
                                </div>

                                <div className="mt-4 space-y-2.5">
                                    <div className="flex h-3 w-full overflow-hidden rounded-[2px] border border-[#262a34] bg-[#0e1013]">
                                        <div
                                            className="bg-[#f59e0b]"
                                            style={{
                                                width: `${performance.clients_breakdown.new_percent}%`,
                                            }}
                                            title="Clientes nuevos"
                                        />
                                        <div
                                            className="bg-emerald-500"
                                            style={{
                                                width: `${performance.clients_breakdown.returning_percent}%`,
                                            }}
                                            title="Clientes frecuentes"
                                        />
                                    </div>
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="flex items-center gap-1.5 text-[#e2e4e9]">
                                            <span className="h-2.5 w-2.5 rounded-[1px] bg-[#f59e0b]" />
                                            Nuevos:{' '}
                                            <strong className="font-mono">
                                                {
                                                    performance
                                                        .clients_breakdown
                                                        .new_clients
                                                }
                                            </strong>{' '}
                                            (
                                            {
                                                performance.clients_breakdown
                                                    .new_percent
                                            }
                                            %)
                                        </span>
                                        <span className="flex items-center gap-1.5 text-[#e2e4e9]">
                                            <span className="h-2.5 w-2.5 rounded-[1px] bg-emerald-500" />
                                            Frecuentes:{' '}
                                            <strong className="font-mono">
                                                {
                                                    performance
                                                        .clients_breakdown
                                                        .returning_clients
                                                }
                                            </strong>{' '}
                                            (
                                            {
                                                performance.clients_breakdown
                                                    .returning_percent
                                            }
                                            %)
                                        </span>
                                    </div>
                                </div>
                            </Link>

                            {/* Pending Settlements */}
                            <Link
                                href={`/admin/liquidacion?period=${performance.period}`}
                                className="flex flex-col justify-between rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 transition-colors hover:border-[#f59e0b]/60"
                            >
                                <div>
                                    <div className="flex items-center justify-between text-[#9ba3af]">
                                        <span className="text-xs font-medium">
                                            Liquidaciones pendientes de pago
                                        </span>
                                        <Wallet className="h-4 w-4 text-[#f59e0b]" />
                                    </div>
                                    <p className="mt-2 font-mono text-3xl font-bold text-[#f59e0b] tabular-nums">
                                        $
                                        {performance.pending_settlements.total_pending_amount.toLocaleString(
                                            'es-MX',
                                            {
                                                minimumFractionDigits: 2,
                                                maximumFractionDigits: 2,
                                            },
                                        )}
                                    </p>
                                </div>

                                <div className="mt-4 flex items-center justify-between border-t border-[#262a34] pt-3 text-xs">
                                    <span className="text-[#9ba3af]">
                                        {
                                            performance.pending_settlements
                                                .barbers_pending_count
                                        }{' '}
                                        barbero(s) con saldo pendiente
                                    </span>
                                    <span className="inline-flex items-center gap-1 font-semibold text-[#f59e0b]">
                                        Ir a liquidación
                                        <ArrowRight className="h-3.5 w-3.5" />
                                    </span>
                                </div>
                            </Link>
                        </div>

                        {/* Top 5 Services & Barber Performance */}
                        <div className="grid gap-6 lg:grid-cols-2">
                            {/* Top 5 Services */}
                            <div className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                                <div className="flex items-center justify-between">
                                    <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                                        <Scissors className="h-4 w-4 text-[#f59e0b]" />
                                        Top 5 servicios más solicitados
                                    </h3>
                                    <Link
                                        href="/admin/servicios"
                                        className="text-xs text-[#f59e0b] hover:underline"
                                    >
                                        Ver servicios
                                    </Link>
                                </div>

                                {performance.top_services.length === 0 ? (
                                    <p className="py-6 text-center text-xs text-[#717b8f]">
                                        Sin servicios registrados en este
                                        periodo.
                                    </p>
                                ) : (
                                    <div className="space-y-3">
                                        {(() => {
                                            const maxCount = Math.max(
                                                ...performance.top_services.map(
                                                    (s) => s.count,
                                                ),
                                                1,
                                            );
                                            return performance.top_services.map(
                                                (svc, idx) => (
                                                    <Link
                                                        key={svc.service_id}
                                                        href={`/admin/servicios?service_id=${svc.service_id}`}
                                                        className="block space-y-1 rounded-[2px] p-1.5 transition-colors hover:bg-[#1a1e26]"
                                                    >
                                                        <div className="flex items-center justify-between text-xs">
                                                            <span className="font-semibold text-[#f9fafb]">
                                                                {idx + 1}.{' '}
                                                                {svc.name}
                                                            </span>
                                                            <span className="font-mono text-[#9ba3af] tabular-nums">
                                                                {svc.count}{' '}
                                                                servicios · $
                                                                {svc.revenue.toFixed(
                                                                    2,
                                                                )}
                                                            </span>
                                                        </div>
                                                        <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[#0e1013]">
                                                            <div
                                                                className="h-full bg-[#f59e0b]"
                                                                style={{
                                                                    width: `${Math.round((svc.count / maxCount) * 100)}%`,
                                                                }}
                                                            />
                                                        </div>
                                                    </Link>
                                                ),
                                            );
                                        })()}
                                    </div>
                                )}
                            </div>

                            {/* Barber Performance */}
                            <div className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                                <div className="flex items-center justify-between">
                                    <h3 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                                        <Users className="h-4 w-4 text-[#f59e0b]" />
                                        Rendimiento por barbero
                                    </h3>
                                    <Link
                                        href="/admin/barberos"
                                        className="text-xs text-[#f59e0b] hover:underline"
                                    >
                                        Ver equipo
                                    </Link>
                                </div>

                                {performance.barber_performance.length === 0 ? (
                                    <p className="py-6 text-center text-xs text-[#717b8f]">
                                        Sin actividad de barberos en este
                                        periodo.
                                    </p>
                                ) : (
                                    <div className="space-y-2.5">
                                        {(() => {
                                            const maxRev = Math.max(
                                                ...performance.barber_performance.map(
                                                    (b) => b.revenue,
                                                ),
                                                1,
                                            );
                                            return performance.barber_performance.map(
                                                (b) => (
                                                    <Link
                                                        key={b.barber_id}
                                                        href={`/admin/agenda?view=list&from=${performance.date_from}&to=${performance.date_to}&barber_id=${b.barber_id}`}
                                                        className={`block space-y-1.5 rounded-[2px] border p-3 transition-colors ${
                                                            b.is_top_earner
                                                                ? 'border-[#f59e0b]/70 bg-[#f59e0b]/10'
                                                                : 'border-[#262a34] bg-[#0e1013] hover:border-[#3d4452]'
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between gap-2 text-xs">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-semibold text-[#f9fafb]">
                                                                    {b.name}
                                                                </span>
                                                                {b.is_top_earner && (
                                                                    <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#f59e0b] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0e1013]">
                                                                        <Crown className="h-3 w-3" />
                                                                        Mayor
                                                                        recaudación
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <span className="font-mono font-bold text-emerald-400 tabular-nums">
                                                                $
                                                                {b.revenue.toFixed(
                                                                    2,
                                                                )}
                                                            </span>
                                                        </div>
                                                        <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[#14171d]">
                                                            <div
                                                                className={`h-full ${
                                                                    b.is_top_earner
                                                                        ? 'bg-[#f59e0b]'
                                                                        : 'bg-emerald-500'
                                                                }`}
                                                                style={{
                                                                    width: `${Math.round((b.revenue / maxRev) * 100)}%`,
                                                                }}
                                                            />
                                                        </div>
                                                        <p className="font-mono text-[11px] text-[#9ba3af]">
                                                            {b.services_count}{' '}
                                                            servicios ·
                                                            Propinas: $
                                                            {b.tips_total.toFixed(
                                                                2,
                                                            )}
                                                        </p>
                                                    </Link>
                                                ),
                                            );
                                        })()}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {showOpenCashModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <form
                        onSubmit={handleOpenCash}
                        className="w-full max-w-sm space-y-4 rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5"
                    >
                        <div className="flex items-center justify-between">
                            <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                Abrir caja del día
                            </h2>
                            <button
                                type="button"
                                onClick={() => setShowOpenCashModal(false)}
                            >
                                <X className="h-5 w-5 text-[#9ba3af]" />
                            </button>
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-[#e2e4e9]">
                                Fondo inicial ($)
                            </label>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                required
                                value={openCashForm.data.opening_balance}
                                onChange={(e) =>
                                    openCashForm.setData(
                                        'opening_balance',
                                        e.target.value,
                                    )
                                }
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 font-mono text-sm text-[#f9fafb]"
                            />
                        </div>
                        <input
                            type="text"
                            placeholder="Notas de apertura (opcional)"
                            value={openCashForm.data.notes}
                            onChange={(e) =>
                                openCashForm.setData('notes', e.target.value)
                            }
                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                        />
                        <button
                            type="submit"
                            disabled={openCashForm.processing}
                            className="w-full rounded-[2px] bg-[#f59e0b] py-2.5 text-xs font-bold text-[#0e1013]"
                        >
                            Confirmar apertura
                        </button>
                    </form>
                </div>
            )}
        </>
    );
}
