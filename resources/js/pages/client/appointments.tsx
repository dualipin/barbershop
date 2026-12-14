import { Head, Link, router } from '@inertiajs/react';
import {
    Calendar,
    Clock,
    Download,
    MessageCircle,
    Repeat,
    Star,
    X,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

type AppointmentItem = {
    id: number;
    service_id: number;
    service_name: string;
    duration_minutes: number;
    barber_id: number;
    barber_name: string;
    guest_name: string | null;
    starts_at: string;
    date_label: string;
    time_label: string;
    status: string;
    status_label: string;
    quoted_price: string;
    can_modify: boolean;
    modify_deadline_label: string;
    google_calendar_url: string;
    ics_url: string;
    can_review?: boolean;
    has_review?: boolean;
    review_rating?: number | null;
    sale_item_id?: number | null;
};

type SlotItem = {
    time: string;
    starts_at: string;
    ends_at: string;
    barber_ids: number[];
};

type Props = {
    upcomingAppointments: AppointmentItem[];
    pastAppointments: AppointmentItem[];
    whatsappUrl: string;
};

function getXsrfToken(): string {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

export default function ClientAppointments({
    upcomingAppointments,
    pastAppointments,
    whatsappUrl,
}: Props) {
    const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
    const [rescheduling, setRescheduling] = useState<AppointmentItem | null>(
        null,
    );
    const [rescheduleDate, setRescheduleDate] = useState('');
    const [slots, setSlots] = useState<SlotItem[]>([]);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [saving, setSaving] = useState(false);

    const openReschedule = (appt: AppointmentItem) => {
        const defaultDate = appt.starts_at.slice(0, 10);
        setRescheduling(appt);
        setRescheduleDate(defaultDate);
        void fetchSlots(appt.service_id, appt.barber_id, defaultDate);
    };

    const fetchSlots = async (
        serviceId: number,
        barberId: number,
        date: string,
    ) => {
        setLoadingSlots(true);
        try {
            const params = new URLSearchParams({
                service_id: String(serviceId),
                barber_id: String(barberId),
                date,
            });
            const res = await fetch(
                `/reservar/disponibilidad?${params.toString()}`,
                {
                    headers: { Accept: 'application/json' },
                },
            );
            if (res.ok) {
                const data = await res.json();
                setSlots(data.slots ?? []);
            }
        } finally {
            setLoadingSlots(false);
        }
    };

    const confirmReschedule = async (slot: SlotItem) => {
        if (!rescheduling) return;
        setSaving(true);
        try {
            const res = await fetch(
                `/cliente/citas/${rescheduling.id}/reprogramar`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-XSRF-TOKEN': getXsrfToken(),
                    },
                    credentials: 'same-origin',
                    body: JSON.stringify({
                        starts_at: slot.starts_at,
                        barber_id: rescheduling.barber_id,
                    }),
                },
            );

            const data = await res.json();
            if (res.ok && data.rescheduled) {
                toast.success('Cita reprogramada.');
                setRescheduling(null);
                router.reload();
                return;
            }

            if (res.status === 409 && data.refreshed_availability) {
                setSlots(data.refreshed_availability.slots ?? []);
            }
            toast.error(data.message || 'No se pudo reprogramar la cita.');
        } finally {
            setSaving(false);
        }
    };

    const handleCancel = (id: number) => {
        if (!window.confirm('¿Confirmas que deseas cancelar esta cita?'))
            return;
        router.post(`/cliente/citas/${id}/cancelar`, {});
    };

    return (
        <>
            <Head title="Mis citas" />

            <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Mis citas
                        </h1>
                        <p className="text-xs text-[#9ba3af]">
                            Administra tus reservas próximas o vuelve a agendar
                            un corte anterior.
                        </p>
                    </div>
                    <Link
                        href="/reservar"
                        className="inline-flex items-center justify-center gap-2 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        <Calendar className="h-3.5 w-3.5" />
                        Nueva reserva
                    </Link>
                </div>

                <div className="inline-flex rounded-[2px] border border-[#262a34] bg-[#14171d] p-1">
                    <button
                        type="button"
                        onClick={() => setTab('upcoming')}
                        className={`rounded-[2px] px-4 py-1.5 text-xs font-semibold ${
                            tab === 'upcoming'
                                ? 'bg-[#f59e0b] text-[#0e1013]'
                                : 'text-[#9ba3af]'
                        }`}
                    >
                        Próximas ({upcomingAppointments.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('past')}
                        className={`rounded-[2px] px-4 py-1.5 text-xs font-semibold ${
                            tab === 'past'
                                ? 'bg-[#f59e0b] text-[#0e1013]'
                                : 'text-[#9ba3af]'
                        }`}
                    >
                        Pasadas ({pastAppointments.length})
                    </button>
                </div>

                {tab === 'upcoming' ? (
                    upcomingAppointments.length === 0 ? (
                        <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center">
                            <Calendar className="mx-auto h-8 w-8 text-[#717b8f]" />
                            <p className="text-sm font-semibold text-[#f9fafb]">
                                No tienes citas próximas
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {upcomingAppointments.map((appt) => (
                                <div
                                    key={appt.id}
                                    className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <span className="rounded-[2px] bg-[#f59e0b]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#f59e0b]">
                                                {appt.status_label}
                                            </span>
                                            <h2 className="mt-1 font-display text-lg font-bold text-[#f9fafb]">
                                                {appt.service_name}
                                            </h2>
                                            <p className="text-xs text-[#9ba3af]">
                                                {appt.barber_name}
                                                {appt.guest_name
                                                    ? ` · Para: ${appt.guest_name}`
                                                    : ''}
                                            </p>
                                        </div>
                                        <span className="font-mono text-base font-bold text-[#f59e0b]">
                                            $
                                            {Number(appt.quoted_price).toFixed(
                                                2,
                                            )}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#e2e4e9]">
                                        <span className="inline-flex items-center gap-1.5">
                                            <Calendar className="h-3.5 w-3.5 text-[#f59e0b]" />
                                            {appt.date_label}
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 font-mono">
                                            <Clock className="h-3.5 w-3.5 text-[#f59e0b]" />
                                            {appt.time_label}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#262a34] pt-3">
                                        <div className="flex flex-wrap gap-2">
                                            <a
                                                href={appt.google_calendar_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-[11px] text-[#e2e4e9] hover:border-[#f59e0b]"
                                            >
                                                Google Calendar
                                            </a>
                                            <a
                                                href={appt.ics_url}
                                                className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-[11px] text-[#e2e4e9] hover:border-[#f59e0b]"
                                            >
                                                <Download className="h-3 w-3" />
                                                .ics
                                            </a>
                                        </div>

                                        {appt.can_modify ? (
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openReschedule(appt)
                                                    }
                                                    className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                                                >
                                                    Reprogramar
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleCancel(appt.id)
                                                    }
                                                    className="inline-flex items-center gap-1 rounded-[2px] border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300"
                                                >
                                                    <XCircle className="h-3.5 w-3.5" />
                                                    Cancelar
                                                </button>
                                            </div>
                                        ) : (
                                            <a
                                                href={whatsappUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-3 py-1.5 text-xs font-bold text-[#0e1013]"
                                            >
                                                <MessageCircle className="h-3.5 w-3.5" />
                                                Cambios por WhatsApp
                                            </a>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )
                ) : pastAppointments.length === 0 ? (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center text-xs text-[#9ba3af]">
                        Aún no tienes historial de citas pasadas.
                    </div>
                ) : (
                    <div className="space-y-3">
                        {pastAppointments.map((appt) => (
                            <div
                                key={appt.id}
                                className="flex flex-col gap-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-[11px] text-[#9ba3af]">
                                            {appt.date_label} ·{' '}
                                            {appt.time_label}
                                        </span>
                                        <span className="rounded-[2px] bg-[#1a1e26] px-2 py-0.5 font-mono text-[10px] text-[#e2e4e9]">
                                            {appt.status_label}
                                        </span>
                                    </div>
                                    <p className="mt-1 font-display text-base font-bold text-[#f9fafb]">
                                        {appt.service_name}
                                    </p>
                                    <p className="text-xs text-[#9ba3af]">
                                        {appt.barber_name} · $
                                        {Number(appt.quoted_price).toFixed(2)}
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    {appt.status === 'completed' &&
                                        (appt.has_review ? (
                                            <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-3 py-1.5 font-mono text-xs font-semibold text-[#f59e0b]">
                                                <Star className="h-3.5 w-3.5 fill-[#f59e0b]" />
                                                {appt.review_rating} ★
                                            </span>
                                        ) : appt.can_review ? (
                                            <Link
                                                href={`/cliente/calificar?appointment_id=${appt.id}${appt.sale_item_id ? `&sale_item_id=${appt.sale_item_id}` : ''}`}
                                                className="inline-flex items-center gap-1 rounded-[2px] border border-[#f59e0b] bg-[#f59e0b]/10 px-3 py-1.5 text-xs font-semibold text-[#f59e0b] hover:bg-[#f59e0b] hover:text-[#0e1013]"
                                            >
                                                <Star className="h-3.5 w-3.5" />
                                                Calificar
                                            </Link>
                                        ) : null)}
                                    <Link
                                        href={`/reservar?servicio=${appt.service_id}&barbero=${appt.barber_id}`}
                                        className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-3 py-1.5 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                                    >
                                        <Repeat className="h-3.5 w-3.5" />
                                        Reservar otra vez
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Reschedule Modal */}
                {rescheduling && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                        <div className="w-full max-w-md space-y-4 rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5">
                            <div className="flex items-center justify-between">
                                <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                    Reprogramar cita
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setRescheduling(null)}
                                    className="text-[#9ba3af] hover:text-[#f9fafb]"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>

                            <p className="text-xs text-[#9ba3af]">
                                {rescheduling.service_name} con{' '}
                                {rescheduling.barber_name}
                            </p>

                            <div className="space-y-1">
                                <label
                                    className="text-xs text-[#e2e4e9]"
                                    htmlFor="reschedule-date"
                                >
                                    Nueva fecha
                                </label>
                                <input
                                    id="reschedule-date"
                                    type="date"
                                    value={rescheduleDate}
                                    onChange={(e) => {
                                        setRescheduleDate(e.target.value);
                                        void fetchSlots(
                                            rescheduling.service_id,
                                            rescheduling.barber_id,
                                            e.target.value,
                                        );
                                    }}
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                />
                            </div>

                            <div className="space-y-2">
                                <p className="text-xs text-[#9ba3af]">
                                    Horarios libres:
                                </p>
                                {loadingSlots ? (
                                    <p className="text-xs text-[#9ba3af]">
                                        Buscando...
                                    </p>
                                ) : slots.length === 0 ? (
                                    <p className="text-xs text-[#717b8f]">
                                        Sin horarios disponibles ese día.
                                    </p>
                                ) : (
                                    <div className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto">
                                        {slots.map((slot) => (
                                            <button
                                                key={slot.time}
                                                type="button"
                                                disabled={saving}
                                                onClick={() =>
                                                    void confirmReschedule(slot)
                                                }
                                                className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] py-2 font-mono text-xs font-bold text-[#f9fafb] hover:border-[#f59e0b] hover:text-[#f59e0b]"
                                            >
                                                {slot.time}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
