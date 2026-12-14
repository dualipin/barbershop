import { Head, Link, router } from '@inertiajs/react';
import {
    Calendar,
    CheckCircle2,
    Clock,
    LogIn,
    LogOut,
    Play,
    Scissors,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import QuickChargeCard, {
    type QuickChargeConfig,
    type QuickChargeTarget,
} from '@/components/quick-charge-card';
import RecentSaleUndoBanner, {
    type UndoableSaleInfo,
} from '@/components/recent-sale-undo-banner';

type Props = {
    barber: {
        id: number;
        specialty: string | null;
        availability_status: string;
        can_operate_cash_register: boolean;
        services_count: number;
    };
    attendance: {
        checked_in: boolean;
        checked_out: boolean;
        check_in_time: string | null;
        check_out_time: string | null;
    };
    nextAppointment: {
        id: number;
        attendee_display: string;
        service_name: string;
        quoted_price: number;
        time_label: string;
        status: string;
        client_notes: string | null;
        appointment_notes: string | null;
    } | null;
    todayStats: {
        completed_count: number;
        estimated_earnings: number;
        is_walk_in_only: boolean;
    };
    quickChargeConfig: QuickChargeConfig;
    recentUndoableSale: UndoableSaleInfo | null;
};

export default function BarberToday({
    barber,
    attendance,
    nextAppointment,
    todayStats,
    quickChargeConfig,
    recentUndoableSale,
}: Props) {
    const [chargeTarget, setChargeTarget] = useState<QuickChargeTarget | null>(
        null,
    );

    return (
        <>
            <Head title="Hoy — Barbero" />

            <div className="space-y-4">
                <RecentSaleUndoBanner sale={recentUndoableSale} />

                {/* Attendance Check-in / Check-out Big Button */}
                {!attendance.checked_in ? (
                    <button
                        type="button"
                        onClick={() =>
                            router.post('/barbero/asistencia/entrada')
                        }
                        className="flex w-full items-center justify-center gap-2.5 rounded-[4px] bg-[#f59e0b] py-4 text-sm font-bold text-[#0e1013] shadow-lg transition-all hover:bg-[#d97706] active:scale-[0.99]"
                    >
                        <LogIn className="h-5 w-5" />
                        Registrar entrada
                    </button>
                ) : !attendance.checked_out ? (
                    <div className="flex items-center justify-between gap-3 rounded-[4px] border border-emerald-500/40 bg-emerald-500/10 p-3.5">
                        <div className="text-xs">
                            <p className="font-semibold text-emerald-300">
                                Jornada iniciada
                            </p>
                            <p className="font-mono text-[11px] text-[#9ba3af]">
                                Entrada: {attendance.check_in_time}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() =>
                                router.post('/barbero/asistencia/salida')
                            }
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#14171d] px-3.5 py-2 text-xs font-bold text-[#f9fafb] hover:border-[#f59e0b]"
                        >
                            <LogOut className="h-4 w-4 text-[#f59e0b]" />
                            Registrar salida
                        </button>
                    </div>
                ) : (
                    <div className="flex items-center justify-between rounded-[4px] border border-[#262a34] bg-[#14171d] p-3.5 text-xs text-[#9ba3af]">
                        <span>Jornada concluida hoy</span>
                        <span className="font-mono text-[#e2e4e9]">
                            {attendance.check_in_time} –{' '}
                            {attendance.check_out_time}
                        </span>
                    </div>
                )}

                {todayStats.is_walk_in_only && (
                    <div className="rounded-[4px] border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs font-semibold text-amber-300">
                        Hoy trabajamos solo por orden de llegada (sin cita)
                    </div>
                )}

                {barber.can_operate_cash_register && (
                    <Link
                        href="/barbero/caja"
                        className="flex items-center justify-between rounded-[4px] border border-[#f59e0b]/40 bg-[#14171d] px-4 py-3 text-xs hover:border-[#f59e0b]"
                    >
                        <span className="flex items-center gap-2 font-semibold text-[#f9fafb]">
                            <Wallet className="h-4 w-4 text-[#f59e0b]" />
                            Permiso activo: Operar caja del local
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[#f59e0b]">
                            Abrir módulo →
                        </span>
                    </Link>
                )}

                {/* Day Counters */}
                <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <p className="text-xs text-[#9ba3af]">Servicios hoy</p>
                        <p className="mt-1 font-mono text-2xl font-bold text-[#f9fafb] tabular-nums">
                            {todayStats.completed_count}
                        </p>
                    </div>
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <p className="text-xs text-[#9ba3af]">
                            Ganancia estimada
                        </p>
                        <p className="mt-1 font-mono text-2xl font-bold text-[#f59e0b] tabular-nums">
                            ${todayStats.estimated_earnings.toFixed(2)}
                        </p>
                    </div>
                </div>

                {/* Next Immediate Appointment */}
                {nextAppointment ? (
                    <div className="space-y-3 rounded-[4px] border border-[#f59e0b]/40 bg-[#14171d] p-4">
                        <div className="flex items-center justify-between">
                            <span className="font-mono text-[11px] font-semibold tracking-wider text-[#f59e0b] uppercase">
                                {nextAppointment.status === 'in_progress'
                                    ? 'En curso ahora'
                                    : 'Próxima cita'}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#f9fafb]">
                                <Clock className="h-3.5 w-3.5 text-[#f59e0b]" />
                                {nextAppointment.time_label}
                            </span>
                        </div>

                        <div>
                            <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                {nextAppointment.attendee_display}
                            </h2>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#9ba3af]">
                                <Scissors className="h-3.5 w-3.5 text-[#f59e0b]" />
                                {nextAppointment.service_name} ·{' '}
                                <span className="font-mono text-[#f9fafb]">
                                    ${nextAppointment.quoted_price.toFixed(2)}
                                </span>
                            </p>
                        </div>

                        {(nextAppointment.client_notes ||
                            nextAppointment.appointment_notes) && (
                            <div className="space-y-1 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-3 text-xs text-[#e2e4e9]">
                                <p className="font-mono text-[10px] text-[#9ba3af] uppercase">
                                    Notas de preferencia
                                </p>
                                {nextAppointment.client_notes && (
                                    <p>{nextAppointment.client_notes}</p>
                                )}
                                {nextAppointment.appointment_notes && (
                                    <p className="text-[#f59e0b]">
                                        Nota cita:{' '}
                                        {nextAppointment.appointment_notes}
                                    </p>
                                )}
                            </div>
                        )}

                        {nextAppointment.status === 'in_progress' ? (
                            <button
                                type="button"
                                onClick={() =>
                                    setChargeTarget({
                                        mode: 'appointment',
                                        appointment_id: nextAppointment.id,
                                        service_name:
                                            nextAppointment.service_name,
                                        service_price:
                                            nextAppointment.quoted_price,
                                        pricing_tier_label: 'Precio con cita',
                                        client_label:
                                            nextAppointment.attendee_display,
                                    })
                                }
                                className="inline-flex w-full items-center justify-center gap-2 rounded-[2px] bg-emerald-500 py-3 text-xs font-bold text-[#0e1013] hover:bg-emerald-400"
                            >
                                <CheckCircle2 className="h-4 w-4" />
                                Completar y cobrar
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() =>
                                    router.post(
                                        `/barbero/citas/${nextAppointment.id}/iniciar`,
                                    )
                                }
                                className="inline-flex w-full items-center justify-center gap-2 rounded-[2px] bg-[#f59e0b] py-3 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                <Play className="h-4 w-4" />
                                Iniciar servicio
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 text-center">
                        <Calendar className="mx-auto h-7 w-7 text-[#717b8f]" />
                        <p className="text-sm font-semibold text-[#f9fafb]">
                            Sin citas pendientes por hoy
                        </p>
                        <p className="text-xs text-[#9ba3af]">
                            {barber.specialty ||
                                'Especialista en corte y barba'}{' '}
                            · {barber.services_count} servicios
                        </p>
                        <div className="pt-1">
                            <Link
                                href="/barbero/agenda"
                                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                            >
                                Ver agenda completa
                            </Link>
                        </div>
                    </div>
                )}
            </div>

            <QuickChargeCard
                key={
                    chargeTarget
                        ? `appt-${chargeTarget.appointment_id}`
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
