import { Head } from '@inertiajs/react';
import { Scissors } from 'lucide-react';

export default function BarberWalkIn() {
    return (
        <>
            <Head title="Servicio sin cita — Barbero" />
            <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6 text-center">
                <Scissors className="mx-auto h-8 w-8 text-[#f59e0b]" />
                <h1 className="font-display text-lg font-bold text-[#f9fafb]">
                    Servicio sin cita
                </h1>
                <p className="text-xs text-[#9ba3af]">
                    La captura rápida de cortes sin cita y cobro en un toque se
                    habilitará en la Fase 3.
                </p>
            </div>
        </>
    );
}
