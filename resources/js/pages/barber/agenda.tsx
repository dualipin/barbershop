import { Head } from '@inertiajs/react';
import { Calendar } from 'lucide-react';

export default function BarberAgenda() {
    return (
        <>
            <Head title="Agenda — Barbero" />
            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-6 text-center space-y-2">
                <Calendar className="mx-auto h-8 w-8 text-[#f59e0b]" />
                <h1 className="font-display text-lg font-bold text-[#f9fafb]">Mi agenda</h1>
                <p className="text-xs text-[#9ba3af]">
                    Tus citas confirmadas aparecerán aquí una vez habilitado el motor de reservas en la Fase 2.
                </p>
            </div>
        </>
    );
}
