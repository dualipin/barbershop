import { Head, Link, usePage } from '@inertiajs/react';
import {
    CalendarOff,
    Camera,
    ChevronRight,
    Star,
    User,
    Users,
    Wallet,
} from 'lucide-react';
import type { SharedPageProps } from '@/types/auth';

export default function BarberMore() {
    const { auth } = usePage<SharedPageProps>().props;
    const canOperateCash = Boolean(auth.user?.can_operate_cash_register);

    const items = [
        ...(canOperateCash
            ? [
                  {
                      label: 'Operar caja del local',
                      href: '/barbero/caja',
                      icon: Wallet,
                      ready: true,
                  },
              ]
            : []),
        {
            label: 'Mis clientes',
            href: '/barbero/clientes',
            icon: Users,
            ready: true,
        },
        {
            label: 'Avisar ausencia',
            href: '/barbero/ausencias',
            icon: CalendarOff,
            ready: true,
        },
        {
            label: 'Mi perfil y horario',
            href: '/barbero/perfil',
            icon: User,
            ready: true,
        },
        {
            label: 'Mis trabajos (portafolio)',
            href: '/barbero/trabajos',
            icon: Camera,
            ready: true,
        },
        {
            label: 'Mis reseñas',
            href: '/barbero/resenas',
            icon: Star,
            ready: true,
        },
    ];

    return (
        <>
            <Head title="Más — Barbero" />
            <div className="space-y-2">
                <h1 className="mb-3 font-display text-lg font-bold text-[#f9fafb]">
                    Más opciones
                </h1>
                {items.map((item) => {
                    const Icon = item.icon;
                    if (item.ready) {
                        return (
                            <Link
                                key={item.label}
                                href={item.href}
                                className="flex items-center justify-between rounded-[4px] border border-[#262a34] bg-[#14171d] px-4 py-3.5 hover:border-[#f59e0b]"
                            >
                                <div className="flex items-center gap-3">
                                    <Icon className="h-4 w-4 text-[#f59e0b]" />
                                    <span className="text-sm font-medium text-[#f9fafb]">
                                        {item.label}
                                    </span>
                                </div>
                                <ChevronRight className="h-4 w-4 text-[#717b8f]" />
                            </Link>
                        );
                    }

                    return (
                        <div
                            key={item.label}
                            className="flex items-center justify-between rounded-[4px] border border-[#262a34] bg-[#14171d]/60 px-4 py-3.5 opacity-60"
                        >
                            <div className="flex items-center gap-3">
                                <Icon className="h-4 w-4 text-[#9ba3af]" />
                                <span className="text-sm text-[#9ba3af]">
                                    {item.label}
                                </span>
                            </div>
                            <span className="font-mono text-[10px] text-[#717b8f]">
                                Fase 5
                            </span>
                        </div>
                    );
                })}
            </div>
        </>
    );
}
