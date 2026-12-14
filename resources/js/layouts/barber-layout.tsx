import { Link, router, usePage } from '@inertiajs/react';
import {
    Calendar,
    DollarSign,
    Home,
    LogOut,
    MoreHorizontal,
    Scissors,
} from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { toast } from 'sonner';
import NotificationsPopover from '@/components/notifications-popover';
import type { SharedPageProps } from '@/types/auth';

const BARBER_TABS = [
    { label: 'Hoy', href: '/barbero', icon: Home },
    { label: 'Agenda', href: '/barbero/agenda', icon: Calendar },
    {
        label: 'Sin cita',
        href: '/barbero/sin-cita',
        icon: Scissors,
        featured: true,
    },
    { label: 'Ganancias', href: '/barbero/ganancias', icon: DollarSign },
    { label: 'Más', href: '/barbero/mas', icon: MoreHorizontal },
];

export default function BarberLayout({ children }: { children: ReactNode }) {
    const { url, props } = usePage<SharedPageProps>();
    const { auth, flash } = props;

    useEffect(() => {
        if (flash?.success) toast.success(flash.success);
        if (flash?.error) toast.error(flash.error);
        if (flash?.status) toast.info(flash.status);
    }, [flash]);

    const handleLogout = () => {
        router.post('/logout');
    };

    const isActive = (href: string) => {
        if (href === '/barbero')
            return url === '/barbero' || url === '/barbero/';
        return url.startsWith(href);
    };

    const statusLabel =
        auth.user?.availability_status === 'available'
            ? 'Disponible'
            : auth.user?.availability_status === 'busy'
              ? 'Ocupado'
              : 'Fuera de turno';

    return (
        <div className="flex min-h-screen flex-col bg-[#0e1013] pb-20 text-[#e2e4e9]">
            <header className="sticky top-0 z-30 border-b border-[#262a34] bg-[#14171d] px-4 py-3">
                <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                        {auth.user?.avatar_path ? (
                            <img
                                src={auth.user.avatar_path}
                                alt={auth.user.name || 'Barbero'}
                                className="h-9 w-9 rounded-[2px] border border-[#3d4452] object-cover"
                            />
                        ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-[#f59e0b] font-display text-sm font-bold text-[#0e1013]">
                                {(auth.user?.name || 'B')
                                    .slice(0, 1)
                                    .toUpperCase()}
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
                        <NotificationsPopover />
                        <button
                            type="button"
                            onClick={handleLogout}
                            data-test="logout-button"
                            className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1.5 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b] hover:text-[#f59e0b]"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            <span className="xs:inline hidden">
                                Cerrar sesión
                            </span>
                        </button>
                    </div>
                </div>
            </header>

            <main className="mx-auto w-full max-w-lg flex-1 p-4">
                {children}
            </main>

            <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[#262a34] bg-[#14171d]">
                <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
                    {BARBER_TABS.map((tab) => {
                        const Icon = tab.icon;
                        const active = isActive(tab.href);

                        if (tab.featured) {
                            return (
                                <Link
                                    key={tab.href}
                                    href={tab.href}
                                    className="-mt-4 flex flex-col items-center justify-center"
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
                                    active
                                        ? 'font-semibold text-[#f59e0b]'
                                        : 'text-[#9ba3af]'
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
