import { Head, router } from '@inertiajs/react';
import {
    Calendar,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    Play,
    RefreshCw,
    UserX,
} from 'lucide-react';
import { useState } from 'react';
import QuickChargeCard, {
    type QuickChargeConfig,
    type QuickChargeTarget,
} from '@/components/quick-charge-card';

type BarberAppointment = {
    id: number;
    attendee_display: string;
    service_name: string;
    duration_minutes: number;
    quoted_price: number;
    has_sale: boolean;
    date_label: string;
    time_label: string;
    starts_at: string;
    status: string;
    status_label: string;
    client_notes: string | null;
    appointment_notes: string | null;
    previous_cuts: string[];
    can_mark_no_show: boolean;
    no_show_enabled_at: string;
    reschedule_requested: boolean;
    reassigned_out: boolean;
    reassigned_to_name: string | null;
};

type Props = {
    selectedDate: string;
    view: 'day' | 'week';
    statusFilter: string;
    isWalkInOnly: boolean;
    toleranceMinutes: number;
    appointments: BarberAppointment[];
    quickChargeConfig: QuickChargeConfig;
};

export default function BarberAgenda({
    selectedDate,
    view,
    statusFilter,
    isWalkInOnly,
    toleranceMinutes,
    appointments,
    quickChargeConfig,
}: Props) {
    const [expandedId, setExpandedId] = useState<number | null>(null);
    const [chargeTarget, setChargeTarget] = useState<QuickChargeTarget | null>(
        null,
    );

    const navigate = (
        nextDate: string,
        nextView = view,
        nextStatus = statusFilter,
    ) => {
        router.get(
            '/barbero/agenda',
            { date: nextDate, view: nextView, status: nextStatus },
            { preserveState: true },
        );
    };

    const shiftDate = (days: number) => {
        const d = new Date(`${selectedDate}T12:00:00`);
        d.setDate(d.getDate() + days);
        navigate(d.toISOString().slice(0, 10));
    };

    const requestReschedule = (id: number) => {
        const reason =
            window.prompt(
                'Motivo opcional para solicitar reprogramación al administrador:',
            ) ?? '';
        router.post(`/barbero/citas/${id}/solicitar-reprogramacion`, {
            reason,
        });
    };

    return (
        <>
            <Head title="Agenda — Barbero" />

            <div className="space-y-4">
                {/* Date & View Navigation */}
                <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-3">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={() => shiftDate(view === 'week' ? -7 : -1)}
                            className="rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-2 text-[#e2e4e9]"
                            aria-label="Anterior"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </button>

                        <input
                            type="date"
                            value={selectedDate}
                            onChange={(e) => navigate(e.target.value)}
                            className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-1.5 font-mono text-xs text-[#f9fafb]"
                        />

                        <button
                            type="button"
                            onClick={() => shiftDate(view === 'week' ? 7 : 1)}
                            className="rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-2 text-[#e2e4e9]"
                            aria-label="Siguiente"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex rounded-[2px] border border-[#262a34] bg-[#0e1013] p-0.5">
                            <button
                                type="button"
                                onClick={() =>
                                    navigate(selectedDate, 'day', statusFilter)
                                }
                                className={`rounded-[2px] px-3 py-1 text-[11px] font-semibold ${
                                    view === 'day'
                                        ? 'bg-[#f59e0b] text-[#0e1013]'
                                        : 'text-[#9ba3af]'
                                }`}
                            >
                                Día
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    navigate(selectedDate, 'week', statusFilter)
                                }
                                className={`rounded-[2px] px-3 py-1 text-[11px] font-semibold ${
                                    view === 'week'
                                        ? 'bg-[#f59e0b] text-[#0e1013]'
                                        : 'text-[#9ba3af]'
                                }`}
                            >
                                Semana
                            </button>
                        </div>

                        <select
                            value={statusFilter}
                            onChange={(e) =>
                                navigate(selectedDate, view, e.target.value)
                            }
                            className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-1 text-[11px] text-[#e2e4e9]"
                        >
                            <option value="all">Todos los estados</option>
                            <option value="confirmed">Confirmadas</option>
                            <option value="in_progress">En curso</option>
                            <option value="completed">Completadas</option>
                            <option value="no_show">No asistió</option>
                            <option value="cancelled">Canceladas</option>
                        </select>
                    </div>
                </div>

                {isWalkInOnly && (
                    <div className="rounded-[4px] border border-amber-500/40 bg-amber-500/10 p-4 text-xs font-semibold text-amber-300">
                        Hoy trabajamos solo por orden de llegada (sin cita)
                    </div>
                )}

                {appointments.length === 0 ? (
                    <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center">
                        <Calendar className="mx-auto h-7 w-7 text-[#717b8f]" />
                        <p className="text-xs text-[#9ba3af]">
                            No hay citas en este rango.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {appointments.map((appt) => {
                            const isExpanded = expandedId === appt.id;
                            return (
                                <div
                                    key={appt.id}
                                    className={`space-y-3 rounded-[4px] border bg-[#14171d] p-4 ${
                                        appt.reassigned_out
                                            ? 'border-[#262a34] opacity-70'
                                            : appt.status === 'in_progress'
                                              ? 'border-[#f59e0b]'
                                              : 'border-[#262a34]'
                                    }`}
                                >
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setExpandedId(
                                                isExpanded ? null : appt.id,
                                            )
                                        }
                                        className="flex w-full items-start justify-between gap-2 text-left"
                                    >
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#f59e0b]">
                                                    <Clock className="h-3.5 w-3.5" />
                                                    {view === 'week'
                                                        ? `${appt.date_label} · `
                                                        : ''}
                                                    {appt.time_label}
                                                </span>
                                                <span className="rounded-[2px] bg-[#1a1e26] px-2 py-0.5 font-mono text-[10px] text-[#e2e4e9]">
                                                    {appt.status_label}
                                                </span>
                                            </div>
                                            <p className="mt-1 font-display text-base font-bold text-[#f9fafb]">
                                                {appt.attendee_display}
                                            </p>
                                            <p className="text-xs text-[#9ba3af]">
                                                {appt.service_name} ·{' '}
                                                {appt.duration_minutes} min
                                            </p>
                                        </div>
                                    </button>

                                    {appt.reassigned_out && (
                                        <p className="rounded-[2px] bg-[#1a1e26] px-2.5 py-1.5 text-[11px] text-[#9ba3af]">
                                            Cita reasignada a{' '}
                                            {appt.reassigned_to_name} por
                                            ausencia.
                                        </p>
                                    )}

                                    {isExpanded && (
                                        <div className="space-y-2 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-3 text-xs">
                                            <div>
                                                <p className="font-mono text-[10px] text-[#717b8f] uppercase">
                                                    Notas de preferencias
                                                </p>
                                                <p className="text-[#e2e4e9]">
                                                    {appt.client_notes ||
                                                        'Sin notas registradas.'}
                                                </p>
                                                {appt.appointment_notes && (
                                                    <p className="mt-1 text-[#f59e0b]">
                                                        Nota de la cita:{' '}
                                                        {appt.appointment_notes}
                                                    </p>
                                                )}
                                            </div>
                                            {appt.previous_cuts.length > 0 && (
                                                <div className="border-t border-[#262a34] pt-2">
                                                    <p className="font-mono text-[10px] text-[#717b8f] uppercase">
                                                        Cortes previos contigo
                                                    </p>
                                                    <ul className="mt-1 space-y-0.5 text-[#9ba3af]">
                                                        {appt.previous_cuts.map(
                                                            (c, idx) => (
                                                                <li key={idx}>
                                                                    • {c}
                                                                </li>
                                                            ),
                                                        )}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {!appt.reassigned_out &&
                                        (appt.status === 'confirmed' ||
                                            appt.status === 'pending' ||
                                            appt.status === 'in_progress') && (
                                            <div className="flex flex-wrap gap-2 border-t border-[#262a34] pt-3">
                                                {appt.status !==
                                                'in_progress' ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            router.post(
                                                                `/barbero/citas/${appt.id}/iniciar`,
                                                            )
                                                        }
                                                        className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-3 py-2 text-xs font-bold text-[#0e1013]"
                                                    >
                                                        <Play className="h-3.5 w-3.5" />
                                                        Iniciar servicio
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setChargeTarget({
                                                                mode: 'appointment',
                                                                appointment_id:
                                                                    appt.id,
                                                                service_name:
                                                                    appt.service_name,
                                                                service_price:
                                                                    appt.quoted_price,
                                                                pricing_tier_label:
                                                                    'Precio con cita',
                                                                client_label:
                                                                    appt.attendee_display,
                                                            })
                                                        }
                                                        className="inline-flex items-center gap-1.5 rounded-[2px] bg-emerald-500 px-3 py-2 text-xs font-bold text-[#0e1013]"
                                                    >
                                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                                        Completar y cobrar
                                                    </button>
                                                )}

                                                {appt.status !==
                                                    'in_progress' && (
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            !appt.can_mark_no_show
                                                        }
                                                        onClick={() =>
                                                            router.post(
                                                                `/barbero/citas/${appt.id}/no-asistio`,
                                                            )
                                                        }
                                                        title={
                                                            appt.can_mark_no_show
                                                                ? 'Marcar que no asistió'
                                                                : `Disponible tras ${toleranceMinutes} min de tolerancia (${appt.no_show_enabled_at})`
                                                        }
                                                        className={`inline-flex items-center gap-1.5 rounded-[2px] border px-3 py-2 text-xs font-semibold ${
                                                            appt.can_mark_no_show
                                                                ? 'border-red-500/40 bg-red-500/10 text-red-300'
                                                                : 'cursor-not-allowed border-[#262a34] bg-[#0e1013] text-[#717b8f] opacity-60'
                                                        }`}
                                                    >
                                                        <UserX className="h-3.5 w-3.5" />
                                                        No asistió
                                                        {!appt.can_mark_no_show &&
                                                            ` (${appt.no_show_enabled_at})`}
                                                    </button>
                                                )}

                                                {appt.status !==
                                                    'in_progress' && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            requestReschedule(
                                                                appt.id,
                                                            )
                                                        }
                                                        className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-2 text-xs font-semibold text-[#e2e4e9]"
                                                    >
                                                        <RefreshCw className="h-3.5 w-3.5" />
                                                        {appt.reschedule_requested
                                                            ? 'Reprog. solicitada'
                                                            : 'Solicitar reprogramación'}
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <QuickChargeCard
                key={
                    chargeTarget
                        ? `agenda-${chargeTarget.appointment_id}`
                        : 'closed'
                }
                open={chargeTarget !== null}
                onClose={() => setChargeTarget(null)}
                target={chargeTarget}
                config={quickChargeConfig}
                submitUrl="/barbero/cobros"
            />
        </>
    );
}
