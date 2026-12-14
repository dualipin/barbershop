import { router } from '@inertiajs/react';
import { RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';

export type UndoableSaleInfo = {
    id: number;
    receipt_number: string;
    total: number;
    payment_label: string;
    expires_at: string;
};

export default function RecentSaleUndoBanner({
    sale,
    undoBasePath = '/barbero/cobros',
}: {
    sale: UndoableSaleInfo | null;
    undoBasePath?: string;
}) {
    const [secondsLeft, setSecondsLeft] = useState<number>(0);

    useEffect(() => {
        if (!sale) {
            setSecondsLeft(0);
            return;
        }
        const update = () => {
            const diff = Math.max(
                0,
                Math.floor(
                    (new Date(sale.expires_at).getTime() - Date.now()) / 1000,
                ),
            );
            setSecondsLeft(diff);
        };
        update();
        const timer = window.setInterval(update, 1000);
        return () => window.clearInterval(timer);
    }, [sale]);

    if (!sale || secondsLeft <= 0) return null;

    const mins = Math.floor(secondsLeft / 60);
    const secs = String(secondsLeft % 60).padStart(2, '0');

    return (
        <div className="flex items-center justify-between gap-3 rounded-[4px] border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs">
            <div>
                <p className="font-semibold text-emerald-300">
                    Cobro {sale.receipt_number} · ${sale.total.toFixed(2)} (
                    {sale.payment_label})
                </p>
                <p className="font-mono text-[11px] text-[#9ba3af]">
                    ¿Elegiste mal el método de pago? Disponible para deshacer:{' '}
                    {mins}:{secs}
                </p>
            </div>
            <button
                type="button"
                onClick={() =>
                    router.post(`${undoBasePath}/${sale.id}/deshacer`)
                }
                className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] border border-[#f59e0b] bg-[#14171d] px-3 py-1.5 font-bold text-[#f59e0b] hover:bg-[#f59e0b] hover:text-[#0e1013]"
            >
                <RotateCcw className="h-3.5 w-3.5" />
                Deshacer
            </button>
        </div>
    );
}
