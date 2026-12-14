import { Head, useForm } from '@inertiajs/react';
import { AlertTriangle, CalendarOff } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import InputError from '@/components/input-error';

type AbsenceItem = {
    id: number;
    type: string;
    status: string;
    status_label: string;
    starts_at: string;
    ends_at: string | null;
    reason: string | null;
};

type AffectedPreview = {
    count: number;
    appointments: Array<{
        id: number;
        attendee: string;
        service: string;
        date_time: string;
    }>;
};

type Props = {
    absences: AbsenceItem[];
};

export default function BarberAbsences({ absences }: Props) {
    const todayStr = new Date().toISOString().slice(0, 10);
    const form = useForm({
        start_date: todayStr,
        end_date: todayStr,
        reason: '',
    });

    const [preview, setPreview] = useState<AffectedPreview | null>(null);

    useEffect(() => {
        if (!form.data.start_date) return;

        let cancelled = false;
        const loadAffected = async () => {
            const params = new URLSearchParams({
                start_date: form.data.start_date,
                end_date: form.data.end_date || form.data.start_date,
            });
            const res = await fetch(
                `/barbero/ausencias/citas-afectadas?${params.toString()}`,
                {
                    headers: { Accept: 'application/json' },
                },
            );
            if (res.ok && !cancelled) {
                setPreview(await res.json());
            }
        };

        void loadAffected();
        return () => {
            cancelled = true;
        };
    }, [form.data.start_date, form.data.end_date]);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/barbero/ausencias', {
            onSuccess: () => form.reset('reason'),
        });
    };

    return (
        <>
            <Head title="Avisar ausencia — Barbero" />

            <div className="space-y-5">
                <h1 className="font-display text-xl font-bold text-[#f9fafb]">
                    Avisar ausencia
                </h1>

                <form
                    onSubmit={handleSubmit}
                    className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                >
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label
                                className="text-xs text-[#e2e4e9]"
                                htmlFor="abs-start"
                            >
                                Desde
                            </label>
                            <input
                                id="abs-start"
                                type="date"
                                value={form.data.start_date}
                                onChange={(e) =>
                                    form.setData('start_date', e.target.value)
                                }
                                required
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                            />
                            <InputError message={form.errors.start_date} />
                        </div>
                        <div className="space-y-1">
                            <label
                                className="text-xs text-[#e2e4e9]"
                                htmlFor="abs-end"
                            >
                                Hasta
                            </label>
                            <input
                                id="abs-end"
                                type="date"
                                value={form.data.end_date}
                                onChange={(e) =>
                                    form.setData('end_date', e.target.value)
                                }
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                            />
                            <InputError message={form.errors.end_date} />
                        </div>
                    </div>

                    {preview && (
                        <div
                            className={`space-y-2 rounded-[2px] border p-3 text-xs ${
                                preview.count > 0
                                    ? 'border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#f59e0b]'
                                    : 'border-[#262a34] bg-[#0e1013] text-[#9ba3af]'
                            }`}
                        >
                            <div className="flex items-center gap-2 font-semibold">
                                <AlertTriangle className="h-4 w-4 shrink-0" />
                                <span>
                                    {preview.count > 0
                                        ? `Tienes ${preview.count} cita(s) comprometida(s) en esas fechas.`
                                        : 'No tienes citas comprometidas en ese rango.'}
                                </span>
                            </div>
                            {preview.appointments.length > 0 && (
                                <ul className="space-y-1 text-[11px] text-[#e2e4e9]">
                                    {preview.appointments.map((a) => (
                                        <li key={a.id}>
                                            • {a.date_time} — {a.attendee} (
                                            {a.service})
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}

                    <div className="space-y-1">
                        <label
                            className="text-xs text-[#e2e4e9]"
                            htmlFor="abs-reason"
                        >
                            Motivo (opcional)
                        </label>
                        <textarea
                            id="abs-reason"
                            rows={2}
                            value={form.data.reason}
                            onChange={(e) =>
                                form.setData('reason', e.target.value)
                            }
                            placeholder="Ej. Cita médica o asunto familiar..."
                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] p-2.5 text-xs text-[#f9fafb]"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={form.processing}
                        className="w-full rounded-[2px] bg-[#f59e0b] py-2.5 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        Enviar aviso al administrador
                    </button>
                </form>

                <div className="space-y-2.5">
                    <h2 className="font-display text-sm font-bold text-[#f9fafb]">
                        Historial de avisos
                    </h2>
                    {absences.length === 0 ? (
                        <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-6 text-center text-xs text-[#717b8f]">
                            <CalendarOff className="mx-auto mb-2 h-6 w-6" />
                            Sin avisos previos.
                        </div>
                    ) : (
                        absences.map((item) => (
                            <div
                                key={item.id}
                                className="space-y-1 rounded-[4px] border border-[#262a34] bg-[#14171d] p-3.5 text-xs"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="font-mono font-semibold text-[#f9fafb]">
                                        {item.starts_at}
                                        {item.ends_at &&
                                        item.ends_at !== item.starts_at
                                            ? ` – ${item.ends_at}`
                                            : ''}
                                    </span>
                                    <span className="rounded-[2px] bg-[#1a1e26] px-2 py-0.5 font-mono text-[10px] text-[#f59e0b]">
                                        {item.status_label}
                                    </span>
                                </div>
                                {item.reason && (
                                    <p className="text-[#9ba3af]">
                                        {item.reason}
                                    </p>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </>
    );
}
