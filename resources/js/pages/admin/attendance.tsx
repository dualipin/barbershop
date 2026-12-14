import { Head, router, useForm } from '@inertiajs/react';
import { Calendar, Edit3, UserCheck, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

type DayCol = {
    date: string;
    day: number;
    weekday: string;
};

type AttendanceCell = {
    id: number;
    status: string;
    status_label: string;
    check_in: string | null;
    check_out: string | null;
    notes: string | null;
    adjusted_by: string | null;
};

type Props = {
    month: string;
    monthLabel: string;
    barberFilter: number | null;
    days: DayCol[];
    summary: {
        present: number;
        late: number;
        absent: number;
        excused_absence: number;
    };
    barbers: Array<{ id: number; name: string }>;
    recordsByBarberDate: Record<number, Record<string, AttendanceCell>>;
    statusOptions: Array<{ value: string; label: string }>;
};

const STATUS_BADGE: Record<string, string> = {
    present: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    late: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    absent: 'bg-red-500/20 text-red-300 border-red-500/40',
    excused_absence: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
};

const STATUS_SHORT: Record<string, string> = {
    present: 'P',
    late: 'R',
    absent: 'F',
    excused_absence: 'J',
};

export default function AdminAttendance({
    month,
    monthLabel,
    barberFilter,
    days,
    summary,
    barbers,
    recordsByBarberDate,
    statusOptions,
}: Props) {
    const [editing, setEditing] = useState<{
        barberId: number;
        barberName: string;
        date: string;
        current?: AttendanceCell;
    } | null>(null);

    const form = useForm({
        barber_id: 0,
        work_date: '',
        status: 'present',
        check_in_time: '',
        check_out_time: '',
        notes: '',
    });

    const openEdit = (
        barberId: number,
        barberName: string,
        date: string,
        current?: AttendanceCell,
    ) => {
        form.setData({
            barber_id: barberId,
            work_date: date,
            status: current?.status ?? 'present',
            check_in_time: current?.check_in ?? '',
            check_out_time: current?.check_out ?? '',
            notes: current?.notes ?? '',
        });
        setEditing({ barberId, barberName, date, current });
    };

    const submitAdjust = (e: FormEvent) => {
        e.preventDefault();
        form.post('/admin/asistencia/corregir', {
            onSuccess: () => setEditing(null),
        });
    };

    return (
        <>
            <Head title="Asistencia — Administrador" />

            <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Asistencia del equipo
                        </h1>
                        <p className="text-sm text-[#9ba3af]">
                            Calendario de entradas, retardos, faltas y
                            correcciones con registro en Bitácora.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="month"
                            value={month}
                            onChange={(e) =>
                                router.get('/admin/asistencia', {
                                    month: e.target.value,
                                    barber_id: barberFilter ?? undefined,
                                })
                            }
                            className="rounded-[2px] border border-[#262a34] bg-[#14171d] px-3 py-1.5 font-mono text-xs text-[#f9fafb]"
                        />
                        <select
                            value={barberFilter ?? ''}
                            onChange={(e) =>
                                router.get('/admin/asistencia', {
                                    month,
                                    barber_id: e.target.value || undefined,
                                })
                            }
                            className="rounded-[2px] border border-[#262a34] bg-[#14171d] px-3 py-1.5 text-xs text-[#e2e4e9]"
                        >
                            <option value="">Todos los barberos</option>
                            {barbers.map((b) => (
                                <option key={b.id} value={b.id}>
                                    {b.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                        {
                            label: 'Presentes (P)',
                            val: summary.present,
                            color: 'text-emerald-400',
                        },
                        {
                            label: 'Retardos (R)',
                            val: summary.late,
                            color: 'text-[#f59e0b]',
                        },
                        {
                            label: 'Faltas (F)',
                            val: summary.absent,
                            color: 'text-red-400',
                        },
                        {
                            label: 'Justificadas (J)',
                            val: summary.excused_absence,
                            color: 'text-blue-400',
                        },
                    ].map((s) => (
                        <div
                            key={s.label}
                            className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                        >
                            <p className="text-xs text-[#9ba3af]">{s.label}</p>
                            <p
                                className={`mt-1 font-mono text-2xl font-bold tabular-nums ${s.color}`}
                            >
                                {s.val}
                            </p>
                        </div>
                    ))}
                </div>

                {/* Calendar Grid */}
                <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                    <div className="flex items-center justify-between">
                        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb] capitalize">
                            <Calendar className="h-4 w-4 text-[#f59e0b]" />
                            {monthLabel}
                        </h2>
                        <span className="text-[11px] text-[#9ba3af]">
                            Toca cualquier celda para corregir asistencia
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-[#262a34] text-[10px] text-[#9ba3af]">
                                    <th className="sticky left-0 bg-[#14171d] py-2 pr-3 text-left font-semibold">
                                        Barbero
                                    </th>
                                    {days.map((d) => (
                                        <th
                                            key={d.date}
                                            className="min-w-[34px] px-1 py-1 text-center font-mono"
                                        >
                                            <div>{d.day}</div>
                                            <div className="text-[9px] text-[#717b8f]">
                                                {d.weekday}
                                            </div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#262a34]">
                                {barbers
                                    .filter(
                                        (b) =>
                                            !barberFilter ||
                                            b.id === barberFilter,
                                    )
                                    .map((b) => (
                                        <tr key={b.id}>
                                            <td className="sticky left-0 bg-[#14171d] py-2.5 pr-3 font-semibold whitespace-nowrap text-[#f9fafb]">
                                                {b.name}
                                            </td>
                                            {days.map((d) => {
                                                const rec =
                                                    recordsByBarberDate[b.id]?.[
                                                        d.date
                                                    ];
                                                return (
                                                    <td
                                                        key={d.date}
                                                        className="p-0.5 text-center"
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                openEdit(
                                                                    b.id,
                                                                    b.name,
                                                                    d.date,
                                                                    rec,
                                                                )
                                                            }
                                                            title={
                                                                rec
                                                                    ? `${rec.status_label}${rec.check_in ? ` (${rec.check_in})` : ''}`
                                                                    : 'Sin registro — clic para capturar'
                                                            }
                                                            className={`h-7 w-7 rounded-[2px] border font-mono text-[10px] font-bold transition-colors hover:border-[#f59e0b] ${
                                                                rec
                                                                    ? STATUS_BADGE[
                                                                          rec
                                                                              .status
                                                                      ]
                                                                    : 'border-[#262a34] bg-[#0e1013] text-[#717b8f]'
                                                            }`}
                                                        >
                                                            {rec
                                                                ? STATUS_SHORT[
                                                                      rec.status
                                                                  ]
                                                                : '·'}
                                                        </button>
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {editing && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <form
                        onSubmit={submitAdjust}
                        className="w-full max-w-md space-y-3.5 rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5"
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="flex items-center gap-1.5 font-mono text-[10px] text-[#f59e0b] uppercase">
                                    <UserCheck className="h-3.5 w-3.5" />
                                    Corregir asistencia
                                </p>
                                <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                    {editing.barberName} · {editing.date}
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditing(null)}
                            >
                                <X className="h-5 w-5 text-[#9ba3af]" />
                            </button>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs text-[#e2e4e9]">
                                Estado
                            </label>
                            <select
                                value={form.data.status}
                                onChange={(e) =>
                                    form.setData('status', e.target.value)
                                }
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                            >
                                {statusOptions.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <label className="text-xs text-[#e2e4e9]">
                                    Entrada (opcional)
                                </label>
                                <input
                                    type="time"
                                    value={form.data.check_in_time}
                                    onChange={(e) =>
                                        form.setData(
                                            'check_in_time',
                                            e.target.value,
                                        )
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 font-mono text-xs text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs text-[#e2e4e9]">
                                    Salida (opcional)
                                </label>
                                <input
                                    type="time"
                                    value={form.data.check_out_time}
                                    onChange={(e) =>
                                        form.setData(
                                            'check_out_time',
                                            e.target.value,
                                        )
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 font-mono text-xs text-[#f9fafb]"
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs text-[#e2e4e9]">
                                Motivo de la corrección (obligatorio)
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="Ej. Olvidó registrar entrada a tiempo"
                                value={form.data.notes}
                                onChange={(e) =>
                                    form.setData('notes', e.target.value)
                                }
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={form.processing}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-[2px] bg-[#f59e0b] py-2.5 text-xs font-bold text-[#0e1013]"
                        >
                            <Edit3 className="h-4 w-4" />
                            Guardar corrección
                        </button>
                    </form>
                </div>
            )}
        </>
    );
}
