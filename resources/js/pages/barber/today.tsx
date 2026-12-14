import { Head, Link } from '@inertiajs/react';
import { Calendar, Clock, Scissors } from 'lucide-react';

type Props = {
    barber: {
        id: number;
        specialty: string | null;
        availability_status: string;
        can_operate_cash_register: boolean;
        services_count: number;
    };
};

export default function BarberToday({ barber }: Props) {
    return (
        <>
            <Head title="Hoy — Barbero" />

            <div className="space-y-4">
                <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 space-y-3">
                    <p className="font-mono text-xs uppercase tracking-wider text-[#f59e0b]">
                        Jornada de hoy
                    </p>
                    <h1 className="font-display text-xl font-bold text-[#f9fafb]">
                        Bienvenido a tu turno
                    </h1>
                    <p className="text-xs text-[#9ba3af]">
                        {barber.specialty || 'Especialista en corte y barba'} · {barber.services_count} servicios asignados
                    </p>
                    {barber.can_operate_cash_register && (
                        <span className="inline-block rounded-[2px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-2.5 py-0.5 font-mono text-[11px] text-[#f59e0b]">
                            Permiso activo: Puede operar caja
                        </span>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <p className="text-xs text-[#9ba3af]">Servicios hoy</p>
                        <p className="mt-1 font-mono text-2xl font-bold text-[#f9fafb]">0</p>
                    </div>
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <p className="text-xs text-[#9ba3af]">Ganancia estimada</p>
                        <p className="mt-1 font-mono text-2xl font-bold text-[#f59e0b]">$0.00</p>
                    </div>
                </div>

                <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 text-center space-y-2">
                    <Calendar className="mx-auto h-7 w-7 text-[#717b8f]" />
                    <p className="text-sm font-semibold text-[#f9fafb]">Sin citas pendientes por ahora</p>
                    <p className="text-xs text-[#9ba3af]">
                        El motor de citas y registro de entrada/salida estará disponible en la Fase 2.
                    </p>
                    <div className="pt-2 flex justify-center gap-2">
                        <Link
                            href="/barbero/perfil"
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                        >
                            <Clock className="h-3.5 w-3.5" />
                            Mi perfil y horario
                        </Link>
                    </div>
                </div>
            </div>
        </>
    );
}
