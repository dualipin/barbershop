import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    Clock,
    MapPin,
    MessageCircle,
    Phone,
    Repeat,
    Scissors,
    Sparkles,
    XCircle,
} from 'lucide-react';

type AppointmentSummary = {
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
};

type SuspensionSummary = {
    is_suspended: boolean;
    reason: string;
    suspended_at: string | null;
    no_show_dates: Array<{
        id: number;
        date: string;
        formatted: string;
        service: string;
    }>;
    whatsapp_url: string;
    business_phone: string;
};

type Props = {
    client: {
        name: string;
        phone: string | null;
        is_suspended: boolean;
        suspension_reason: string | null;
    } | null;
    suspension: SuspensionSummary | null;
    nextAppointment: AppointmentSummary | null;
    lastBooking: {
        service_id: number;
        service_name: string;
        barber_id: number;
        barber_name: string;
    } | null;
    loyaltySummary: {
        visits_count: number;
        first_visit_diff: string | null;
        habitual_barber_name: string | null;
        message?: string | null;
    } | null;
    returnReminder?: {
        service_id: number;
        service_name: string;
        barber_id: number;
        barber_name: string;
        days_elapsed: number;
    } | null;
    promotions?: Array<{
        id: number;
        name: string;
        description: string | null;
        type_label: string;
        value: number;
        coupon_code: string | null;
        ends_at_label: string;
    }>;
    location: {
        name: string;
        address: string;
        phone: string;
        hours_summary: string;
        map_lat: string;
        map_lng: string;
    };
};

export default function ClientHome({
    client,
    suspension,
    nextAppointment,
    lastBooking,
    loyaltySummary,
    returnReminder = null,
    promotions = [],
    location,
}: Props) {
    const whatsappDigits = location.phone.replace(/\D+/g, '');
    const whatsappUrl = `https://wa.me/52${whatsappDigits}`;

    const handleQuickCancel = (id: number) => {
        if (!window.confirm('¿Seguro que deseas cancelar tu próxima cita?'))
            return;
        router.post(`/cliente/citas/${id}/cancelar`, {});
    };

    return (
        <>
            <Head title="Inicio — Cliente" />

            <div className="space-y-6">
                <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                    <p className="font-mono text-xs tracking-wider text-[#f59e0b] uppercase">
                        Bienvenido{client?.name ? `, ${client.name}` : ''}
                    </p>
                    <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                        {location.name}
                    </h1>
                    {loyaltySummary ? (
                        <p className="flex items-center gap-1.5 text-xs text-[#9ba3af]">
                            <Sparkles className="h-3.5 w-3.5 text-[#f59e0b]" />
                            {loyaltySummary.habitual_barber_name
                                ? `Llevas ${loyaltySummary.visits_count} visita(s) con nosotros · Barbero habitual: ${loyaltySummary.habitual_barber_name}`
                                : `Llevas ${loyaltySummary.visits_count} visita(s) en ${location.name}`}
                        </p>
                    ) : (
                        <p className="text-sm text-[#9ba3af]">
                            Reserva tu cita en línea en segundos o visítanos
                            directamente.
                        </p>
                    )}
                </div>

                {suspension?.is_suspended ? (
                    <div className="space-y-3 rounded-[4px] border border-red-500/40 bg-red-500/10 p-5">
                        <div className="flex items-start gap-3">
                            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                            <div className="space-y-1.5">
                                <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                    Reservas en línea pausadas temporalmente
                                </h2>
                                <p className="text-xs text-[#e2e4e9]">
                                    {suspension.reason}
                                </p>
                            </div>
                        </div>

                        {suspension.no_show_dates.length > 0 && (
                            <div className="space-y-1.5 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-3">
                                <p className="font-mono text-[10px] tracking-wider text-[#9ba3af] uppercase">
                                    Fechas de inasistencia:
                                </p>
                                <ul className="space-y-1 text-xs text-[#e2e4e9]">
                                    {suspension.no_show_dates.map((item) => (
                                        <li
                                            key={item.id}
                                            className="flex items-center justify-between"
                                        >
                                            <span>{item.service}</span>
                                            <span className="font-mono text-[#f59e0b]">
                                                {item.formatted}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <p className="text-xs text-[#9ba3af]">
                            Recuerda que siempre puedes atenderte sin cita por
                            orden de llegada directamente en el local.
                        </p>

                        <a
                            href={suspension.whatsapp_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                        >
                            <MessageCircle className="h-4 w-4" />
                            Solicitar reactivación por WhatsApp
                        </a>
                    </div>
                ) : nextAppointment ? (
                    <div className="space-y-4 rounded-[4px] border border-[#f59e0b]/40 bg-[#14171d] p-5">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <span className="inline-block rounded-[2px] bg-[#f59e0b]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#f59e0b] uppercase">
                                    Tu próxima cita ·{' '}
                                    {nextAppointment.status_label}
                                </span>
                                <h2 className="mt-1.5 font-display text-xl font-bold text-[#f9fafb]">
                                    {nextAppointment.service_name}
                                </h2>
                                <p className="text-xs text-[#9ba3af]">
                                    Con {nextAppointment.barber_name}
                                    {nextAppointment.guest_name
                                        ? ` · Para: ${nextAppointment.guest_name}`
                                        : ''}
                                </p>
                            </div>
                            <div className="text-right">
                                <p className="font-mono text-lg font-bold text-[#f59e0b]">
                                    $
                                    {Number(
                                        nextAppointment.quoted_price,
                                    ).toFixed(2)}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3.5 py-2.5 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#f9fafb]">
                                <Calendar className="h-3.5 w-3.5 text-[#f59e0b]" />
                                {nextAppointment.date_label}
                            </span>
                            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#f9fafb]">
                                <Clock className="h-3.5 w-3.5 text-[#f59e0b]" />
                                {nextAppointment.time_label}
                            </span>
                        </div>

                        {nextAppointment.can_modify ? (
                            <div className="space-y-2">
                                <p className="text-[11px] text-[#9ba3af]">
                                    Puedes reprogramar o cancelar hasta el{' '}
                                    <span className="font-semibold text-[#e2e4e9]">
                                        {nextAppointment.modify_deadline_label}
                                    </span>
                                    .
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    <Link
                                        href="/cliente/citas"
                                        className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3.5 py-2 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                                    >
                                        Reprogramar
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleQuickCancel(
                                                nextAppointment.id,
                                            )
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-[2px] border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20"
                                    >
                                        <XCircle className="h-3.5 w-3.5" />
                                        Cancelar cita
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-3">
                                <p className="text-xs text-[#9ba3af]">
                                    El plazo en línea para cambiar o cancelar ya
                                    venció.
                                </p>
                                <a
                                    href={whatsappUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-3 py-1.5 text-xs font-bold text-[#0e1013]"
                                >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    Avisar por WhatsApp
                                </a>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-[4px] bg-[#f59e0b]/15 text-[#f59e0b]">
                                <Calendar className="h-5 w-5" />
                            </div>
                            <div>
                                <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                    No tienes citas próximas
                                </h2>
                                <p className="text-xs text-[#9ba3af]">
                                    Agenda en pocos toques o repite tu último
                                    corte.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-3">
                            {lastBooking && (
                                <Link
                                    href={`/reservar?repetir=1&servicio=${lastBooking.service_id}&barbero=${lastBooking.barber_id}`}
                                    className="inline-flex items-center gap-2 rounded-[2px] bg-[#f59e0b] px-5 py-2.5 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                                >
                                    <Repeat className="h-4 w-4" />
                                    Reservar lo mismo (
                                    {lastBooking.service_name} ·{' '}
                                    {lastBooking.barber_name})
                                </Link>
                            )}
                            <Link
                                href="/reservar"
                                className={`inline-flex items-center gap-2 rounded-[2px] px-5 py-2.5 text-xs font-bold ${
                                    lastBooking
                                        ? 'border border-[#3d4452] bg-[#1a1e26] text-[#f9fafb] hover:border-[#f59e0b]'
                                        : 'bg-[#f59e0b] text-[#0e1013] hover:bg-[#d97706]'
                                }`}
                            >
                                <Scissors className="h-4 w-4" />
                                Nueva reserva
                            </Link>
                        </div>
                    </div>
                )}

                {returnReminder && (
                    <div className="flex flex-col gap-3 rounded-[4px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 p-5 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <p className="font-display text-sm font-bold text-[#f9fafb]">
                                ¿Ya toca tu próximo{' '}
                                {returnReminder.service_name}?
                            </p>
                            <p className="text-xs text-[#e2e4e9]">
                                Han pasado {returnReminder.days_elapsed} días
                                desde tu última visita con{' '}
                                {returnReminder.barber_name}.
                            </p>
                        </div>
                        <Link
                            href={`/reservar?servicio=${returnReminder.service_id}&barbero=${returnReminder.barber_id}`}
                            className="w-fit shrink-0 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                        >
                            Reservar ahora
                        </Link>
                    </div>
                )}

                {promotions.length > 0 && (
                    <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        <h2 className="font-display text-base font-bold text-[#f9fafb]">
                            Promociones vigentes
                        </h2>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {promotions.map((promo) => (
                                <div
                                    key={promo.id}
                                    className="rounded-[2px] border border-[#262a34] bg-[#0e1013] p-3.5"
                                >
                                    <p className="font-mono text-[10px] font-bold text-[#f59e0b] uppercase">
                                        {promo.type_label}
                                    </p>
                                    <p className="mt-0.5 font-display text-sm font-bold text-[#f9fafb]">
                                        {promo.name}
                                    </p>
                                    {promo.description && (
                                        <p className="mt-0.5 text-xs text-[#9ba3af]">
                                            {promo.description}
                                        </p>
                                    )}
                                    <div className="mt-2 flex items-center justify-between text-[11px]">
                                        {promo.coupon_code && (
                                            <span className="font-mono text-[#f59e0b]">
                                                Cupón: {promo.coupon_code}
                                            </span>
                                        )}
                                        <span className="font-mono text-[#717b8f]">
                                            Hasta {promo.ends_at_label}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                    <h2 className="font-display text-base font-bold text-[#f9fafb]">
                        Ubicación y contacto
                    </h2>
                    <div className="grid gap-3 text-xs text-[#e2e4e9] sm:grid-cols-2">
                        <div className="flex items-start gap-2.5">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#f59e0b]" />
                            <div>
                                <p className="font-semibold text-[#f9fafb]">
                                    {location.address}
                                </p>
                                <p className="text-[#9ba3af]">
                                    Horario: {location.hours_summary}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center justify-between gap-3 sm:justify-end">
                            <span className="inline-flex items-center gap-1.5 font-mono text-[#9ba3af]">
                                <Phone className="h-3.5 w-3.5 text-[#f59e0b]" />
                                {location.phone}
                            </span>
                            <a
                                href={whatsappUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                            >
                                <MessageCircle className="h-3.5 w-3.5 text-emerald-400" />
                                WhatsApp
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
