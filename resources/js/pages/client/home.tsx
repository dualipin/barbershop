import { Head } from '@inertiajs/react';
import { AlertTriangle, Calendar, MapPin, MessageCircle, Phone } from 'lucide-react';

type Props = {
    client: {
        name: string;
        phone: string | null;
        is_suspended: boolean;
        suspension_reason: string | null;
    } | null;
    location: {
        name: string;
        address: string;
        phone: string;
        hours_summary: string;
        map_lat: string;
        map_lng: string;
    };
};

export default function ClientHome({ client, location }: Props) {
    const whatsappDigits = location.phone.replace(/\D+/g, '');
    const whatsappUrl = `https://wa.me/52${whatsappDigits}`;

    return (
        <>
            <Head title="Inicio — Cliente" />

            <div className="space-y-6">
                <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 space-y-2">
                    <p className="font-mono text-xs uppercase tracking-wider text-[#f59e0b]">
                        Bienvenido{client?.name ? `, ${client.name}` : ''}
                    </p>
                    <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                        {location.name}
                    </h1>
                    <p className="text-sm text-[#9ba3af]">
                        Tu sesión está activa de forma permanente en este dispositivo.
                    </p>
                </div>

                {client?.is_suspended ? (
                    <div className="rounded-[4px] border border-red-500/40 bg-red-500/10 p-5 space-y-3">
                        <div className="flex items-start gap-3">
                            <AlertTriangle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                            <div className="space-y-1">
                                <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                    Reservas en línea pausadas temporalmente
                                </h2>
                                <p className="text-xs text-[#e2e4e9]">
                                    {client.suspension_reason ||
                                        'Acumulaste 3 inasistencias recientes. Sigues siendo bienvenido directamente en el local por orden de llegada (sin cita).'}
                                </p>
                            </div>
                        </div>
                        <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                        >
                            <MessageCircle className="h-4 w-4" />
                            Solicitar reactivación por WhatsApp
                        </a>
                    </div>
                ) : (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-6 text-center space-y-2">
                        <Calendar className="mx-auto h-8 w-8 text-[#f59e0b]" />
                        <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                            No tienes citas próximas
                        </h2>
                        <p className="mx-auto max-w-md text-xs text-[#9ba3af]">
                            El flujo de reservas en línea con selección de corte, barbero y horario se habilitará en la Fase 2.
                        </p>
                    </div>
                )}

                <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 space-y-3">
                    <h2 className="font-display text-base font-bold text-[#f9fafb]">
                        Ubicación y contacto
                    </h2>
                    <div className="grid gap-3 sm:grid-cols-2 text-xs text-[#e2e4e9]">
                        <div className="flex items-start gap-2.5">
                            <MapPin className="h-4 w-4 text-[#f59e0b] shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-[#f9fafb]">{location.address}</p>
                                <p className="text-[#9ba3af]">Horario: {location.hours_summary}</p>
                            </div>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-3">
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
