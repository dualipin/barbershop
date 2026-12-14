import { Head } from '@inertiajs/react';
import { DollarSign } from 'lucide-react';

export default function BarberEarnings({
    commissionRate,
}: {
    commissionRate: string;
}) {
    return (
        <>
            <Head title="Ganancias — Barbero" />
            <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6 text-center">
                <DollarSign className="mx-auto h-8 w-8 text-[#f59e0b]" />
                <h1 className="font-display text-lg font-bold text-[#f9fafb]">
                    Mis ganancias
                </h1>
                <p className="font-mono text-xs text-[#f59e0b]">
                    Comisión asignada: {commissionRate}%
                </p>
                <p className="text-xs text-[#9ba3af]">
                    El detalle de comisiones, propinas, adelantos y
                    liquidaciones estará disponible en la Fase 3.
                </p>
            </div>
        </>
    );
}
