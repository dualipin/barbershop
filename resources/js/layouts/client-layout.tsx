import { Link, router, usePage } from '@inertiajs/react';
import { Bell, Calendar, Home, LogOut, Scissors, ShoppingBag, User } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { toast } from 'sonner';
import type { SharedPageProps } from '@/types/auth';

const CLIENT_TABS = [
    { label: 'Inicio', href: '/cliente', icon: Home },
    { label: 'Mis citas', href: '/cliente/citas', icon: Calendar },
    { label: 'Tienda', href: '/cliente/tienda', icon: ShoppingBag },
    { label: 'Perfil', href: '/cliente/perfil', icon: User },
];

export default function ClientLayout({ children }: { children: ReactNode }) {
    const { url, props } = usePage<SharedPageProps>();
    const { business, flash, unreadNotificationsCount } = props;

    useEffect(() => {
        if (flash?.success) toast.success(flash.success);
        if (flash?.error) toast.error(flash.error);
        if (flash?.status) toast.info(flash.status);
    }, [flash]);

    const handleLogout = () => {
        router.post('/logout');
    };

    const isActive = (href: string) => {
        if (href === '/cliente') return url === '/cliente' || url === '/cliente/';
        return url.startsWith(href);
    };

    return (
        <div className="min-h-screen bg-[#0e1013] text-[#e2e4e9] flex flex-col pb-16 sm:pb-0">
            <header className="sticky top-0 z-30 border-b border-[#262a34] bg-[#14171d]/95 backdrop-blur px-4 sm:px-6">
                <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4">
                    <Link href="/cliente" className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 items-center justify-center rounded-[2px] bg-[#f59e0b] text-[#0e1013]">
                            <Scissors className="h-4 w-4" />
                        </div>
                        <span className="truncate font-display text-base font-bold text-[#f9fafb]">
                            {business?.name || 'Barbería Jadhi'}
                        </span>
                    </Link>

                    <nav className="hidden sm:flex items-center gap-1">
                        {CLIENT_TABS.map((tab) => {
                            const Icon = tab.icon;
                            const active = isActive(tab.href);
                            return (
                                <Link
                                    key={tab.href}
                                    href={tab.href}
                                    className={`inline-flex items-center gap-1.5 rounded-[2px] px-3 py-1.5 text-sm transition-colors ${
                                        active
                                            ? 'bg-[#f59e0b]/15 text-[#f59e0b] font-semibold'
                                            : 'text-[#9ba3af] hover:bg-[#1a1e26] hover:text-[#f9fafb]'
                                    }`}
                                >
                                    <Icon className="h-4 w-4" />
                                    <span>{tab.label}</span>
                                </Link>
                            );
                        })}
                    </nav>

                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            className="relative rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-2 text-[#9ba3af] hover:text-[#f9fafb]"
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
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b] hover:text-[#f59e0b] transition-colors"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            <span>Cerrar sesión</span>
                        </button>
                    </div>
                </div>
            </header>

            <main className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6">{children}</main>

            <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-[#262a34] bg-[#14171d] sm:hidden">
                <div className="grid grid-cols-4 h-16">
                    {CLIENT_TABS.map((tab) => {
                        const Icon = tab.icon;
                        const active = isActive(tab.href);
                        return (
                            <Link
                                key={tab.href}
                                href={tab.href}
                                className={`flex flex-col items-center justify-center gap-1 text-[11px] ${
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
