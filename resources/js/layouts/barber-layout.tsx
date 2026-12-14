import { Link, router, usePage } from '@inertiajs/react';
import {
    Bell,
    Calendar,
    DollarSign,
    Home,
    LogOut,
    MoreHorizontal,
    Scissors,
} from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { toast } from 'sonner';
import type { SharedPageProps } from '@/types/auth';

const BARBER_TABS = [
    { label: 'Hoy', href: '/barbero', icon: Home },
    { label: 'Agenda', href: '/barbero/agenda', icon: Calendar },
    { label: 'Sin cita', href: '/barbero/sin-cita', icon: Scissors, featured: true },
    { label: 'Ganancias', href: '/barbero/ganancias', icon: DollarSign },
    { label: 'Más', href: '/barbero/mas', icon: MoreHorizontal },
];

export default function BarberLayout({ children }: { children: ReactNode }) {
    const { url, props } = usePage<SharedPageProps>();
    const { auth, flash, unreadNotificationsCount } = props;

    useEffect(() => {
        if (flash?.success) toast.success(flash.success);
        if (flash?.error) toast.error(flash.error);
        if (flash?.status) toast.info(flash.status);
    }, [flash]);

    const handleLogout = () => {
        router.post('/logout');
    };

    const isActive = (href: string) => {
        if (href === '/barbero') return url === '/barbero' || url === '/barbero/';
        return url.startsWith(href);
    };

    const statusLabel =
        auth.user?.availability_status === 'available'
            ? 'Disponible'
            : auth.user?.availability_status === 'busy'
              ? 'Ocupado'
              : 'Fuera de turno';

    return (
        <div className="min-h-screen bg-[#0e1013] text-[#e2e4e9] flex flex-col pb-20">
            <header className="sticky top-0 z-30 border-b border-[#262a34] bg-[#14171d] px-4 py-3">
                <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        {auth.user?.avatar_path ? (
                            <img
                                src={auth.user.avatar_path}
                                alt={auth.user.name || 'Barbero'}
                                className="h-9 w-9 rounded-[2px] border border-[#3d4452] object-cover"
                            />
                        ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-[#f59e0b] font-display text-sm font-bold text-[#0e1013]">
                                {(auth.user?.name || 'B').slice(0, 1).toUpperCase()}
                            </div>
                        )}
                        <div className="min-w-0">
                            <p className="truncate font-display text-sm font-bold text-[#f9fafb]">
                                {auth.user?.name || auth.user?.username}
                            </p>
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#9ba3af]">
                                <span className="h-2 w-2 rounded-full bg-[#f59e0b]" />
                                {statusLabel}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            className="relative rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-2 text-[#9ba3af]"
                            title="Avisos"
                        >
                            <Bell className="h-4 w-4" />
                            {unreadNotificationsCount > 0 && (
                                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#f59e0b] text-[10px] font-bold text-[#0e1013]">
                                    {unreadNotificationsCount}
                                </span>
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={handleLogout}
                            data-test="logout-button"
                            className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1.5 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b] hover:text-[#f59e0b]"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            <span className="hidden xs:inline">Cerrar sesión</span>
                        </button>
                    </div>
                </div>
            </header>

            <main className="mx-auto w-full max-w-lg flex-1 p-4">{children}</main>

            <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-[#262a34] bg-[#14171d]">
                <div className="mx-auto grid max-w-lg grid-cols-5 items-center h-16 px-1">
                    {BARBER_TABS.map((tab) => {
                        const Icon = tab.icon;
                        const active = isActive(tab.href);

                        if (tab.featured) {
                            return (
                                <Link
                                    key={tab.href}
                                    href={tab.href}
                                    className="flex flex-col items-center justify-center -mt-4"
                                >
                                    <span className="flex h-11 w-11 items-center justify-center rounded-[4px] bg-[#f59e0b] text-[#0e1013] shadow-lg">
                                        <Icon className="h-5 w-5" />
                                    </span>
                                    <span className="mt-0.5 text-[10px] font-bold text-[#f59e0b]">
                                        {tab.label}
                                    </span>
                                </Link>
                            );
                        }

                        return (
                            <Link
                                key={tab.href}
                                href={tab.href}
                                className={`flex flex-col items-center justify-center gap-1 py-1 text-[11px] ${
                                    active ? 'text-[#f59e0b] font-semibold' : 'text-[#9ba3af]'
                                }`}
                            >
                                <Icon className="h-5 w-5" />
                                <span>{tab.label}</span>
                            </Link>
                        );
                    })}
                </div>
            </nav>
        </div>
    );
}
