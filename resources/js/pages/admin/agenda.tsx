import { Head, router, useForm } from '@inertiajs/react';
import {
    Calendar,
    CheckCircle2,
    Lock,
    Plus,
    Trash2,
    UserX,
    X,
    XCircle,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import QuickChargeCard, {
    type QuickChargeConfig,
    type QuickChargeTarget,
} from '@/components/quick-charge-card';

type AgendaAppointment = {
    id: number;
    client_id: number;
    client_name: string;
    guest_name: string | null;
    attendee_display: string;
    barber_id: number;
    barber_name: string;
    service_id: number;
    service_name: string;
    duration_minutes: number;
    starts_at: string;
    date: string;
    time: string;
    status: string;
    status_label: string;
    quoted_price: number;
    has_sale: boolean;
    notes: string | null;
    no_show_waived: boolean;
    reschedule_requested: boolean;
    reschedule_request_reason: string | null;
};

type AgendaBlock = {
    id: number;
    barber_name: string;
    type_label: string;
    starts_at: string;
    ends_at: string | null;
    reason: string | null;
};

type Props = {
    view: 'day' | 'week' | 'month' | 'list';
    selectedDate: string;
    filters: {
        barber_id: number | null;
        service_id: number | null;
        status: string;
        search: string;
    };
    appointments: AgendaAppointment[];
    blocks: AgendaBlock[];
    barbers: Array<{ id: number; name: string }>;
    services: Array<{
        id: number;
        name: string;
        duration_minutes: number;
        appointment_price: string;
    }>;
    clients: Array<{ id: number; name: string; phone: string | null }>;
    quickChargeConfig: QuickChargeConfig;
};

export default function AdminAgenda({
    view,
    selectedDate,
    filters,
    appointments,
    blocks,
    barbers,
    services,
    clients,
    quickChargeConfig,
}: Props) {
    const [showNewModal, setShowNewModal] = useState(false);
    const [showBlockModal, setShowBlockModal] = useState(false);
    const [editingAppt, setEditingAppt] = useState<AgendaAppointment | null>(
        null,
    );
    const [chargeTarget, setChargeTarget] = useState<QuickChargeTarget | null>(
        null,
    );

    const newForm = useForm({
        client_id: clients[0]?.id ? String(clients[0].id) : '',
        new_client_name: '',
        new_client_phone: '',
        service_id: services[0]?.id ? String(services[0].id) : '',
        barber_id: barbers[0]?.id ? String(barbers[0].id) : '',
        starts_at: `${selectedDate}T10:00`,
        guest_name: '',
        notes: '',
        status: 'confirmed',
    });

    const editForm = useForm({
        barber_id: '',
        starts_at: '',
        notes: '',
        status: 'confirmed',
    });

    const blockForm = useForm({
        barber_id: '',
        type: 'manual_block',
        starts_at: `${selectedDate}T09:00`,
        ends_at: `${selectedDate}T18:00`,
        reason: '',
    });

    const applyFilters = (
        next: Partial<{
            view: string;
            date: string;
            barber_id: string;
            service_id: string;
            status: string;
            search: string;
        }>,
    ) => {
        router.get(
            '/admin/agenda',
            {
                view: next.view ?? view,
                date: next.date ?? selectedDate,
                barber_id:
                    next.barber_id ??
                    (filters.barber_id ? String(filters.barber_id) : ''),
                service_id:
                    next.service_id ??
                    (filters.service_id ? String(filters.service_id) : ''),
                status: next.status ?? filters.status,
                search: next.search ?? filters.search,
            },
            { preserveState: true },
        );
    };

    const submitNew = (e: FormEvent) => {
        e.preventDefault();
        newForm.post('/admin/agenda/citas', {
            onSuccess: () => setShowNewModal(false),
        });
    };

    const openEdit = (appt: AgendaAppointment) => {
        setEditingAppt(appt);
        editForm.setData({
            barber_id: String(appt.barber_id),
            starts_at: `${appt.date}T${appt.time}`,
            notes: appt.notes ?? '',
            status: appt.status === 'pending' ? 'pending' : 'confirmed',
        });
    };

    const submitEdit = (e: FormEvent) => {
        e.preventDefault();
        if (!editingAppt) return;
        editForm.patch(`/admin/agenda/citas/${editingAppt.id}`, {
            onSuccess: () => setEditingAppt(null),
        });
    };

    const submitBlock = (e: FormEvent) => {
        e.preventDefault();
        blockForm.post('/admin/agenda/bloqueos', {
            onSuccess: () => setShowBlockModal(false),
        });
    };

    return (
        <>
            <Head title="Agenda — Administrador" />

            <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Agenda y citas
                        </h1>
                        <p className="text-xs text-[#9ba3af]">
                            Control operativo por día, semana, mes o lista, y
                            bloqueos de horario.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <a
                            href={`/admin/agenda/exportar/pdf?view=${view}&date=${selectedDate}&barber_id=${filters.barber_id ?? ''}&service_id=${filters.service_id ?? ''}&status=${filters.status}`}
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-2 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                        >
                            Exportar PDF
                        </a>
                        <a
                            href={`/admin/agenda/exportar/xlsx?view=${view}&date=${selectedDate}&barber_id=${filters.barber_id ?? ''}&service_id=${filters.service_id ?? ''}&status=${filters.status}`}
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-2 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                        >
                            Exportar Excel
                        </a>
                        <button
                            type="button"
                            onClick={() => setShowBlockModal(true)}
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3.5 py-2 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                        >
                            <Lock className="h-3.5 w-3.5 text-[#f59e0b]" />
                            Bloquear horario
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowNewModal(true)}
                            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Nueva cita
                        </button>
                    </div>
                </div>

                {/* View & Filter Bar */}
                <div className="grid gap-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 sm:grid-cols-2 lg:grid-cols-6">
                    <div className="inline-flex rounded-[2px] border border-[#262a34] bg-[#0e1013] p-0.5 lg:col-span-2">
                        {(['day', 'week', 'month', 'list'] as const).map(
                            (v) => (
                                <button
                                    key={v}
                                    type="button"
                                    onClick={() => applyFilters({ view: v })}
                                    className={`flex-1 rounded-[2px] py-1.5 text-xs font-semibold ${
                                        view === v
                                            ? 'bg-[#f59e0b] text-[#0e1013]'
                                            : 'text-[#9ba3af]'
                                    }`}
                                >
                                    {v === 'day'
                                        ? 'Día'
                                        : v === 'week'
                                          ? 'Semana'
                                          : v === 'month'
                                            ? 'Mes'
                                            : 'Lista'}
                                </button>
                            ),
                        )}
                    </div>

                    <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => applyFilters({ date: e.target.value })}
                        className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-1.5 font-mono text-xs text-[#f9fafb]"
                    />

                    <select
                        value={
                            filters.barber_id ? String(filters.barber_id) : ''
                        }
                        onChange={(e) =>
                            applyFilters({ barber_id: e.target.value })
                        }
                        className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-1.5 text-xs text-[#e2e4e9]"
                    >
                        <option value="">Todos los barberos</option>
                        {barbers.map((b) => (
                            <option key={b.id} value={b.id}>
                                {b.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={
                            filters.service_id ? String(filters.service_id) : ''
                        }
                        onChange={(e) =>
                            applyFilters({ service_id: e.target.value })
                        }
                        className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-1.5 text-xs text-[#e2e4e9]"
                    >
                        <option value="">Todos los servicios</option>
                        {services.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={filters.status}
                        onChange={(e) =>
                            applyFilters({ status: e.target.value })
                        }
                        className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-1.5 text-xs text-[#e2e4e9]"
                    >
                        <option value="all">Todos los estados</option>
                        <option value="pending">Pendiente</option>
                        <option value="confirmed">Confirmada</option>
                        <option value="in_progress">En curso</option>
                        <option value="completed">Completada</option>
                        <option value="cancelled">Cancelada</option>
                        <option value="no_show">No asistió</option>
                    </select>
                </div>

                {/* Active Blocks */}
                {blocks.length > 0 && (
                    <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <p className="font-mono text-[11px] tracking-wider text-[#f59e0b] uppercase">
                            Bloqueos activos en este periodo
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                            {blocks.map((b) => (
                                <div
                                    key={b.id}
                                    className="flex items-center justify-between rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs"
                                >
                                    <div>
                                        <p className="font-semibold text-[#f9fafb]">
                                            {b.barber_name} · {b.type_label}
                                        </p>
                                        <p className="font-mono text-[11px] text-[#9ba3af]">
                                            {b.starts_at}{' '}
                                            {b.ends_at ? `– ${b.ends_at}` : ''}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.delete(
                                                `/admin/agenda/bloqueos/${b.id}`,
                                            )
                                        }
                                        className="text-red-400 hover:text-red-300"
                                        title="Eliminar bloqueo"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Appointments Table / List */}
                {appointments.length === 0 ? (
                    <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-10 text-center">
                        <Calendar className="mx-auto h-8 w-8 text-[#717b8f]" />
                        <p className="text-sm font-semibold text-[#f9fafb]">
                            Sin citas en esta vista
                        </p>
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {appointments.map((appt) => (
                            <div
                                key={appt.id}
                                className="flex flex-col gap-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 lg:flex-row lg:items-center lg:justify-between"
                            >
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-[#f59e0b]">
                                            {appt.date} · {appt.time}
                                        </span>
                                        <span className="rounded-[2px] bg-[#1a1e26] px-2 py-0.5 font-mono text-[10px] text-[#e2e4e9]">
                                            {appt.status_label}
                                        </span>
                                        {appt.reschedule_requested && (
                                            <span className="rounded-[2px] bg-amber-500/20 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                                                Barbero pidió reprogramar
                                            </span>
                                        )}
                                    </div>
                                    <p className="font-display text-base font-bold text-[#f9fafb]">
                                        {appt.attendee_display} —{' '}
                                        {appt.service_name}
                                    </p>
                                    <p className="text-xs text-[#9ba3af]">
                                        Barbero: {appt.barber_name} · $
                                        {Number(appt.quoted_price).toFixed(2)}
                                    </p>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    {(appt.status === 'confirmed' ||
                                        appt.status === 'pending' ||
                                        appt.status === 'in_progress') && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => openEdit(appt)}
                                                className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1.5 text-xs font-semibold text-[#e2e4e9]"
                                            >
                                                Editar / Reprogramar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setChargeTarget({
                                                        mode: 'appointment',
                                                        appointment_id: appt.id,
                                                        service_name:
                                                            appt.service_name,
                                                        service_price: Number(
                                                            appt.quoted_price,
                                                        ),
                                                        pricing_tier_label:
                                                            'Precio con cita',
                                                        barber_id:
                                                            appt.barber_id,
                                                        barber_name:
                                                            appt.barber_name,
                                                        client_label:
                                                            appt.attendee_display,
                                                    })
                                                }
                                                className="inline-flex items-center gap-1 rounded-[2px] border border-emerald-500/40 bg-emerald-500/20 px-2.5 py-1.5 text-xs font-semibold text-emerald-300"
                                            >
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                Completar y cobrar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    router.post(
                                                        `/admin/agenda/citas/${appt.id}/no-asistio`,
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 rounded-[2px] border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-300"
                                            >
                                                <UserX className="h-3.5 w-3.5" />
                                                No asistió
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    router.post(
                                                        `/admin/agenda/citas/${appt.id}/cancelar`,
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#0e1013] px-2.5 py-1.5 text-xs text-[#9ba3af] hover:text-red-300"
                                            >
                                                <XCircle className="h-3.5 w-3.5" />
                                                Cancelar
                                            </button>
                                        </>
                                    )}

                                    {appt.status === 'no_show' &&
                                        !appt.no_show_waived && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    router.post(
                                                        `/admin/agenda/citas/${appt.id}/anular-falta`,
                                                    )
                                                }
                                                className="rounded-[2px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-3 py-1.5 text-xs font-semibold text-[#f59e0b]"
                                            >
                                                Anular falta
                                            </button>
                                        )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Modal: New Manual Appointment */}
                {showNewModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                        <form
                            onSubmit={submitNew}
                            className="max-h-[90vh] w-full max-w-lg space-y-3.5 overflow-y-auto rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5"
                        >
                            <div className="flex items-center justify-between">
                                <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                    Nueva cita manual
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setShowNewModal(false)}
                                >
                                    <X className="h-5 w-5 text-[#9ba3af]" />
                                </button>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1 sm:col-span-2">
                                    <label className="text-xs text-[#e2e4e9]">
                                        Cliente existente
                                    </label>
                                    <select
                                        value={newForm.data.client_id}
                                        onChange={(e) =>
                                            newForm.setData(
                                                'client_id',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                    >
                                        <option value="">
                                            -- O registrar cliente rápido abajo
                                            --
                                        </option>
                                        {clients.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}{' '}
                                                {c.phone ? `(${c.phone})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {!newForm.data.client_id && (
                                    <>
                                        <input
                                            type="text"
                                            placeholder="Nombre cliente nuevo"
                                            value={newForm.data.new_client_name}
                                            onChange={(e) =>
                                                newForm.setData(
                                                    'new_client_name',
                                                    e.target.value,
                                                )
                                            }
                                            className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Teléfono"
                                            value={
                                                newForm.data.new_client_phone
                                            }
                                            onChange={(e) =>
                                                newForm.setData(
                                                    'new_client_phone',
                                                    e.target.value,
                                                )
                                            }
                                            className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                        />
                                    </>
                                )}

                                <div className="space-y-1">
                                    <label className="text-xs text-[#e2e4e9]">
                                        Servicio
                                    </label>
                                    <select
                                        value={newForm.data.service_id}
                                        onChange={(e) =>
                                            newForm.setData(
                                                'service_id',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                    >
                                        {services.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.name} (${s.appointment_price}
                                                )
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs text-[#e2e4e9]">
                                        Barbero
                                    </label>
                                    <select
                                        value={newForm.data.barber_id}
                                        onChange={(e) =>
                                            newForm.setData(
                                                'barber_id',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                    >
                                        {barbers.map((b) => (
                                            <option key={b.id} value={b.id}>
                                                {b.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs text-[#e2e4e9]">
                                        Fecha y hora
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={newForm.data.starts_at}
                                        onChange={(e) =>
                                            newForm.setData(
                                                'starts_at',
                                                e.target.value,
                                            )
                                        }
                                        required
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                    />
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs text-[#e2e4e9]">
                                        Estado inicial
                                    </label>
                                    <select
                                        value={newForm.data.status}
                                        onChange={(e) =>
                                            newForm.setData(
                                                'status',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                    >
                                        <option value="confirmed">
                                            Confirmada
                                        </option>
                                        <option value="pending">
                                            Pendiente (requiere revisión)
                                        </option>
                                    </select>
                                </div>

                                <div className="space-y-1 sm:col-span-2">
                                    <label className="text-xs text-[#e2e4e9]">
                                        Para otra persona (opcional)
                                    </label>
                                    <input
                                        type="text"
                                        value={newForm.data.guest_name}
                                        onChange={(e) =>
                                            newForm.setData(
                                                'guest_name',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Ej. Mateo (hijo)"
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={newForm.processing}
                                className="w-full rounded-[2px] bg-[#f59e0b] py-2.5 text-xs font-bold text-[#0e1013]"
                            >
                                Guardar cita
                            </button>
                        </form>
                    </div>
                )}

                {/* Modal: Edit / Reschedule */}
                {editingAppt && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                        <form
                            onSubmit={submitEdit}
                            className="w-full max-w-md space-y-3.5 rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5"
                        >
                            <div className="flex items-center justify-between">
                                <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                    Editar cita #{editingAppt.id}
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setEditingAppt(null)}
                                >
                                    <X className="h-5 w-5 text-[#9ba3af]" />
                                </button>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs text-[#e2e4e9]">
                                    Barbero
                                </label>
                                <select
                                    value={editForm.data.barber_id}
                                    onChange={(e) =>
                                        editForm.setData(
                                            'barber_id',
                                            e.target.value,
                                        )
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                >
                                    {barbers.map((b) => (
                                        <option key={b.id} value={b.id}>
                                            {b.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs text-[#e2e4e9]">
                                    Fecha y hora
                                </label>
                                <input
                                    type="datetime-local"
                                    value={editForm.data.starts_at}
                                    onChange={(e) =>
                                        editForm.setData(
                                            'starts_at',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                />
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs text-[#e2e4e9]">
                                    Notas
                                </label>
                                <textarea
                                    rows={2}
                                    value={editForm.data.notes}
                                    onChange={(e) =>
                                        editForm.setData(
                                            'notes',
                                            e.target.value,
                                        )
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] p-2.5 text-xs text-[#f9fafb]"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={editForm.processing}
                                className="w-full rounded-[2px] bg-[#f59e0b] py-2.5 text-xs font-bold text-[#0e1013]"
                            >
                                Guardar cambios
                            </button>
                        </form>
                    </div>
                )}

                {/* Modal: Manual Block */}
                {showBlockModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                        <form
                            onSubmit={submitBlock}
                            className="w-full max-w-md space-y-3.5 rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5"
                        >
                            <div className="flex items-center justify-between">
                                <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                    Bloquear horario
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setShowBlockModal(false)}
                                >
                                    <X className="h-5 w-5 text-[#9ba3af]" />
                                </button>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs text-[#e2e4e9]">
                                    Aplica a
                                </label>
                                <select
                                    value={blockForm.data.barber_id}
                                    onChange={(e) =>
                                        blockForm.setData(
                                            'barber_id',
                                            e.target.value,
                                        )
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                >
                                    <option value="">Todo el negocio</option>
                                    {barbers.map((b) => (
                                        <option key={b.id} value={b.id}>
                                            {b.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs text-[#e2e4e9]">
                                    Tipo de bloqueo
                                </label>
                                <select
                                    value={blockForm.data.type}
                                    onChange={(e) =>
                                        blockForm.setData(
                                            'type',
                                            e.target.value,
                                        )
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                >
                                    <option value="manual_block">
                                        Bloqueo manual
                                    </option>
                                    <option value="vacation">Vacaciones</option>
                                    <option value="holiday">
                                        Día festivo (cerrado)
                                    </option>
                                    <option value="walk_in_only">
                                        Fecha puntual solo sin cita
                                    </option>
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-xs text-[#e2e4e9]">
                                        Inicio
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={blockForm.data.starts_at}
                                        onChange={(e) =>
                                            blockForm.setData(
                                                'starts_at',
                                                e.target.value,
                                            )
                                        }
                                        required
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-2 text-xs text-[#f9fafb]"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs text-[#e2e4e9]">
                                        Fin
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={blockForm.data.ends_at}
                                        onChange={(e) =>
                                            blockForm.setData(
                                                'ends_at',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-2 text-xs text-[#f9fafb]"
                                    />
                                </div>
                            </div>

                            <input
                                type="text"
                                placeholder="Motivo (opcional)"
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
                                Guardar bloqueo
                            </button>
                        </form>
                    </div>
                )}
            </div>

            <QuickChargeCard
                key={
                    chargeTarget
                        ? `admin-agenda-${chargeTarget.appointment_id}`
                        : 'closed'
                }
                open={chargeTarget !== null}
                onClose={() => setChargeTarget(null)}
                target={chargeTarget}
                config={quickChargeConfig}
                submitUrl="/admin/cobros"
                isAdmin
            />
        </>
    );
}
