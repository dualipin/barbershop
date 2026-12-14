import { Head, Link } from '@inertiajs/react';
import {
    Activity,
    ArrowRight,
    Calendar,
    CheckCircle2,
    FileText,
    Package,
    Scissors,
    Settings,
    Sparkles,
    Users,
} from 'lucide-react';
import { useState } from 'react';

type Props = {
    onboarding: {
        completed: boolean;
        completedSteps: number[];
        skippedSteps: number[];
        totalSteps: number;
    };
    stats: {
        servicesCount: number;
        barbersCount: number;
        productsCount: number;
        clientsCount: number;
        todayAppointmentsCount: number;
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

export default function AdminDashboard({ onboarding, stats }: Props) {
    const [activeTab, setActiveTab] = useState<'hoy' | 'rendimiento'>('hoy');
    const progressPercent = Math.round((onboarding.completedSteps.length / onboarding.totalSteps) * 100);
    const hasPendingOnboarding = !onboarding.completed || onboarding.skippedSteps.length > 0;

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
                        {hasPendingOnboarding && (
                            <div className="rounded-[4px] border border-[#f59e0b]/40 bg-[#14171d] p-5">
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2 text-[#f59e0b]">
                                            <Sparkles className="h-4 w-4" />
                                            <span className="font-mono text-xs uppercase tracking-wider font-semibold">
                                                Asistente de configuración inicial ({progressPercent}%)
                                            </span>
                                        </div>
                                        <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                            {onboarding.completed
                                                ? 'Tienes pasos omitidos por completar'
                                                : 'Completa la puesta en marcha de tu barbería'}
                                        </h2>
                                        <p className="text-xs text-[#9ba3af]">
                                            {onboarding.completedSteps.length} de {onboarding.totalSteps} pasos completados
                                            {onboarding.skippedSteps.length > 0 &&
                                                ` · Pasos omitidos: ${onboarding.skippedSteps.join(', ')}`}
                                        </p>
                                    </div>
                                    <Link
                                        href={
                                            onboarding.skippedSteps.length > 0
                                                ? `/admin/asistente?paso=${onboarding.skippedSteps[0]}`
                                                : '/admin/asistente'
                                        }
                                        className="inline-flex items-center gap-2 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706] shrink-0"
                                    >
                                        <span>Retomar asistente</span>
                                        <ArrowRight className="h-4 w-4" />
                                    </Link>
                                </div>

                                <div className="mt-4 h-2 w-full overflow-hidden rounded-[2px] bg-[#0e1013] border border-[#262a34]">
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
                                    <span className="text-xs">Servicios activos</span>
                                    <Scissors className="h-4 w-4 text-[#f59e0b]" />
                                </div>
                                <p className="mt-2 font-mono text-2xl font-bold text-[#f9fafb]">
                                    {stats.servicesCount}
                                </p>
                            </div>

                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                                <div className="flex items-center justify-between text-[#9ba3af]">
                                    <span className="text-xs">Barberos</span>
                                    <Users className="h-4 w-4 text-[#f59e0b]" />
                                </div>
                                <p className="mt-2 font-mono text-2xl font-bold text-[#f9fafb]">
                                    {stats.barbersCount}
                                </p>
                            </div>

                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                                <div className="flex items-center justify-between text-[#9ba3af]">
                                    <span className="text-xs">Productos / Insumos</span>
                                    <Package className="h-4 w-4 text-[#f59e0b]" />
                                </div>
                                <p className="mt-2 font-mono text-2xl font-bold text-[#f9fafb]">
                                    {stats.productsCount}
                                </p>
                            </div>

                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 col-span-2 lg:col-span-1">
                                <div className="flex items-center justify-between text-[#9ba3af]">
                                    <span className="text-xs">Clientes</span>
                                    <CheckCircle2 className="h-4 w-4 text-[#f59e0b]" />
                                </div>
                                <p className="mt-2 font-mono text-2xl font-bold text-[#f9fafb]">
                                    {stats.clientsCount}
                                </p>
                            </div>
                        </div>

                        <div className="grid gap-6 lg:grid-cols-2">
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="font-display text-base font-bold text-[#f9fafb] flex items-center gap-2">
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
                                    <p className="text-xs text-[#717b8f] py-4">
                                        Aún no hay eventos registrados en la bitácora.
                                    </p>
                                ) : (
                                    <ul className="divide-y divide-[#262a34]">
                                        {stats.recentAuditLogs.map((log) => (
                                            <li key={log.id} className="py-2.5 text-xs">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-mono text-[#f59e0b]">{log.action}</span>
                                                    <span className="font-mono text-[11px] text-[#717b8f]">
                                                        {new Date(log.created_at).toLocaleString('es-MX')}
                                                    </span>
                                                </div>
                                                <p className="mt-0.5 text-[#e2e4e9]">{log.description}</p>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 space-y-3">
                                <h3 className="font-display text-base font-bold text-[#f9fafb] flex items-center gap-2">
                                    <Settings className="h-4 w-4 text-[#f59e0b]" />
                                    Accesos rápidos de Fase 1
                                </h3>
                                <div className="grid gap-2.5 sm:grid-cols-2">
                                    <Link
                                        href="/admin/asistente"
                                        className="rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-3 hover:border-[#f59e0b] transition-colors"
                                    >
                                        <p className="text-sm font-semibold text-[#f9fafb]">Asistente inicial</p>
                                        <p className="mt-0.5 text-xs text-[#9ba3af]">Servicios, barberos, horarios y SMTP.</p>
                                    </Link>
                                    <Link
                                        href="/admin/configuracion"
                                        className="rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-3 hover:border-[#f59e0b] transition-colors"
                                    >
                                        <p className="text-sm font-semibold text-[#f9fafb]">Configuración</p>
                                        <p className="mt-0.5 text-xs text-[#9ba3af]">Contraseña, correo y datos del local.</p>
                                    </Link>
                                    <Link
                                        href="/admin/bitacora"
                                        className="rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-3 hover:border-[#f59e0b] transition-colors"
                                    >
                                        <p className="text-sm font-semibold text-[#f9fafb]">Bitácora inalterable</p>
                                        <p className="mt-0.5 text-xs text-[#9ba3af]">Auditoría de seguridad de solo lectura.</p>
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center space-y-2">
                        <Activity className="mx-auto h-8 w-8 text-[#f59e0b]" />
                        <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                            Pestaña Rendimiento — Fase 5
                        </h2>
                        <p className="mx-auto max-w-md text-sm text-[#9ba3af]">
                            Las métricas históricas, comparativas por periodo, meta mensual y gráficas de rendimiento por barbero se habilitarán en la Fase 5.
                        </p>
                    </div>
                )}
            </div>
        </>
    );
}
