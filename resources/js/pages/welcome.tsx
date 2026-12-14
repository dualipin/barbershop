import { Head, Link, usePage } from '@inertiajs/react';
import {
    Calendar,
    Clock,
    MapPin,
    Menu,
    MessageCircle,
    Phone,
    Scissors,
    User,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { dashboard, login } from '@/routes';
import type { SharedPageProps } from '@/types/auth';

type PublicService = {
    id: number;
    name: string;
    description: string | null;
    category: string | null;
    photo_path: string | null;
    duration_minutes: number;
    appointment_price: string;
    walk_in_price: string;
    is_package: boolean;
};

type PublicBarber = {
    id: number;
    name: string;
    avatar_path: string | null;
    specialty: string | null;
    bio: string | null;
    status: string;
    services: Array<{ id: number; name: string }>;
    absence_info: {
        is_absent: boolean;
        message: string;
        returns_at: string | null;
        suggested_barbers: Array<{ id: number; name: string }>;
    } | null;
};

type Props = {
    business: {
        name: string;
        slogan: string;
        welcome_text: string;
        address: string;
        phone: string;
        hours_summary: string;
        logo_path: string;
    };
    services: PublicService[];
    barbers: PublicBarber[];
};

export default function Welcome({
    business,
    services = [],
    barbers = [],
}: Props) {
    const { auth } = usePage<SharedPageProps>().props;
    const isAuthenticated = Boolean(auth?.user);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const phoneDigits = (business.phone || '9361033091').replace(/\D+/g, '');
    const whatsappUrl = `https://wa.me/52${phoneDigits}`;

    const navLinks = [
        { label: 'Inicio', href: '#inicio' },
        ...(services.length > 0
            ? [{ label: 'Servicios', href: '#servicios' }]
            : []),
        ...(barbers.length > 0
            ? [{ label: 'Barberos', href: '#barberos' }]
            : []),
        { label: 'Ubicación', href: '#ubicacion' },
    ];

    return (
        <div className="min-h-screen bg-[#0e1013] text-[#e2e4e9] antialiased">
            <Head title={business.name || 'Barbería Jadhi'} />

            {/* Header */}
            <header
                id="inicio"
                className="relative border-b border-[#262a34] bg-[#14171d]"
            >
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                    <Link
                        href="/"
                        className="flex min-w-0 items-center gap-2.5"
                    >
                        {business.logo_path ? (
                            <img
                                src={business.logo_path}
                                alt={business.name}
                                className="h-9 w-9 rounded-[2px] border border-[#3d4452] object-cover"
                            />
                        ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-[#f59e0b] text-[#0e1013]">
                                <Scissors className="h-5 w-5" />
                            </div>
                        )}
                        <span className="truncate font-display text-lg font-bold tracking-tight text-[#f9fafb]">
                            {business.name}
                        </span>
                    </Link>

                    <nav className="hidden items-center gap-6 md:flex">
                        <ul className="flex items-center gap-5 text-sm text-[#9ba3af]">
                            {navLinks.map((item) => (
                                <li key={item.href}>
                                    <a
                                        href={item.href}
                                        className="transition-colors hover:text-[#f9fafb]"
                                    >
                                        {item.label}
                                    </a>
                                </li>
                            ))}
                        </ul>

                        <div className="flex items-center gap-2.5">
                            <Link
                                href="/reservar"
                                className="inline-flex items-center gap-2 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold tracking-wider text-[#0e1013] uppercase transition-colors hover:bg-[#d97706]"
                            >
                                <Calendar className="h-3.5 w-3.5" />
                                Reservar
                            </Link>

                            {isAuthenticated ? (
                                <Link
                                    href={dashboard()}
                                    className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-4 py-2 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                                >
                                    Mi panel
                                </Link>
                            ) : (
                                <Link
                                    href={login()}
                                    className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-4 py-2 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                                >
                                    Iniciar sesión
                                </Link>
                            )}
                        </div>
                    </nav>

                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen((prev) => !prev)}
                        className="rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-2 text-[#e2e4e9] md:hidden"
                        aria-label={
                            mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'
                        }
                    >
                        {mobileMenuOpen ? (
                            <X className="h-5 w-5" />
                        ) : (
                            <Menu className="h-5 w-5" />
                        )}
                    </button>
                </div>

                {mobileMenuOpen && (
                    <div className="space-y-3 border-t border-[#262a34] bg-[#14171d] px-4 py-4 md:hidden">
                        <ul className="space-y-2 text-sm">
                            {navLinks.map((item) => (
                                <li key={item.href}>
                                    <a
                                        href={item.href}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="block py-1.5 text-[#e2e4e9]"
                                    >
                                        {item.label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                        <div className="grid grid-cols-2 gap-2 border-t border-[#262a34] pt-2">
                            <Link
                                href="/reservar"
                                className="rounded-[2px] bg-[#f59e0b] py-2.5 text-center text-xs font-bold text-[#0e1013] uppercase"
                            >
                                Reservar
                            </Link>
                            <Link
                                href={isAuthenticated ? dashboard() : login()}
                                className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] py-2.5 text-center text-xs font-semibold text-[#f9fafb]"
                            >
                                {isAuthenticated
                                    ? 'Mi panel'
                                    : 'Iniciar sesión'}
                            </Link>
                        </div>
                    </div>
                )}
            </header>

            {/* Hero */}
            <section className="relative overflow-hidden border-b border-[#262a34] bg-[#0e1013]">
                <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:items-center">
                    <div className="space-y-5 lg:col-span-7">
                        <h1 className="font-display text-4xl font-bold tracking-tight text-[#f9fafb] sm:text-5xl lg:text-6xl">
                            {business.name}
                        </h1>
                        <p className="text-lg font-medium text-[#f59e0b]">
                            {business.slogan}
                        </p>
                        <p className="max-w-xl text-sm leading-relaxed text-[#9ba3af] sm:text-base">
                            {business.welcome_text}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <Link
                                href="/reservar"
                                className="inline-flex items-center gap-2 rounded-[2px] bg-[#f59e0b] px-6 py-3 text-sm font-bold text-[#0e1013] transition-colors hover:bg-[#d97706]"
                            >
                                <Calendar className="h-4 w-4" />
                                Reservar cita
                            </Link>
                            <a
                                href={whatsappUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 rounded-[2px] border border-[#3d4452] bg-[#14171d] px-5 py-3 text-sm font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                            >
                                <MessageCircle className="h-4 w-4 text-emerald-400" />
                                WhatsApp
                            </a>
                        </div>
                    </div>

                    <div className="grid gap-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 lg:col-span-5">
                        <div className="flex items-start gap-3">
                            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#f59e0b]" />
                            <div>
                                <p className="font-mono text-[11px] tracking-wider text-[#717b8f] uppercase">
                                    Dirección
                                </p>
                                <p className="text-sm font-semibold text-[#f9fafb]">
                                    {business.address}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-start gap-3 border-t border-[#262a34] pt-3">
                            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#f59e0b]" />
                            <div>
                                <p className="font-mono text-[11px] tracking-wider text-[#717b8f] uppercase">
                                    Horario
                                </p>
                                <p className="text-sm font-semibold text-[#f9fafb]">
                                    {business.hours_summary}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-start gap-3 border-t border-[#262a34] pt-3">
                            <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#f59e0b]" />
                            <div>
                                <p className="font-mono text-[11px] tracking-wider text-[#717b8f] uppercase">
                                    Teléfono
                                </p>
                                <p className="font-mono text-sm font-semibold text-[#f9fafb]">
                                    {business.phone}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Services Section (hidden when empty) */}
            {services.length > 0 && (
                <section
                    id="servicios"
                    className="mx-auto max-w-6xl px-4 py-16 sm:px-6"
                >
                    <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <h2 className="font-display text-2xl font-bold text-[#f9fafb] sm:text-3xl">
                                Cortes y paquetes
                            </h2>
                            <p className="mt-1 text-sm text-[#9ba3af]">
                                El precio con cita se respeta al instante de
                                confirmar tu lugar.
                            </p>
                        </div>
                        <Link
                            href="/reservar"
                            className="text-xs font-semibold text-[#f59e0b] hover:underline"
                        >
                            Ir a reservar →
                        </Link>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {services.map((service) => (
                            <div
                                key={service.id}
                                className="flex flex-col justify-between rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 transition-colors hover:border-[#3d4452]"
                            >
                                <div className="space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <h3 className="font-display text-lg font-bold text-[#f9fafb]">
                                            {service.name}
                                        </h3>
                                        <span className="shrink-0 font-mono text-xs text-[#9ba3af]">
                                            {service.duration_minutes} min
                                        </span>
                                    </div>
                                    {service.description && (
                                        <p className="text-xs leading-relaxed text-[#9ba3af]">
                                            {service.description}
                                        </p>
                                    )}
                                </div>

                                <div className="mt-5 flex items-end justify-between border-t border-[#262a34] pt-4">
                                    <div>
                                        <p className="font-mono text-xl font-bold text-[#f59e0b]">
                                            $
                                            {Number(
                                                service.appointment_price,
                                            ).toFixed(0)}
                                        </p>
                                        <p className="font-mono text-[11px] text-[#717b8f]">
                                            Sin cita: $
                                            {Number(
                                                service.walk_in_price,
                                            ).toFixed(0)}
                                        </p>
                                    </div>
                                    <Link
                                        href={`/reservar?servicio=${service.id}`}
                                        className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3.5 py-2 text-xs font-semibold text-[#f9fafb] transition-colors hover:border-[#f59e0b] hover:text-[#f59e0b]"
                                    >
                                        Reservar
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Barbers Section (hidden when empty) */}
            {barbers.length > 0 && (
                <section
                    id="barberos"
                    className="border-t border-[#262a34] bg-[#14171d]/50"
                >
                    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
                        <div className="mb-8">
                            <h2 className="font-display text-2xl font-bold text-[#f9fafb] sm:text-3xl">
                                Nuestro equipo
                            </h2>
                            <p className="mt-1 text-sm text-[#9ba3af]">
                                Elige a tu barbero de confianza o deja que el
                                sistema encuentre el primer lugar libre.
                            </p>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {barbers.map((barber) => (
                                <div
                                    key={barber.id}
                                    className="flex flex-col justify-between rounded-[4px] border border-[#262a34] bg-[#14171d] p-5"
                                >
                                    <div className="space-y-3">
                                        <div className="flex items-center gap-3.5">
                                            {barber.avatar_path ? (
                                                <img
                                                    src={barber.avatar_path}
                                                    alt={barber.name}
                                                    className="h-14 w-14 rounded-[4px] border border-[#3d4452] object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-14 w-14 items-center justify-center rounded-[4px] border border-[#3d4452] bg-[#1a1e26] text-[#f59e0b]">
                                                    <User className="h-6 w-6" />
                                                </div>
                                            )}
                                            <div className="min-w-0">
                                                <h3 className="truncate font-display text-lg font-bold text-[#f9fafb]">
                                                    {barber.name}
                                                </h3>
                                                <p className="truncate text-xs text-[#f59e0b]">
                                                    {barber.specialty ||
                                                        'Barbero profesional'}
                                                </p>
                                            </div>
                                        </div>

                                        {barber.bio && (
                                            <p className="text-xs leading-relaxed text-[#9ba3af]">
                                                {barber.bio}
                                            </p>
                                        )}

                                        {barber.absence_info?.is_absent && (
                                            <div className="space-y-1 rounded-[2px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 p-3 text-xs text-[#f59e0b]">
                                                <p className="font-semibold">
                                                    {
                                                        barber.absence_info
                                                            .message
                                                    }
                                                </p>
                                                {barber.absence_info
                                                    .suggested_barbers.length >
                                                    0 && (
                                                    <p className="text-[11px] text-[#e2e4e9]">
                                                        También te pueden
                                                        atender:{' '}
                                                        {barber.absence_info.suggested_barbers
                                                            .map((s) => s.name)
                                                            .join(', ')}
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="mt-5 flex items-center gap-2 border-t border-[#262a34] pt-4">
                                        <Link
                                            href={`/barberos/${barber.id}`}
                                            className="flex-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] py-2 text-center text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                                        >
                                            Ver perfil
                                        </Link>
                                        <Link
                                            href={`/reservar?barbero=${barber.id}`}
                                            className="flex-1 rounded-[2px] bg-[#f59e0b] py-2 text-center text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                                        >
                                            Reservar con{' '}
                                            {barber.name.split(' ')[0]}
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* Footer */}
            <footer
                id="ubicacion"
                className="border-t border-[#262a34] bg-[#0e1013] py-10"
            >
                <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 text-xs text-[#717b8f] sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div>
                        <p className="font-display text-sm font-bold text-[#f9fafb]">
                            {business.name}
                        </p>
                        <p>
                            {business.address} · {business.hours_summary}
                        </p>
                    </div>
                    <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-[#e2e4e9] hover:text-[#f59e0b]"
                    >
                        <MessageCircle className="h-4 w-4 text-emerald-400" />
                        WhatsApp: {business.phone}
                    </a>
                </div>
            </footer>
        </div>
    );
}
