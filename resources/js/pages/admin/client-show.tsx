import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    CheckCircle2,
    MessageCircle,
} from 'lucide-react';

type ClientAppointment = {
    id: number;
    service_name: string;
    barber_name: string;
    guest_name: string | null;
    date_time: string;
    status: string;
    status_label: string;
    quoted_price: string;
    no_show_waived: boolean;
    no_show_waived_reason: string | null;
};

type Props = {
    client: {
        id: number;
        name: string;
        phone: string | null;
        email: string | null;
        notes: string | null;
        is_provisional: boolean;
        is_suspended: boolean;
        suspension_reason: string | null;
        suspended_at: string | null;
        whatsapp_url: string | null;
    };
    appointments: ClientAppointment[];
};

export default function AdminClientShow({ client, appointments }: Props) {
    return (
        <>
            <Head title={`${client.name} — Cliente`} />

            <div className="space-y-6">
                <Link
                    href="/admin/clientes"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9ba3af] hover:text-[#f59e0b]"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Volver a Clientes
                </Link>

                <div className="flex flex-col gap-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            {client.name}
                        </h1>
                        <p className="font-mono text-xs text-[#9ba3af]">
                            {client.phone || 'Sin teléfono'} ·{' '}
                            {client.email || 'Sin correo'}
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {client.whatsapp_url && (
                            <a
                                href={client.whatsapp_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3.5 py-2 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                            >
                                <MessageCircle className="h-4 w-4 text-emerald-400" />
                                Enviar WhatsApp
                            </a>
                        )}
                        {client.is_suspended && (
                            <button
                                type="button"
                                onClick={() =>
                                    router.post(
                                        `/admin/clientes/${client.id}/reactivar`,
                                    )
                                }
                                className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013]"
                            >
                                <CheckCircle2 className="h-4 w-4" />
                                Reactivar reservas
                            </button>
                        )}
                    </div>
                </div>

                {client.is_suspended && (
                    <div className="flex items-start gap-3 rounded-[4px] border border-red-500/40 bg-red-500/10 p-4">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                        <div className="space-y-1 text-xs">
                            <p className="font-bold text-[#f9fafb]">
                                Reservas en línea suspendidas (
                                {client.suspended_at})
                            </p>
                            <p className="text-[#e2e4e9]">
                                {client.suspension_reason}
                            </p>
                        </div>
                    </div>
                )}

                <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                    <h2 className="font-display text-base font-bold text-[#f9fafb]">
                        Historial de citas ({appointments.length})
                    </h2>

                    {appointments.length === 0 ? (
                        <p className="text-xs text-[#717b8f]">
                            Sin citas registradas.
                        </p>
                    ) : (
                        <div className="divide-y divide-[#262a34]">
                            {appointments.map((appt) => (
                                <div
                                    key={appt.id}
                                    className="flex flex-col gap-2 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div>
                                        <p className="font-semibold text-[#f9fafb]">
                                            {appt.service_name} ·{' '}
                                            {appt.barber_name}
                                            {appt.guest_name
                                                ? ` (Para: ${appt.guest_name})`
                                                : ''}
                                        </p>
                                        <p className="font-mono text-[11px] text-[#9ba3af]">
                                            {appt.date_time} ·{' '}
                                            {appt.status_label} · $
                                            {Number(appt.quoted_price).toFixed(
                                                2,
                                            )}
                                        </p>
                                        {appt.no_show_waived && (
                                            <p className="text-[11px] text-emerald-400">
                                                Falta anulada (
                                                {appt.no_show_waived_reason})
                                            </p>
                                        )}
                                    </div>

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
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
