import { Link, router, usePage } from '@inertiajs/react';
import {
    Activity,
    BarChart3,
    Calendar,
    ClipboardCheck,
    CreditCard,
    FileText,
    Image,
    LogOut,
    Menu,
    Package,
    Percent,
    Scissors,
    Search,
    Settings,
    Sparkles,
    Star,
    UserCheck,
    Users,
    Wallet,
    Wrench,
    X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import NotificationsPopover from '@/components/notifications-popover';
import type { SharedPageProps } from '@/types/auth';

type NavItem = {
    label: string;
    href: string;
    icon: typeof Activity;
};

type NavGroup = {
    title: string;
    items: NavItem[];
};

const ADMIN_NAV_GROUPS: NavGroup[] = [
    {
        title: 'Operación',
        items: [
            { label: 'Panel principal', href: '/admin', icon: Activity },
            { label: 'Agenda', href: '/admin/agenda', icon: Calendar },
            {
                label: 'Servicio sin cita',
                href: '/admin/modulo/sin-cita',
                icon: Scissors,
            },
            {
                label: 'Ventas y caja',
                href: '/admin/modulo/ventas',
                icon: CreditCard,
            },
        ],
    },
    {
        title: 'Equipo',
        items: [
            { label: 'Barberos', href: '/admin/barberos', icon: Users },
            {
                label: 'Asistencia',
                href: '/admin/modulo/asistencia',
                icon: UserCheck,
            },
            {
                label: 'Liquidación',
                href: '/admin/modulo/liquidacion',
                icon: Wallet,
            },
        ],
    },
    {
        title: 'Negocio',
        items: [
            {
                label: 'Clientes',
                href: '/admin/clientes',
                icon: ClipboardCheck,
            },
            {
                label: 'Servicios',
                href: '/admin/modulo/servicios',
                icon: Wrench,
            },
            {
                label: 'Inventario y productos',
                href: '/admin/modulo/inventario',
                icon: Package,
            },
            {
                label: 'Promociones',
                href: '/admin/modulo/promociones',
                icon: Percent,
            },
        ],
    },
    {
        title: 'Contenido',
        items: [
            { label: 'Galería', href: '/admin/modulo/galeria', icon: Image },
            { label: 'Reseñas', href: '/admin/modulo/resenas', icon: Star },
        ],
    },
    {
        title: 'Sistema',
        items: [
            {
                label: 'Reportes',
                href: '/admin/modulo/reportes',
                icon: BarChart3,
            },
            { label: 'Bitácora', href: '/admin/bitacora', icon: FileText },
            {
                label: 'Configuración',
                href: '/admin/configuracion',
                icon: Settings,
            },
        ],
    },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
    const { url, props } = usePage<SharedPageProps>();
    const { auth, business, flash } = props;
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    useEffect(() => {
        if (flash?.success) toast.success(flash.success);
        if (flash?.error) toast.error(flash.error);
        if (flash?.status) toast.info(flash.status);
    }, [flash]);

    const handleLogout = () => {
        router.post('/logout');
    };

    const isActive = (href: string) => {
        if (href === '/admin') {
            return url === '/admin' || url === '/admin/';
        }
        return url.startsWith(href);
    };

    return (
        <div className="flex min-h-screen bg-[#0e1013] text-[#e2e4e9]">
            {/* Desktop Sidebar */}
            <aside className="hidden border-r border-[#262a34] bg-[#14171d] lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
                <div className="flex h-16 items-center gap-3 border-b border-[#262a34] px-5">
                    {business?.logo_path ? (
                        <img
                            src={business.logo_path}
                            alt={business.name}
                            className="h-8 w-8 rounded-[2px] border border-[#3d4452] object-cover"
                        />
                    ) : (
                        <div className="flex h-8 w-8 items-center justify-center rounded-[2px] bg-[#f59e0b] text-[#0e1013]">
                            <Scissors className="h-4 w-4" />
                        </div>
                    )}
                    <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-[#f9fafb]">
                            {business?.name || 'Barbería Jadhi'}
                        </p>
                        <p className="font-mono text-[10px] tracking-widest text-[#f59e0b] uppercase">
                            Administrador
                        </p>
                    </div>
                </div>

                <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
                    <div>
                        <Link
                            href="/admin/asistente"
                            className={`flex items-center gap-2.5 rounded-[2px] border px-3 py-2 text-xs font-semibold transition-colors ${
                                url.startsWith('/admin/asistente')
                                    ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f59e0b]'
                                    : 'border-[#3d4452] bg-[#1a1e26] text-[#e2e4e9] hover:border-[#f59e0b]/60'
                            }`}
                        >
                            <Sparkles className="h-4 w-4 text-[#f59e0b]" />
                            Asistente inicial
                        </Link>
                    </div>

                    {ADMIN_NAV_GROUPS.map((group) => (
                        <div key={group.title}>
                            <p className="mb-1.5 px-2 font-mono text-[10px] font-semibold tracking-widest text-[#717b8f] uppercase">
                                {group.title}
                            </p>
                            <ul className="space-y-0.5">
                                {group.items.map((item) => {
                                    const Icon = item.icon;
                                    const active = isActive(item.href);
                                    return (
                                        <li key={item.href}>
                                            <Link
                                                href={item.href}
                                                className={`flex items-center gap-2.5 rounded-[2px] px-2.5 py-2 text-sm transition-colors ${
                                                    active
                                                        ? 'border-l-2 border-[#f59e0b] bg-[#f59e0b]/15 font-semibold text-[#f59e0b]'
                                                        : 'text-[#9ba3af] hover:bg-[#1a1e26] hover:text-[#f9fafb]'
                                                }`}
                                            >
                                                <Icon className="h-4 w-4 shrink-0" />
                                                <span className="truncate">
                                                    {item.label}
                                                </span>
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                </nav>
            </aside>

            {/* Mobile Drawer */}
            {mobileMenuOpen && (
                <div className="fixed inset-0 z-50 flex lg:hidden">
                    <div
                        className="fixed inset-0 bg-black/70"
                        onClick={() => setMobileMenuOpen(false)}
                    />
                    <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[#262a34] bg-[#14171d]">
                        <div className="flex h-16 items-center justify-between border-b border-[#262a34] px-4">
                            <span className="font-display font-bold text-[#f9fafb]">
                                {business?.name || 'Barbería Jadhi'}
                            </span>
                            <button
                                type="button"
                                onClick={() => setMobileMenuOpen(false)}
                                className="p-1.5 text-[#9ba3af] hover:text-[#f9fafb]"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
                            <Link
                                href="/admin/asistente"
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex items-center gap-2.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-2 text-xs font-semibold text-[#f59e0b]"
                            >
                                <Sparkles className="h-4 w-4" />
                                Asistente inicial
                            </Link>
                            {ADMIN_NAV_GROUPS.map((group) => (
                                <div key={group.title}>
                                    <p className="mb-1 px-2 font-mono text-[10px] tracking-widest text-[#717b8f] uppercase">
                                        {group.title}
                                    </p>
                                    <ul className="space-y-0.5">
                                        {group.items.map((item) => {
                                            const Icon = item.icon;
                                            return (
                                                <li key={item.href}>
                                                    <Link
                                                        href={item.href}
                                                        onClick={() =>
                                                            setMobileMenuOpen(
                                                                false,
                                                            )
                                                        }
                                                        className={`flex items-center gap-2.5 rounded-[2px] px-2.5 py-2 text-sm ${
                                                            isActive(item.href)
                                                                ? 'bg-[#f59e0b]/15 font-semibold text-[#f59e0b]'
                                                                : 'text-[#9ba3af] hover:bg-[#1a1e26]'
                                                        }`}
                                                    >
                                                        <Icon className="h-4 w-4" />
                                                        <span>
                                                            {item.label}
                                                        </span>
                                                    </Link>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>
                            ))}
                        </nav>
                    </aside>
                </div>
            )}

            {/* Main column */}
            <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
                <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#262a34] bg-[#14171d]/95 px-4 backdrop-blur sm:px-6">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(true)}
                            className="rounded-[2px] border border-[#262a34] p-2 text-[#9ba3af] hover:text-[#f9fafb] lg:hidden"
                            aria-label="Abrir menú"
                        >
                            <Menu className="h-5 w-5" />
                        </button>
                        <div className="relative hidden w-full max-w-sm sm:block">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#717b8f]" />
                            <input
                                type="search"
                                placeholder="Buscador global (Fase 2)..."
                                disabled
                                className="w-full cursor-not-allowed rounded-[2px] border border-[#262a34] bg-[#0e1013] py-1.5 pr-3 pl-9 text-sm text-[#9ba3af] opacity-70 placeholder:text-[#717b8f]"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <NotificationsPopover />

                        <Link
                            href="/admin/configuracion"
                            className="hidden items-center gap-2 rounded-[2px] border border-[#262a34] bg-[#1a1e26] px-2.5 py-1.5 text-xs hover:border-[#3d4452] sm:flex"
                        >
                            <span className="flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#f59e0b] font-mono text-[11px] font-bold text-[#0e1013]">
                                {(auth.user?.name || auth.user?.username || 'A')
                                    .slice(0, 1)
                                    .toUpperCase()}
                            </span>
                            <span className="font-medium text-[#f9fafb]">
                                {auth.user?.name ||
                                    auth.user?.username ||
                                    'ADMIN'}
                            </span>
                        </Link>

                        <button
                            type="button"
                            onClick={handleLogout}
                            data-test="logout-button"
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#e2e4e9] transition-colors hover:border-[#f59e0b] hover:text-[#f59e0b]"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            <span>Cerrar sesión</span>
                        </button>
                    </div>
                </header>

                <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
            </div>
        </div>
    );
}
