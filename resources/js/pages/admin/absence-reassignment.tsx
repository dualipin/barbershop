import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, Users, XCircle } from 'lucide-react';
import { useState } from 'react';

type PlanItem = {
    appointment: {
        id: number;
        client_name: string;
        attendee_display: string;
        service_id: number;
        service_name: string;
        date_label: string;
        time_label: string;
    };
    strategy: 'reassign_same_time' | 'move_same_day' | 'cancel_saturated';
    suggested_barber_id: number | null;
    suggested_barber_name: string | null;
    suggested_starts_at: string | null;
    suggested_time: string | null;
    alternative_barbers: Array<{ id: number; name: string }>;
    same_day_options: Array<{
        barber_id: number;
        barber_name: string;
        starts_at: string;
        time: string;
    }>;
};

type Props = {
    block: {
        id: number;
        barber_name: string;
        type_label: string;
        status: string;
        status_label: string;
        starts_at: string;
        ends_at: string;
        reason: string | null;
    };
    plan: PlanItem[];
};

export default function AbsenceReassignment({ block, plan }: Props) {
    const [decisions, setDecisions] = useState<
        Record<
            number,
            {
                action: string;
                barber_id: number | null;
                starts_at: string | null;
            }
        >
    >(() => {
        const init: Record<
            number,
            {
                action: string;
                barber_id: number | null;
                starts_at: string | null;
            }
        > = {};
        for (const item of plan) {
            init[item.appointment.id] = {
                action: item.strategy,
                barber_id: item.suggested_barber_id,
                starts_at: item.suggested_starts_at,
            };
        }
        return init;
    });

    const handleReassignAll = () => {
        router.post(`/admin/ausencias/${block.id}/resolver`, {
            decisions,
        });
    };

    return (
        <>
            <Head title="Reasignación de citas — Administrador" />

            <div className="space-y-6">
                <Link
                    href="/admin/barberos"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9ba3af] hover:text-[#f59e0b]"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Volver a Barberos
                </Link>

                <div className="flex flex-col gap-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p className="font-mono text-xs tracking-wider text-[#f59e0b] uppercase">
                            {block.type_label} · {block.status_label}
                        </p>
                        <h1 className="mt-1 font-display text-2xl font-bold text-[#f9fafb]">
                            Ausencia de {block.barber_name}
                        </h1>
                        <p className="text-xs text-[#9ba3af]">
                            Periodo: {block.starts_at} – {block.ends_at}
                            {block.reason ? ` · Motivo: ${block.reason}` : ''}
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() =>
                                router.post(
                                    `/admin/ausencias/${block.id}/rechazar`,
                                )
                            }
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300"
                        >
                            <XCircle className="h-4 w-4" />
                            Rechazar aviso
                        </button>
                        <button
                            type="button"
                            onClick={handleReassignAll}
                            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                        >
                            <CheckCircle2 className="h-4 w-4" />
                            {plan.length > 0
                                ? 'Reasignar todas y aprobar'
                                : 'Aprobar ausencia'}
                        </button>
                    </div>
                </div>

                {plan.length === 0 ? (
                    <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center">
                        <Users className="mx-auto h-7 w-7 text-emerald-400" />
                        <p className="text-sm font-semibold text-[#f9fafb]">
                            No hay citas comprometidas en este periodo
                        </p>
                        <p className="text-xs text-[#9ba3af]">
                            Puedes aprobar la ausencia directamente sin afectar
                            reservas.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {plan.map((item) => {
                            const current = decisions[item.appointment.id];
                            return (
                                <div
                                    key={item.appointment.id}
                                    className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                                >
                                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                        <div>
                                            <p className="font-mono text-xs font-bold text-[#f59e0b]">
                                                {item.appointment.date_label} ·{' '}
                                                {item.appointment.time_label}
                                            </p>
                                            <p className="font-display text-base font-bold text-[#f9fafb]">
                                                {
                                                    item.appointment
                                                        .attendee_display
                                                }{' '}
                                                —{' '}
                                                {item.appointment.service_name}
                                            </p>
                                        </div>

                                        <span className="rounded-[2px] bg-[#1a1e26] px-2.5 py-1 font-mono text-[11px] text-[#e2e4e9]">
                                            {item.strategy ===
                                            'reassign_same_time'
                                                ? 'Misma hora con otro barbero'
                                                : item.strategy ===
                                                    'move_same_day'
                                                  ? 'Horario más cercano mismo día'
                                                  : 'Día saturado (cancelar y reenviar link)'}
                                        </span>
                                    </div>

                                    {item.alternative_barbers.length > 0 && (
                                        <div className="space-y-1">
                                            <label className="text-[11px] text-[#9ba3af]">
                                                Barbero a misma hora:
                                            </label>
                                            <select
                                                value={
                                                    current?.action ===
                                                    'reassign_same_time'
                                                        ? String(
                                                              current.barber_id ??
                                                                  '',
                                                          )
                                                        : ''
                                                }
                                                onChange={(e) =>
                                                    setDecisions((prev) => ({
                                                        ...prev,
                                                        [item.appointment.id]: {
                                                            action: 'reassign_same_time',
                                                            barber_id: Number(
                                                                e.target.value,
                                                            ),
                                                            starts_at:
                                                                item.suggested_starts_at,
                                                        },
                                                    }))
                                                }
                                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                            >
                                                {item.alternative_barbers.map(
                                                    (alt) => (
                                                        <option
                                                            key={alt.id}
                                                            value={alt.id}
                                                        >
                                                            {alt.name} (misma
                                                            hora)
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                        </div>
                                    )}

                                    {item.alternative_barbers.length === 0 &&
                                        item.same_day_options.length > 0 && (
                                            <div className="space-y-1">
                                                <label className="text-[11px] text-[#9ba3af]">
                                                    Horario más cercano el mismo
                                                    día:
                                                </label>
                                                <select
                                                    value={`${current?.barber_id ?? ''}|${current?.starts_at ?? ''}`}
                                                    onChange={(e) => {
                                                        const [bId, starts] =
                                                            e.target.value.split(
                                                                '|',
                                                            );
                                                        setDecisions(
                                                            (prev) => ({
                                                                ...prev,
                                                                [item
                                                                    .appointment
                                                                    .id]: {
                                                                    action: 'move_same_day',
                                                                    barber_id:
                                                                        Number(
                                                                            bId,
                                                                        ),
                                                                    starts_at:
                                                                        starts,
                                                                },
                                                            }),
                                                        );
                                                    }}
                                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                                >
                                                    {item.same_day_options.map(
                                                        (opt, idx) => (
                                                            <option
                                                                key={idx}
                                                                value={`${opt.barber_id}|${opt.starts_at}`}
                                                            >
                                                                {opt.time} —{' '}
                                                                {
                                                                    opt.barber_name
                                                                }
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            </div>
                                        )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </>
    );
}
