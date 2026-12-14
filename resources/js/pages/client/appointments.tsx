import { Head } from '@inertiajs/react';
import { Calendar } from 'lucide-react';

export default function ClientAppointments() {
    return (
        <>
            <Head title="Mis citas" />
            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center space-y-2">
                <Calendar className="mx-auto h-8 w-8 text-[#f59e0b]" />
                <h1 className="font-display text-lg font-bold text-[#f9fafb]">Mis citas</h1>
                <p className="text-xs text-[#9ba3af]">
                    Aquí verás tus citas próximas y tu historial de cortes en cuanto se active el módulo de reservas en la Fase 2.
                </p>
            </div>
        </>
    );
}
