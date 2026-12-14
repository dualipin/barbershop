import { router, usePage } from '@inertiajs/react';
import {
    Minus,
    Package,
    Plus,
    ShoppingBag,
    Trash2,
    X,
} from 'lucide-react';
import type { CartItem } from '@/lib/cart';
import type { SharedPageProps } from '@/types/auth';

type Props = {
    open: boolean;
    onClose: () => void;
    items: CartItem[];
    subtotal: number;
    onUpdateQuantity: (productId: number, qty: number) => void;
    onRemove: (productId: number) => void;
    onClear: () => void;
};

export default function CartDrawer({
    open,
    onClose,
    items,
    subtotal,
    onUpdateQuantity,
    onRemove,
    onClear,
}: Props) {
    const { auth } = usePage<SharedPageProps>().props;

    if (!open) return null;

    const handleConfirmOrder = () => {
        onClose();
        if (!auth?.user) {
            router.visit('/login?returnTo=/checkout&context=cart');
            return;
        }
        router.visit('/checkout');
    };

    return (
        <div className="fixed inset-0 z-50 flex justify-end">
            <div
                className="fixed inset-0 bg-black/70"
                onClick={onClose}
            />
            <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#262a34] bg-[#14171d] text-[#e2e4e9]">
                <div className="flex items-center justify-between border-b border-[#262a34] px-5 py-4">
                    <div className="flex items-center gap-2">
                        <ShoppingBag className="h-5 w-5 text-[#f59e0b]" />
                        <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                            Tu carrito
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-[2px] p-1 text-[#9ba3af] hover:bg-[#1a1e26] hover:text-[#f9fafb]"
                        aria-label="Cerrar carrito"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5">
                    {items.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center space-y-2 text-center">
                            <ShoppingBag className="h-10 w-10 text-[#3d4452]" />
                            <p className="font-display text-base font-semibold text-[#f9fafb]">
                                Tu carrito está vacío
                            </p>
                            <p className="text-xs text-[#9ba3af]">
                                Agrega productos de la tienda sin necesidad de iniciar sesión.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {items.map((item) => (
                                <div
                                    key={item.product_id}
                                    className="flex gap-3 rounded-[4px] border border-[#262a34] bg-[#0e1013] p-3"
                                >
                                    {item.photo_path ? (
                                        <img
                                            src={item.photo_path}
                                            alt={item.name}
                                            className="h-16 w-16 shrink-0 rounded-[2px] border border-[#262a34] object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[2px] border border-[#262a34] bg-[#14171d] text-[#717b8f]">
                                            <Package className="h-5 w-5" />
                                        </div>
                                    )}

                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="truncate text-sm font-semibold text-[#f9fafb]">
                                                {item.name}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onRemove(item.product_id)
                                                }
                                                className="text-[#717b8f] hover:text-red-400"
                                                aria-label={`Quitar ${item.name}`}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>

                                        <p className="font-mono text-xs text-[#9ba3af]">
                                            ${item.price.toFixed(2)} c/u · Disp:{' '}
                                            {item.available_stock}
                                        </p>

                                        <div className="mt-2 flex items-center justify-between">
                                            <div className="inline-flex items-center rounded-[2px] border border-[#262a34] bg-[#14171d]">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        onUpdateQuantity(
                                                            item.product_id,
                                                            item.quantity - 1,
                                                        )
                                                    }
                                                    className="px-2 py-1 text-[#9ba3af] hover:text-[#f9fafb]"
                                                    aria-label="Disminuir cantidad"
                                                >
                                                    <Minus className="h-3.5 w-3.5" />
                                                </button>
                                                <span className="min-w-[2rem] text-center font-mono text-xs font-bold text-[#f9fafb]">
                                                    {item.quantity}
                                                </span>
                                                <button
                                                    type="button"
                                                    disabled={
                                                        item.quantity >=
                                                        item.available_stock
                                                    }
                                                    onClick={() =>
                                                        onUpdateQuantity(
                                                            item.product_id,
                                                            item.quantity + 1,
                                                        )
                                                    }
                                                    className="px-2 py-1 text-[#9ba3af] hover:text-[#f9fafb] disabled:opacity-40"
                                                    aria-label="Aumentar cantidad"
                                                >
                                                    <Plus className="h-3.5 w-3.5" />
                                                </button>
                                            </div>

                                            <span className="font-mono text-sm font-bold text-[#f59e0b]">
                                                $
                                                {(
                                                    item.price * item.quantity
                                                ).toFixed(2)}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {items.length > 0 && (
                    <div className="space-y-3 border-t border-[#262a34] bg-[#14171d] p-5">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-[#9ba3af]">Subtotal</span>
                            <span className="font-mono text-lg font-bold text-[#f9fafb]">
                                ${subtotal.toFixed(2)} MXN
                            </span>
                        </div>

                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={onClear}
                                className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-2.5 text-xs font-semibold text-[#9ba3af] hover:text-[#f9fafb]"
                            >
                                Vaciar
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmOrder}
                                className="flex-1 rounded-[2px] bg-[#f59e0b] px-4 py-2.5 text-sm font-bold text-[#0e1013] transition-colors hover:bg-[#d97706]"
                            >
                                Confirmar pedido
                            </button>
                        </div>
                    </div>
                )}
            </aside>
        </div>
    );
}
