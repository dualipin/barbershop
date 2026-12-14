import { Head, router } from '@inertiajs/react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Props = {
    returnTo?: string | null;
    returnContext?: 'booking' | 'cart' | null;
    merged?: boolean;
};

export default function AllSet({
    returnTo,
    returnContext,
    merged = false,
}: Props) {
    const buttonLabel =
        returnContext === 'booking'
            ? 'Continuar con mi reserva'
            : returnContext === 'cart'
              ? 'Continuar con mi pedido'
              : returnTo
                ? 'Continuar'
                : 'Continuar';

    const handleContinue = () => {
        router.post('/todo-listo/continuar');
    };

    return (
        <>
            <Head title="Todo está listo" />

            <div className="space-y-5 py-4 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
                    <CheckCircle2 className="h-8 w-8" />
                </div>

                <div className="space-y-2">
                    <h2 className="font-display text-2xl font-bold text-[#f9fafb]">
                        Todo está listo
                    </h2>
                    <p className="text-sm text-[#9ba3af]">
                        Tu cuenta quedó configurada y tu sesión permanecerá
                        abierta en este dispositivo.
                    </p>
                    {merged && (
                        <p className="rounded-[2px] border border-[#f59e0b]/30 bg-[#f59e0b]/10 px-3 py-2 text-xs text-[#f59e0b]">
                            Vinculamos automáticamente tu historial previo
                            registrado con este teléfono.
                        </p>
                    )}
                </div>

                <Button
                    type="button"
                    onClick={handleContinue}
                    data-test="all-set-continue"
                    className="w-full rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                >
                    {buttonLabel}
                </Button>
            </div>
        </>
    );
}
