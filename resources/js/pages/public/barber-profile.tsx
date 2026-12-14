import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    Calendar,
    Camera,
    Clock,
    Scissors,
    Star,
    User,
} from 'lucide-react';

type Props = {
    barber: {
        id: number;
        name: string;
        avatar_path: string | null;
        specialty: string | null;
        bio: string | null;
        status: string;
        avg_rating: number | null;
        reviews_count: number;
        services: Array<{
            id: number;
            name: string;
            duration_minutes: number;
            appointment_price: string;
            walk_in_price: string;
        }>;
        absence_info: {
            is_absent: boolean;
            message: string;
            returns_at: string | null;
            suggested_barbers: Array<{
                id: number;
                name: string;
                specialty: string | null;
                avatar_path: string | null;
            }>;
        } | null;
        reviews?: Array<{
            id: number;
            client_name: string;
            rating: number;
            comment: string | null;
            admin_reply: string | null;
            created_at_label: string | null;
        }>;
        portfolio_photos?: Array<{
            id: number;
            photo_path: string;
            title: string;
            service_name: string;
        }>;
    };
};

export default function PublicBarberProfile({ barber }: Props) {
    const firstName = barber.name.split(' ')[0];

    return (
        <div className="min-h-screen bg-[#0e1013] text-[#e2e4e9]">
            <Head title={`${barber.name} — Barbería Jadhi`} />

            <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
                <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9ba3af] hover:text-[#f59e0b]"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Volver al inicio
                </Link>

                <div className="space-y-5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-4">
                            {barber.avatar_path ? (
                                <img
                                    src={barber.avatar_path}
                                    alt={barber.name}
                                    className="h-20 w-20 rounded-[4px] border border-[#3d4452] object-cover"
                                />
                            ) : (
                                <div className="flex h-20 w-20 items-center justify-center rounded-[4px] border border-[#3d4452] bg-[#1a1e26] text-[#f59e0b]">
                                    <User className="h-8 w-8" />
                                </div>
                            )}
                            <div>
                                <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                                    {barber.name}
                                </h1>
                                <p className="text-sm text-[#f59e0b]">
                                    {barber.specialty || 'Barbero especialista'}
                                </p>
                                {barber.avg_rating !== null && (
                                    <p className="mt-1 flex items-center gap-1.5 font-mono text-xs text-[#e2e4e9]">
                                        <Star className="h-3.5 w-3.5 fill-[#f59e0b] text-[#f59e0b]" />
                                        {barber.avg_rating} (
                                        {barber.reviews_count}{' '}
                                        {barber.reviews_count === 1
                                            ? 'reseña'
                                            : 'reseñas'}
                                        )
                                    </p>
                                )}
                            </div>
                        </div>

                        <Link
                            href={`/reservar?barbero=${barber.id}`}
                            className="inline-flex items-center justify-center gap-2 rounded-[2px] bg-[#f59e0b] px-5 py-2.5 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                        >
                            <Calendar className="h-4 w-4" />
                            Reservar con {firstName}
                        </Link>
                    </div>

                    {barber.bio && (
                        <p className="text-sm leading-relaxed text-[#9ba3af]">
                            {barber.bio}
                        </p>
                    )}

                    {barber.absence_info?.is_absent && (
                        <div className="space-y-3 rounded-[4px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 p-4">
                            <p className="text-sm font-semibold text-[#f59e0b]">
                                {barber.absence_info.message}
                            </p>
                            {barber.absence_info.suggested_barbers.length >
                                0 && (
                                <div className="space-y-2">
                                    <p className="text-xs text-[#e2e4e9]">
                                        Otros barberos activos que realizan
                                        estos cortes:
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        {barber.absence_info.suggested_barbers.map(
                                            (alt) => (
                                                <Link
                                                    key={alt.id}
                                                    href={`/reservar?barbero=${alt.id}`}
                                                    className="rounded-[2px] border border-[#3d4452] bg-[#14171d] px-3 py-1.5 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                                                >
                                                    Reservar con {alt.name}
                                                </Link>
                                            ),
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6">
                    <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#f9fafb]">
                        <Scissors className="h-4 w-4 text-[#f59e0b]" />
                        Servicios que realiza
                    </h2>

                    {barber.services.length === 0 ? (
                        <p className="text-xs text-[#717b8f]">
                            Aún no tiene servicios asignados.
                        </p>
                    ) : (
                        <div className="divide-y divide-[#262a34]">
                            {barber.services.map((service) => (
                                <div
                                    key={service.id}
                                    className="flex items-center justify-between gap-4 py-3"
                                >
                                    <div>
                                        <p className="text-sm font-semibold text-[#f9fafb]">
                                            {service.name}
                                        </p>
                                        <p className="inline-flex items-center gap-1 text-xs text-[#9ba3af]">
                                            <Clock className="h-3 w-3" />
                                            {service.duration_minutes} min
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <div className="text-right">
                                            <p className="font-mono text-sm font-bold text-[#f59e0b]">
                                                $
                                                {Number(
                                                    service.appointment_price,
                                                ).toFixed(0)}
                                            </p>
                                            <p className="font-mono text-[10px] text-[#717b8f]">
                                                Sin cita: $
                                                {Number(
                                                    service.walk_in_price,
                                                ).toFixed(0)}
                                            </p>
                                        </div>
                                        <Link
                                            href={`/reservar?servicio=${service.id}&barbero=${barber.id}`}
                                            className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                                        >
                                            Elegir
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {(barber.portfolio_photos?.length ?? 0) > 0 && (
                    <div className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6">
                        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#f9fafb]">
                            <Camera className="h-4 w-4 text-[#f59e0b]" />
                            Trabajos recientes
                        </h2>
                        <div className="grid gap-3 sm:grid-cols-3">
                            {barber.portfolio_photos?.map((photo) => (
                                <div
                                    key={photo.id}
                                    className="overflow-hidden rounded-[4px] border border-[#262a34] bg-[#0e1013]"
                                >
                                    <img
                                        src={photo.photo_path}
                                        alt={photo.title}
                                        className="aspect-square w-full object-cover"
                                    />
                                    <p className="truncate px-2.5 py-1.5 text-xs text-[#e2e4e9]">
                                        {photo.service_name}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {(barber.reviews?.length ?? 0) > 0 && (
                    <div className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6">
                        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#f9fafb]">
                            <Star className="h-4 w-4 text-[#f59e0b]" />
                            Reseñas de clientes
                        </h2>
                        <div className="space-y-3">
                            {barber.reviews?.map((rev) => (
                                <div
                                    key={rev.id}
                                    className="space-y-1.5 rounded-[4px] border border-[#262a34] bg-[#0e1013] p-4"
                                >
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-[#f9fafb]">
                                            {rev.client_name}
                                        </span>
                                        <span className="font-mono text-[#717b8f]">
                                            {rev.created_at_label}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-0.5 text-[#f59e0b]">
                                        {Array.from({ length: rev.rating }).map(
                                            (_, idx) => (
                                                <Star
                                                    key={idx}
                                                    className="h-3.5 w-3.5 fill-[#f59e0b]"
                                                />
                                            ),
                                        )}
                                    </div>
                                    {rev.comment && (
                                        <p className="text-xs text-[#e2e4e9]">
                                            {rev.comment}
                                        </p>
                                    )}
                                    {rev.admin_reply && (
                                        <div className="mt-2 border-l-2 border-[#f59e0b] pl-3 text-xs text-[#9ba3af]">
                                            <span className="font-semibold text-[#f59e0b]">
                                                Respuesta del local:{' '}
                                            </span>
                                            {rev.admin_reply}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
