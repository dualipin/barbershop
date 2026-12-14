import { Head } from '@inertiajs/react';
import { ShoppingBag } from 'lucide-react';

export default function ClientStore() {
    return (
        <>
            <Head title="Tienda" />
            <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center">
                <ShoppingBag className="mx-auto h-8 w-8 text-[#f59e0b]" />
                <h1 className="font-display text-lg font-bold text-[#f9fafb]">
                    Tienda de productos
                </h1>
                <p className="text-xs text-[#9ba3af]">
                    El catálogo público, carrito de compras y seguimiento de
                    pedidos estarán disponibles en la Fase 4.
                </p>
            </div>
        </>
    );
}
