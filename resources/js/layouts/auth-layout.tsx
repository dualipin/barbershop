import { Link, usePage } from '@inertiajs/react';
import { Scissors } from 'lucide-react';
import type { ReactNode } from 'react';
import type { SharedPageProps } from '@/types/auth';

export default function AuthLayout({
    title = '',
    description = '',
    children,
}: {
    title?: string;
    description?: string;
    children: ReactNode;
}) {
    const { business } = usePage<SharedPageProps>().props;

    return (
        <div className="flex min-h-screen flex-col justify-between bg-[#0e1013] px-4 py-8 text-[#e2e4e9] sm:px-6">
            <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
                <div className="mb-6 flex flex-col items-center text-center">
                    <Link
                        href="/"
                        className="group mb-4 inline-flex items-center gap-3"
                    >
                        {business?.logo_path ? (
                            <img
                                src={business.logo_path}
                                alt={business.name}
                                className="h-11 w-11 rounded-[2px] border border-[#3d4452] object-cover"
                            />
                        ) : (
                            <div className="flex h-11 w-11 items-center justify-center rounded-[2px] border border-[#f59e0b]/40 bg-[#14171d] text-[#f59e0b]">
                                <Scissors className="h-5 w-5" />
                            </div>
                        )}
                        <div className="text-left">
                            <p className="font-display text-lg font-bold tracking-tight text-[#f9fafb]">
                                {business?.name || 'Barbería Jadhi'}
                            </p>
                            <p className="font-mono text-[11px] tracking-widest text-[#9ba3af] uppercase">
                                {business?.address ||
                                    'Cd. Pemex, Calle del Cendi'}
                            </p>
                        </div>
                    </Link>

                    {title && (
                        <h1 className="font-display text-2xl font-bold tracking-tight text-[#f9fafb]">
                            {title}
                        </h1>
                    )}
                    {description && (
                        <p className="mt-1.5 text-sm text-[#9ba3af]">
                            {description}
                        </p>
                    )}
                </div>

                <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-6 shadow-[0_8px_32px_rgba(0,0,0,0.7)] sm:p-7">
                    {children}
                </div>
            </div>

            <footer className="mt-8 text-center font-mono text-xs text-[#717b8f]">
                {business?.name || 'Barbería Jadhi'} · Tel.{' '}
                {business?.phone || '9361033091'} ·{' '}
                {business?.hours_summary || '9:00 a.m. – 6:00 p.m.'}
            </footer>
        </div>
    );
}
