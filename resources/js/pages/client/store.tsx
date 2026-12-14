import { Head, router } from '@inertiajs/react';
import {
    MessageCircle,
    Package,
    Percent,
    ShoppingBag,
    Upload,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import CartDrawer from '@/components/cart-drawer';
import { useCart } from '@/lib/cart';

type StoreProduct = {
    id: number;
    name: string;
    description: string | null;
    photo_path: string | null;
    category: string | null;
    price: number;
    available_stock: number;
    unit: string;
};

type StorePromotion = {
    id: number;
    name: string;
    description: string | null;
    type_label: string;
    value: number;
    coupon_code: string | null;
    ends_at_label: string;
};

type ClientOrder = {
    id: number;
    order_number: string;
    status: string;
    status_label: string;
    delivery_type: string;
    delivery_type_label: string;
    shipping_zone_name: string | null;
    shipping_address: string | null;
    payment_option: string;
    payment_option_label: string;
    transfer_receipt_path: string | null;
    subtotal: number;
    shipping_cost: number;
    total: number;
    expires_at: string | null;
    paid_at: string | null;
    delivered_at: string | null;
    cancelled_at: string | null;
    cancellation_reason: string | null;
    created_at: string | null;
    can_cancel: boolean;
    can_upload_receipt: boolean;
    items: Array<{
        product_name: string;
        quantity: number;
        unit_price: number;
        subtotal: number;
    }>;
};

type Props = {
    initialTab: string;
    products: StoreProduct[];
    promotions: StorePromotion[];
    orders: ClientOrder[];
    whatsappUrl: string;
    bankClabe: string;
    bankQrPath: string;
};

export default function ClientStore({
    initialTab,
    products,
    promotions,
    orders,
    whatsappUrl,
}: Props) {
    const [tab, setTab] = useState<'catalogo' | 'pedidos'>(
        initialTab === 'pedidos' ? 'pedidos' : 'catalogo',
    );
    const [cartOpen, setCartOpen] = useState(false);

    const {
        items: cartItems,
        totalCount,
        subtotal,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
    } = useCart();

    const handleAdd = (p: StoreProduct) => {
        const existing = cartItems.find((i) => i.product_id === p.id);
        if (existing && existing.quantity >= p.available_stock) {
            toast.error('Alcanzaste el stock disponible.');
            return;
        }
        addItem({
            product_id: p.id,
            name: p.name,
            price: p.price,
            photo_path: p.photo_path,
            unit: p.unit,
            available_stock: p.available_stock,
        });
        toast.success(`${p.name} agregado al carrito.`);
    };

    const handleUploadReceipt = (orderId: number, file: File | null) => {
        if (!file) return;
        const formData = new FormData();
        formData.append('transfer_receipt', file);
        router.post(`/cliente/pedidos/${orderId}/comprobante`, formData, {
            forceFormData: true,
        });
    };

    return (
        <>
            <Head title="Tienda — Cliente" />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Tienda Barbería Jadhi
                        </h1>
                        <p className="text-xs text-[#9ba3af]">
                            Productos disponibles para recoger en local o envío
                            a domicilio.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => setCartOpen(true)}
                        className="inline-flex items-center gap-2 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        <ShoppingBag className="h-4 w-4" />
                        Carrito ({totalCount})
                    </button>
                </div>

                <div className="inline-flex rounded-[2px] border border-[#262a34] bg-[#14171d] p-1">
                    <button
                        type="button"
                        onClick={() => setTab('catalogo')}
                        className={`rounded-[2px] px-4 py-1.5 text-xs font-semibold ${
                            tab === 'catalogo'
                                ? 'bg-[#f59e0b] text-[#0e1013]'
                                : 'text-[#9ba3af] hover:text-[#f9fafb]'
                        }`}
                    >
                        Catálogo
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('pedidos')}
                        className={`rounded-[2px] px-4 py-1.5 text-xs font-semibold ${
                            tab === 'pedidos'
                                ? 'bg-[#f59e0b] text-[#0e1013]'
                                : 'text-[#9ba3af] hover:text-[#f9fafb]'
                        }`}
                    >
                        Mis pedidos ({orders.length})
                    </button>
                </div>

                {tab === 'catalogo' && (
                    <div className="space-y-6">
                        {promotions.length > 0 && (
                            <div className="grid gap-3 sm:grid-cols-2">
                                {promotions.map((promo) => (
                                    <div
                                        key={promo.id}
                                        className="rounded-[4px] border border-[#f59e0b]/40 bg-[#14171d] p-4"
                                    >
                                        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#f59e0b] uppercase">
                                            <Percent className="h-3 w-3" />
                                            {promo.type_label}
                                        </span>
                                        <p className="mt-1 font-display text-sm font-bold text-[#f9fafb]">
                                            {promo.name}
                                        </p>
                                        {promo.description && (
                                            <p className="mt-0.5 text-xs text-[#9ba3af]">
                                                {promo.description}
                                            </p>
                                        )}
                                        <div className="mt-2 flex items-center justify-between text-[11px]">
                                            {promo.coupon_code && (
                                                <span className="rounded-[2px] border border-dashed border-[#f59e0b] px-2 py-0.5 font-mono text-[#f59e0b]">
                                                    Cupón: {promo.coupon_code}
                                                </span>
                                            )}
                                            <span className="font-mono text-[#717b8f]">
                                                Hasta {promo.ends_at_label}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {products.length === 0 ? (
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center text-sm text-[#9ba3af]">
                                No hay productos disponibles en este momento.
                            </div>
                        ) : (
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {products.map((product) => (
                                    <div
                                        key={product.id}
                                        className="flex flex-col justify-between overflow-hidden rounded-[4px] border border-[#262a34] bg-[#14171d]"
                                    >
                                        <div>
                                            <div className="aspect-[4/3] bg-[#0e1013]">
                                                {product.photo_path ? (
                                                    <img
                                                        src={product.photo_path}
                                                        alt={product.name}
                                                        className="h-full w-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex h-full items-center justify-center text-[#3d4452]">
                                                        <Package className="h-10 w-10" />
                                                    </div>
                                                )}
                                            </div>
                                            <div className="space-y-1 p-4">
                                                <h3 className="font-display text-base font-bold text-[#f9fafb]">
                                                    {product.name}
                                                </h3>
                                                {product.description && (
                                                    <p className="line-clamp-2 text-xs text-[#9ba3af]">
                                                        {product.description}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <div className="space-y-3 border-t border-[#262a34] p-4">
                                            <div className="flex items-center justify-between">
                                                <span className="font-mono text-base font-bold text-[#f59e0b]">
                                                    ${product.price.toFixed(2)}
                                                </span>
                                                <span className="font-mono text-xs text-[#9ba3af]">
                                                    Disp:{' '}
                                                    {product.available_stock}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleAdd(product)
                                                }
                                                className="w-full rounded-[2px] bg-[#f59e0b] px-3 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                                            >
                                                Agregar al carrito
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {tab === 'pedidos' && (
                    <div className="space-y-3">
                        {orders.length === 0 ? (
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center text-sm text-[#9ba3af]">
                                Aún no has realizado pedidos en la tienda.
                            </div>
                        ) : (
                            orders.map((order) => (
                                <div
                                    key={order.id}
                                    className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono text-sm font-bold text-[#f9fafb]">
                                                    {order.order_number}
                                                </span>
                                                <span className="rounded-[2px] bg-[#f59e0b]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#f59e0b]">
                                                    {order.status_label}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-xs text-[#9ba3af]">
                                                {order.delivery_type_label}{' '}
                                                {order.shipping_zone_name &&
                                                    `(${order.shipping_zone_name})`}{' '}
                                                · {order.payment_option_label}
                                            </p>
                                            {order.expires_at &&
                                                order.status === 'pending' && (
                                                    <p className="text-[11px] text-amber-300">
                                                        Vence:{' '}
                                                        {order.expires_at}
                                                    </p>
                                                )}
                                            {order.cancellation_reason && (
                                                <p className="text-[11px] text-red-300">
                                                    Motivo:{' '}
                                                    {order.cancellation_reason}
                                                </p>
                                            )}
                                        </div>
                                        <span className="font-mono text-base font-bold text-[#f59e0b]">
                                            ${order.total.toFixed(2)} MXN
                                        </span>
                                    </div>

                                    <div className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#e2e4e9]">
                                        {order.items.map((it, idx) => (
                                            <div
                                                key={idx}
                                                className="flex justify-between py-0.5"
                                            >
                                                <span>
                                                    {it.quantity}×{' '}
                                                    {it.product_name}
                                                </span>
                                                <span className="font-mono">
                                                    ${it.subtotal.toFixed(2)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        {order.can_upload_receipt &&
                                            !order.transfer_receipt_path && (
                                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#f59e0b] bg-[#f59e0b]/10 px-3 py-1.5 text-xs font-semibold text-[#f59e0b]">
                                                    <Upload className="h-3.5 w-3.5" />
                                                    Subir comprobante
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        onChange={(e) =>
                                                            handleUploadReceipt(
                                                                order.id,
                                                                e.target
                                                                    .files?.[0] ??
                                                                    null,
                                                            )
                                                        }
                                                    />
                                                </label>
                                            )}

                                        {order.can_cancel ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    router.post(
                                                        `/cliente/pedidos/${order.id}/cancelar`,
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 rounded-[2px] border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300"
                                            >
                                                <XCircle className="h-3.5 w-3.5" />
                                                Cancelar pedido
                                            </button>
                                        ) : (
                                            order.paid_at &&
                                            order.status !== 'delivered' &&
                                            order.status !== 'cancelled' && (
                                                <a
                                                    href={whatsappUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1.5 rounded-[2px] border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300"
                                                >
                                                    <MessageCircle className="h-3.5 w-3.5" />
                                                    Pedido pagado · Gestionar
                                                    cancelación con
                                                    administrador
                                                </a>
                                            )
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>

            <CartDrawer
                open={cartOpen}
                onClose={() => setCartOpen(false)}
                items={cartItems}
                subtotal={subtotal}
                onUpdateQuantity={updateQuantity}
                onRemove={removeItem}
                onClear={clearCart}
            />
        </>
    );
}
