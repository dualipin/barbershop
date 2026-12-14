import { Head, router } from '@inertiajs/react';
import {
    BarChart3,
    Calendar,
    Download,
    FileSpreadsheet,
    FileText,
    Package,
    Percent,
    Sparkles,
    UserCheck,
    Users,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type ReportPayload = {
    range: { period: string; label: string; from: string; to: string };
    revenue_summary: {
        total: number;
        services_revenue: number;
        products_revenue: number;
        orders_revenue: number;
        by_barber: Array<{
            barber_id: number;
            name: string;
            services_count: number;
            revenue: number;
            tips_total: number;
        }>;
        by_service: Array<{
            service_id: number | null;
            name: string;
            count: number;
            revenue: number;
        }>;
        by_product: Array<{
            product_id: number | null;
            name: string;
            quantity: number;
            revenue: number;
        }>;
    };
    appointments_comparison: {
        completed: number;
        cancelled: number;
        no_show: number;
        pending: number;
        confirmed: number;
        in_progress: number;
        total: number;
        completion_rate: number;
        no_show_rate: number;
    };
    clients_retention: {
        new_clients: number;
        returning_clients: number;
        total_unique: number;
        new_percent: number;
        returning_percent: number;
    };
    tips_summary: {
        total_tips: number;
        by_barber: Array<{
            barber_id: number | null;
            name: string;
            tips_total: number;
            sales_count: number;
        }>;
    };
    attendance_summary: {
        totals: {
            present: number;
            late: number;
            absent: number;
            excused_absence: number;
            total: number;
            punctuality_rate: number;
        };
        by_barber: Array<{
            barber_id: number;
            name: string;
            present: number;
            late: number;
            absent: number;
            excused_absence: number;
            total: number;
            punctuality_rate: number;
        }>;
    };
    inventory_movements: {
        summary: Array<{
            type: string;
            label: string;
            count: number;
            units: number;
        }>;
        items: Array<{
            id: number;
            date_time: string;
            product_name: string;
            type_label: string;
            quantity: number;
            stock_after: number;
            user_name: string;
            detail: string;
        }>;
    };
    discounts_by_barber: {
        total_discounted: number;
        summary: Array<{
            barber_name: string;
            count: number;
            total_discounted: number;
        }>;
        items: Array<{
            id: number;
            date_time: string;
            receipt_number: string;
            barber_name: string;
            client_name: string;
            item_summary: string;
            original_amount: number;
            discount_amount: number;
            reason: string;
            promotion_or_coupon: string;
            status_label: string;
        }>;
    };
};

type Props = {
    report: ReportPayload;
    filters: {
        period: string;
        from: string;
        to: string;
        barber_id: string;
        service_id: string;
        status: string;
    };
    barbers: Array<{ id: number; name: string }>;
    services: Array<{ id: number; name: string }>;
};

export default function AdminReports({
    report,
    filters,
    barbers,
    services,
}: Props) {
    const [period, setPeriod] = useState(filters.period || 'month');
    const [from, setFrom] = useState(filters.from || '');
    const [to, setTo] = useState(filters.to || '');
    const [barberId, setBarberId] = useState(filters.barber_id || '');
    const [serviceId, setServiceId] = useState(filters.service_id || '');
    const [status, setStatus] = useState(filters.status || 'all');

    const buildQueryParams = () => {
        const params = new URLSearchParams();
        params.set('period', period);
        if (period === 'custom') {
            if (from) params.set('from', from);
            if (to) params.set('to', to);
        }
        if (barberId) params.set('barber_id', barberId);
        if (serviceId) params.set('service_id', serviceId);
        if (status && status !== 'all') params.set('status', status);
        return params.toString();
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        router.get(
            '/admin/reportes',
            {
                period,
                from: period === 'custom' ? from || undefined : undefined,
                to: period === 'custom' ? to || undefined : undefined,
                barber_id: barberId || undefined,
                service_id: serviceId || undefined,
                status: status !== 'all' ? status : undefined,
            },
            { preserveState: true },
        );
    };

    const queryStr = buildQueryParams();

    return (
        <>
            <Head title="Reportes — Administrador" />

            <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-[#f9fafb]">
                            <BarChart3 className="h-6 w-6 text-[#f59e0b]" />
                            Reportes operativos y financieros
                        </h1>
                        <p className="text-xs text-[#9ba3af]">
                            Periodo activo: {report.range.label} (
                            {report.range.from} al {report.range.to})
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <a
                            href={`/admin/reportes/exportar/pdf?${queryStr}`}
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3.5 py-2 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b] hover:text-[#f59e0b]"
                        >
                            <FileText className="h-4 w-4 text-red-400" />
                            Exportar a PDF
                        </a>
                        <a
                            href={`/admin/reportes/exportar/excel?${queryStr}`}
                            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-3.5 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                        >
                            <FileSpreadsheet className="h-4 w-4" />
                            Exportar a Excel
                        </a>
                    </div>
                </div>

                {/* Filters */}
                <form
                    onSubmit={handleSubmit}
                    className="grid items-end gap-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 sm:grid-cols-2 lg:grid-cols-6"
                >
                    <div className="space-y-1">
                        <Label className="text-xs text-[#9ba3af]">
                            Periodo
                        </Label>
                        <select
                            value={period}
                            onChange={(e) => setPeriod(e.target.value)}
                            className="h-9 w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 text-xs text-[#f9fafb]"
                        >
                            <option value="day">Día (Hoy)</option>
                            <option value="week">Semana</option>
                            <option value="month">Mes</option>
                            <option value="custom">Rango personalizado</option>
                        </select>
                    </div>

                    {period === 'custom' && (
                        <>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#9ba3af]">
                                    Desde
                                </Label>
                                <Input
                                    type="date"
                                    value={from}
                                    onChange={(e) => setFrom(e.target.value)}
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-xs text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#9ba3af]">
                                    Hasta
                                </Label>
                                <Input
                                    type="date"
                                    value={to}
                                    onChange={(e) => setTo(e.target.value)}
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-xs text-[#f9fafb]"
                                />
                            </div>
                        </>
                    )}

                    <div className="space-y-1">
                        <Label className="text-xs text-[#9ba3af]">
                            Barbero
                        </Label>
                        <select
                            value={barberId}
                            onChange={(e) => setBarberId(e.target.value)}
                            className="h-9 w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 text-xs text-[#f9fafb]"
                        >
                            <option value="">Todos</option>
                            {barbers.map((b) => (
                                <option key={b.id} value={b.id}>
                                    {b.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-1">
                        <Label className="text-xs text-[#9ba3af]">
                            Servicio
                        </Label>
                        <select
                            value={serviceId}
                            onChange={(e) => setServiceId(e.target.value)}
                            className="h-9 w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 text-xs text-[#f9fafb]"
                        >
                            <option value="">Todos</option>
                            {services.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-1">
                        <Label className="text-xs text-[#9ba3af]">
                            Estado cita
                        </Label>
                        <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            className="h-9 w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 text-xs text-[#f9fafb]"
                        >
                            <option value="all">Todos</option>
                            <option value="completed">Completadas</option>
                            <option value="cancelled">Canceladas</option>
                            <option value="no_show">No asistió</option>
                        </select>
                    </div>

                    <Button
                        type="submit"
                        className="rounded-[2px] bg-[#f59e0b] text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        <Download className="h-3.5 w-3.5" />
                        Generar reporte
                    </Button>
                </form>

                {/* 1. Revenue KPIs */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <p className="text-xs text-[#9ba3af]">
                            Ingresos totales
                        </p>
                        <p className="mt-1 font-mono text-2xl font-bold text-emerald-400">
                            ${report.revenue_summary.total.toFixed(2)}
                        </p>
                    </div>
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <p className="text-xs text-[#9ba3af]">Servicios</p>
                        <p className="mt-1 font-mono text-2xl font-bold text-[#f9fafb]">
                            $
                            {report.revenue_summary.services_revenue.toFixed(2)}
                        </p>
                    </div>
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <p className="text-xs text-[#9ba3af]">
                            Productos mostrador
                        </p>
                        <p className="mt-1 font-mono text-2xl font-bold text-[#f9fafb]">
                            $
                            {report.revenue_summary.products_revenue.toFixed(2)}
                        </p>
                    </div>
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <p className="text-xs text-[#9ba3af]">
                            Propinas acumuladas
                        </p>
                        <p className="mt-1 font-mono text-2xl font-bold text-[#f59e0b]">
                            ${report.tips_summary.total_tips.toFixed(2)}
                        </p>
                    </div>
                </div>

                {/* 2. Barber & Service breakdown */}
                <div className="grid gap-6 lg:grid-cols-2">
                    <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                            <Users className="h-4 w-4 text-[#f59e0b]" />
                            Ingresos y propinas por barbero
                        </h2>
                        {report.revenue_summary.by_barber.length === 0 ? (
                            <p className="text-xs text-[#717b8f]">
                                Sin registros en el periodo.
                            </p>
                        ) : (
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-[#262a34] text-[#9ba3af]">
                                    <tr>
                                        <th className="py-2">Barbero</th>
                                        <th className="py-2 text-right">
                                            Servicios
                                        </th>
                                        <th className="py-2 text-right">
                                            Ingresos
                                        </th>
                                        <th className="py-2 text-right">
                                            Propinas
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#262a34]">
                                    {report.revenue_summary.by_barber.map(
                                        (b, idx) => (
                                            <tr key={idx}>
                                                <td className="py-2 font-semibold text-[#f9fafb]">
                                                    {b.name}
                                                </td>
                                                <td className="py-2 text-right font-mono">
                                                    {b.services_count}
                                                </td>
                                                <td className="py-2 text-right font-mono text-emerald-400">
                                                    ${b.revenue.toFixed(2)}
                                                </td>
                                                <td className="py-2 text-right font-mono text-[#f59e0b]">
                                                    ${b.tips_total.toFixed(2)}
                                                </td>
                                            </tr>
                                        ),
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>

                    <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                            <Sparkles className="h-4 w-4 text-[#f59e0b]" />
                            Ingresos por servicio y producto
                        </h2>
                        {report.revenue_summary.by_service.length === 0 &&
                        report.revenue_summary.by_product.length === 0 ? (
                            <p className="text-xs text-[#717b8f]">
                                Sin ventas registradas en el periodo.
                            </p>
                        ) : (
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-[#262a34] text-[#9ba3af]">
                                    <tr>
                                        <th className="py-2">Concepto</th>
                                        <th className="py-2 text-right">
                                            Cantidad
                                        </th>
                                        <th className="py-2 text-right">
                                            Ingresos
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#262a34]">
                                    {report.revenue_summary.by_service.map(
                                        (s, idx) => (
                                            <tr key={`s-${idx}`}>
                                                <td className="py-2 text-[#f9fafb]">
                                                    {s.name}
                                                </td>
                                                <td className="py-2 text-right font-mono">
                                                    {s.count}
                                                </td>
                                                <td className="py-2 text-right font-mono text-emerald-400">
                                                    ${s.revenue.toFixed(2)}
                                                </td>
                                            </tr>
                                        ),
                                    )}
                                    {report.revenue_summary.by_product.map(
                                        (p, idx) => (
                                            <tr key={`p-${idx}`}>
                                                <td className="py-2 text-[#9ba3af]">
                                                    {p.name} (Producto)
                                                </td>
                                                <td className="py-2 text-right font-mono">
                                                    {p.quantity}
                                                </td>
                                                <td className="py-2 text-right font-mono text-emerald-400">
                                                    ${p.revenue.toFixed(2)}
                                                </td>
                                            </tr>
                                        ),
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                {/* 3. Appointments & Clients + Attendance */}
                <div className="grid gap-6 lg:grid-cols-2">
                    <div className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                            <Calendar className="h-4 w-4 text-[#f59e0b]" />
                            Citas y retención de clientes
                        </h2>
                        <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="rounded-[2px] bg-[#0e1013] p-3">
                                <p className="text-[11px] text-[#9ba3af]">
                                    Completadas
                                </p>
                                <p className="font-mono text-lg font-bold text-emerald-400">
                                    {report.appointments_comparison.completed}
                                </p>
                            </div>
                            <div className="rounded-[2px] bg-[#0e1013] p-3">
                                <p className="text-[11px] text-[#9ba3af]">
                                    Canceladas
                                </p>
                                <p className="font-mono text-lg font-bold text-[#f9fafb]">
                                    {report.appointments_comparison.cancelled}
                                </p>
                            </div>
                            <div className="rounded-[2px] bg-[#0e1013] p-3">
                                <p className="text-[11px] text-[#9ba3af]">
                                    No asistió
                                </p>
                                <p className="font-mono text-lg font-bold text-red-400">
                                    {report.appointments_comparison.no_show}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center justify-between border-t border-[#262a34] pt-3 text-xs">
                            <span>
                                Clientes nuevos:{' '}
                                <strong className="font-mono text-[#f59e0b]">
                                    {report.clients_retention.new_clients} (
                                    {report.clients_retention.new_percent}%)
                                </strong>
                            </span>
                            <span>
                                Clientes frecuentes:{' '}
                                <strong className="font-mono text-emerald-400">
                                    {report.clients_retention.returning_clients}{' '}
                                    (
                                    {report.clients_retention.returning_percent}
                                    %)
                                </strong>
                            </span>
                        </div>
                    </div>

                    <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                            <UserCheck className="h-4 w-4 text-[#f59e0b]" />
                            Puntualidad y asistencia del equipo
                        </h2>
                        {report.attendance_summary.by_barber.length === 0 ? (
                            <p className="text-xs text-[#717b8f]">
                                Sin registros de asistencia en el periodo.
                            </p>
                        ) : (
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-[#262a34] text-[#9ba3af]">
                                    <tr>
                                        <th className="py-2">Barbero</th>
                                        <th className="py-2 text-right">
                                            Presente
                                        </th>
                                        <th className="py-2 text-right">
                                            Retardos
                                        </th>
                                        <th className="py-2 text-right">
                                            Faltas
                                        </th>
                                        <th className="py-2 text-right">
                                            Puntualidad
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#262a34]">
                                    {report.attendance_summary.by_barber.map(
                                        (a) => (
                                            <tr key={a.barber_id}>
                                                <td className="py-2 font-semibold text-[#f9fafb]">
                                                    {a.name}
                                                </td>
                                                <td className="py-2 text-right font-mono">
                                                    {a.present}
                                                </td>
                                                <td className="py-2 text-right font-mono text-[#f59e0b]">
                                                    {a.late}
                                                </td>
                                                <td className="py-2 text-right font-mono text-red-400">
                                                    {a.absent}
                                                </td>
                                                <td className="py-2 text-right font-mono">
                                                    {a.punctuality_rate}%
                                                </td>
                                            </tr>
                                        ),
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>

                {/* 4. Inventory Movements */}
                <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                    <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                        <Package className="h-4 w-4 text-[#f59e0b]" />
                        Movimientos de inventario
                    </h2>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                        {report.inventory_movements.summary.map((ms) => (
                            <div
                                key={ms.type}
                                className="rounded-[2px] border border-[#262a34] bg-[#0e1013] p-2.5 text-xs"
                            >
                                <p className="text-[10px] text-[#9ba3af]">
                                    {ms.label}
                                </p>
                                <p className="font-mono font-bold text-[#f9fafb]">
                                    {ms.count} mov. ({ms.units} u.)
                                </p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* 5. Discounts by Barber */}
                <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                    <div className="flex items-center justify-between">
                        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                            <Percent className="h-4 w-4 text-[#f59e0b]" />
                            Descuentos aplicados por barbero
                        </h2>
                        <span className="font-mono text-xs font-bold text-[#f59e0b]">
                            Total descontado: $
                            {report.discounts_by_barber.total_discounted.toFixed(
                                2,
                            )}
                        </span>
                    </div>

                    {report.discounts_by_barber.items.length === 0 ? (
                        <p className="text-xs text-[#717b8f]">
                            Sin descuentos aplicados en este periodo.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-[#262a34] text-[#9ba3af]">
                                    <tr>
                                        <th className="py-2 pr-3">Fecha</th>
                                        <th className="py-2 pr-3">Barbero</th>
                                        <th className="py-2 pr-3">Cliente</th>
                                        <th className="py-2 pr-3">Concepto</th>
                                        <th className="py-2 pr-3 text-right">
                                            Original
                                        </th>
                                        <th className="py-2 pr-3 text-right">
                                            Descuento
                                        </th>
                                        <th className="py-2 pr-3">Motivo</th>
                                        <th className="py-2">Promo / Cupón</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#262a34]">
                                    {report.discounts_by_barber.items.map(
                                        (d) => (
                                            <tr key={d.id}>
                                                <td className="py-2 pr-3 font-mono whitespace-nowrap text-[#9ba3af]">
                                                    {d.date_time}
                                                </td>
                                                <td className="py-2 pr-3 font-semibold text-[#f9fafb]">
                                                    {d.barber_name}
                                                </td>
                                                <td className="py-2 pr-3 text-[#e2e4e9]">
                                                    {d.client_name}
                                                </td>
                                                <td className="py-2 pr-3 text-[#e2e4e9]">
                                                    {d.item_summary}
                                                </td>
                                                <td className="py-2 pr-3 text-right font-mono">
                                                    $
                                                    {d.original_amount.toFixed(
                                                        2,
                                                    )}
                                                </td>
                                                <td className="py-2 pr-3 text-right font-mono font-bold text-[#f59e0b]">
                                                    -$
                                                    {d.discount_amount.toFixed(
                                                        2,
                                                    )}
                                                </td>
                                                <td className="py-2 pr-3 text-[#9ba3af]">
                                                    {d.reason}
                                                </td>
                                                <td className="py-2 text-[#e2e4e9]">
                                                    {d.promotion_or_coupon}
                                                </td>
                                            </tr>
                                        ),
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
