import { Head, Link, router, useForm } from '@inertiajs/react';
import { CalendarOff, User, Users, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

type BarberItem = {
    id: number;
    name: string;
    username: string | null;
    phone: string | null;
    email: string | null;
    avatar_path: string | null;
    specialty: string | null;
    status: string;
    status_label: string;
    availability_label: string;
    commission_rate: string;
    can_operate_cash_register: boolean;
    services: string[];
};

type AbsenceItem = {
    id: number;
    barber_id: number;
    barber_name: string;
    type: string;
    status: string;
    status_label: string;
    starts_at: string;
    ends_at: string;
    reason: string | null;
    affected_count: number;
};

type Props = {
    barbers: BarberItem[];
    absences: AbsenceItem[];
};

export default function AdminBarbers({ barbers, absences }: Props) {
    const [blockingBarber, setBlockingBarber] = useState<BarberItem | null>(
        null,
    );
    const todayStr = new Date().toISOString().slice(0, 10);

    const blockForm = useForm({
        start_date: todayStr,
        end_date: todayStr,
        indefinite: false,
        reason: '',
    });

    const submitBlock = (e: FormEvent) => {
        e.preventDefault();
        if (!blockingBarber) return;
        blockForm.post(`/admin/barberos/${blockingBarber.id}/bloquear`, {
            onSuccess: () => setBlockingBarber(null),
        });
    };

    return (
        <>
            <Head title="Barberos y ausencias — Administrador" />

            <div className="space-y-6">
                <div>
                    <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                        Barberos y ausencias
                    </h1>
                    <p className="text-xs text-[#9ba3af]">
                        Administra el estado del equipo, bloquea fechas y
                        reasigna citas afectadas.
                    </p>
                </div>

                {/* Pending / Recent Absences */}
                {absences.length > 0 && (
                    <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                            <CalendarOff className="h-4 w-4 text-[#f59e0b]" />
                            Avisos de ausencia y bloqueos
                        </h2>

                        <div className="divide-y divide-[#262a34]">
                            {absences.map((item) => (
                                <div
                                    key={item.id}
                                    className="flex flex-col gap-2 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div>
                                        <p className="font-semibold text-[#f9fafb]">
                                            {item.barber_name} · {item.type}
                                        </p>
                                        <p className="font-mono text-[11px] text-[#9ba3af]">
                                            {item.starts_at} – {item.ends_at} ·{' '}
                                            {item.status_label}
                                        </p>
                                        {item.reason && (
                                            <p className="text-[#9ba3af]">
                                                {item.reason}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {item.status === 'pending' && (
                                            <Link
                                                href={`/admin/ausencias/${item.id}`}
                                                className="rounded-[2px] bg-[#f59e0b] px-3 py-1.5 font-bold text-[#0e1013]"
                                            >
                                                Revisar y reasignar (
                                                {item.affected_count})
                                            </Link>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Team List */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {barbers.length === 0 ? (
                        <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center text-xs text-[#9ba3af] sm:col-span-2 lg:col-span-3">
                            <Users className="mx-auto mb-2 h-7 w-7 text-[#717b8f]" />
                            No hay barberos registrados todavía.
                        </div>
                    ) : (
                        barbers.map((barber) => (
                            <div
                                key={barber.id}
                                className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                            >
                                <div className="flex items-center gap-3">
                                    {barber.avatar_path ? (
                                        <img
                                            src={barber.avatar_path}
                                            alt={barber.name}
                                            className="h-12 w-12 rounded-[4px] border border-[#3d4452] object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-12 w-12 items-center justify-center rounded-[4px] bg-[#1a1e26] text-[#f59e0b]">
                                            <User className="h-5 w-5" />
                                        </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-display text-base font-bold text-[#f9fafb]">
                                            {barber.name}
                                        </p>
                                        <p className="truncate text-xs text-[#f59e0b]">
                                            {barber.specialty || 'Barbero'}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between text-xs text-[#9ba3af]">
                                    <span>
                                        Estado actual:{' '}
                                        {barber.availability_label}
                                    </span>
                                    <span className="font-mono">
                                        {barber.commission_rate}% com.
                                    </span>
                                </div>

                                <div className="space-y-1.5 border-t border-[#262a34] pt-3">
                                    <select
                                        value={barber.status}
                                        onChange={(e) =>
                                            router.patch(
                                                `/admin/barberos/${barber.id}/estado`,
                                                {
                                                    status: e.target.value,
                                                },
                                            )
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-1.5 text-xs text-[#e2e4e9]"
                                    >
                                        <option value="active">
                                            Activo (visible y reservable)
                                        </option>
                                        <option value="on_leave">
                                            De descanso temporal
                                        </option>
                                        <option value="inactive">
                                            Dado de baja (oculto)
                                        </option>
                                    </select>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setBlockingBarber(barber)
                                        }
                                        className="w-full rounded-[2px] border border-[#3d4452] bg-[#1a1e26] py-1.5 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                                    >
                                        Inhabilitar fechas / Ausencia
                                    </button>

                                    <label className="flex cursor-pointer items-center justify-between rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-2 text-xs text-[#e2e4e9]">
                                        <span>Puede operar caja</span>
                                        <input
                                            type="checkbox"
                                            checked={
                                                barber.can_operate_cash_register
                                            }
                                            onChange={(e) =>
                                                router.patch(
                                                    `/admin/barberos/${barber.id}/caja-permiso`,
                                                    {
                                                        can_operate_cash_register:
                                                            e.target.checked,
                                                    },
                                                    { preserveScroll: true },
                                                )
                                            }
                                            className="h-4 w-4 accent-[#f59e0b]"
                                        />
                                    </label>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {blockingBarber && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                        <form
                            onSubmit={submitBlock}
                            className="w-full max-w-md space-y-3.5 rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5"
                        >
                            <div className="flex items-center justify-between">
                                <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                    Inhabilitar fechas — {blockingBarber.name}
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setBlockingBarber(null)}
                                >
                                    <X className="h-5 w-5 text-[#9ba3af]" />
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-xs text-[#e2e4e9]">
                                        Desde
                                    </label>
                                    <input
                                        type="date"
                                        value={blockForm.data.start_date}
                                        onChange={(e) =>
                                            blockForm.setData(
                                                'start_date',
                                                e.target.value,
                                            )
                                        }
                                        required
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-2 text-xs text-[#f9fafb]"
                                    />
                                </div>
                                {!blockForm.data.indefinite && (
                                    <div className="space-y-1">
                                        <label className="text-xs text-[#e2e4e9]">
                                            Hasta
                                        </label>
                                        <input
                                            type="date"
                                            value={blockForm.data.end_date}
                                            onChange={(e) =>
                                                blockForm.setData(
                                                    'end_date',
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-2 text-xs text-[#f9fafb]"
                                        />
                                    </div>
                                )}
                            </div>

                            <label className="flex items-center gap-2 text-xs text-[#e2e4e9]">
                                <input
                                    type="checkbox"
                                    checked={blockForm.data.indefinite}
                                    onChange={(e) =>
                                        blockForm.setData(
                                            'indefinite',
                                            e.target.checked,
                                        )
                                    }
                                />
                                Tiempo indefinido
                            </label>

                            <input
                                type="text"
                                placeholder="Motivo"
                                value={blockForm.data.reason}
                                onChange={(e) =>
                                    blockForm.setData('reason', e.target.value)
                                }
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                            />

                            <button
                                type="submit"
                                disabled={blockForm.processing}
                                className="w-full rounded-[2px] bg-[#f59e0b] py-2.5 text-xs font-bold text-[#0e1013]"
                            >
                                Continuar a reasignación de citas
                            </button>
                        </form>
                    </div>
                )}
            </div>
        </>
    );
}
