import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Copy,
    Landmark,
    MapPin,
    Package,
    QrCode,
    ShoppingBag,
    Store,
    Truck,
    Upload,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { clearCartStorage, useCart } from '@/lib/cart';

type ServerProduct = {
    id: number;
    name: string;
    photo_path: string | null;
    price: number;
    available_stock: number;
    unit: string;
};

type ShippingZone = {
    id: number;
    name: string;
    cost: number;
};

type Props = {
    products: ServerProduct[];
    storeConfig: {
        shipping_mode: 'pickup_only' | 'flat_rate' | 'zones';
        delivery_enabled: boolean;
        flat_shipping_rate: number;
        unpaid_order_expiry_hours: number;
        bank_clabe: string;
        bank_qr_path: string;
        zones: ShippingZone[];
    };
    businessAddress: string;
};

export default function CheckoutPage({
    products,
    storeConfig,
    businessAddress,
}: Props) {
    const { items, updateQuantity, removeItem } = useCart();

    const [deliveryType, setDeliveryType] = useState<'pickup' | 'delivery'>(
        'pickup',
    );
    const [selectedZoneId, setSelectedZoneId] = useState<string>(
        storeConfig.zones[0] ? String(storeConfig.zones[0].id) : '',
    );
    const [shippingAddress, setShippingAddress] = useState('');
    const [paymentOption, setPaymentOption] = useState<
        'on_delivery' | 'transfer_upfront'
    >('on_delivery');
    const [receiptFile, setReceiptFile] = useState<File | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const productMap = useMemo(() => {
        const map = new Map<number, ServerProduct>();
        for (const p of products) {
            map.set(p.id, p);
        }
        return map;
    }, [products]);

    // Sync cart items with live server prices/stock
    const reconciledItems = useMemo(() => {
        return items
            .map((item) => {
                const live = productMap.get(item.product_id);
                if (!live || live.available_stock <= 0) return null;
                return {
                    ...item,
                    name: live.name,
                    price: live.price,
                    photo_path: live.photo_path,
                    available_stock: live.available_stock,
                    quantity: Math.min(item.quantity, live.available_stock),
                };
            })
            .filter((i): i is NonNullable<typeof i> => i !== null);
    }, [items, productMap]);

    useEffect(() => {
        for (const item of items) {
            const live = productMap.get(item.product_id);
            if (!live || live.available_stock <= 0) {
                removeItem(item.product_id);
            } else if (item.quantity > live.available_stock) {
                updateQuantity(
                    item.product_id,
                    live.available_stock,
                    live.available_stock,
                );
            }
        }
    }, [items, productMap, removeItem, updateQuantity]);

    const subtotal = Number(
        reconciledItems
            .reduce((sum, i) => sum + i.price * i.quantity, 0)
            .toFixed(2),
    );

    const shippingCost = useMemo(() => {
        if (deliveryType !== 'delivery') return 0;
        if (storeConfig.shipping_mode === 'zones') {
            const zone = storeConfig.zones.find(
                (z) => String(z.id) === selectedZoneId,
            );
            return zone ? zone.cost : 0;
        }
        if (storeConfig.shipping_mode === 'flat_rate') {
            return storeConfig.flat_shipping_rate;
        }
        return 0;
    }, [deliveryType, selectedZoneId, storeConfig]);

    const total = Number((subtotal + shippingCost).toFixed(2));

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (reconciledItems.length === 0) {
            toast.error('Tu carrito está vacío.');
            return;
        }
        if (deliveryType === 'delivery' && shippingAddress.trim() === '') {
            toast.error('Ingresa tu dirección de entrega.');
            return;
        }
        if (
            deliveryType === 'delivery' &&
            storeConfig.shipping_mode === 'zones' &&
            !selectedZoneId
        ) {
            toast.error('Selecciona tu colonia o zona de envío.');
            return;
        }

        const formData = new FormData();
        reconciledItems.forEach((item, idx) => {
            formData.append(
                `items[${idx}][product_id]`,
                String(item.product_id),
            );
            formData.append(`items[${idx}][quantity]`, String(item.quantity));
        });
        formData.append('delivery_type', deliveryType);
        if (deliveryType === 'delivery') {
            formData.append('shipping_address', shippingAddress.trim());
            if (storeConfig.shipping_mode === 'zones' && selectedZoneId) {
                formData.append('shipping_zone_id', selectedZoneId);
            }
        }
        formData.append('payment_option', paymentOption);
        if (paymentOption === 'transfer_upfront' && receiptFile) {
            formData.append('transfer_receipt', receiptFile);
        }

        setSubmitting(true);
        router.post('/checkout/pedidos', formData, {
            forceFormData: true,
            onSuccess: () => {
                clearCartStorage();
            },
            onFinish: () => setSubmitting(false),
        });
    };

    const copyClabe = () => {
        if (!storeConfig.bank_clabe) return;
        void navigator.clipboard?.writeText(storeConfig.bank_clabe);
        toast.success('CLABE copiada.');
    };

    return (
        <div className="min-h-screen bg-[#0e1013] px-4 py-8 text-[#e2e4e9]">
            <Head title="Confirmar pedido — Barbería Jadhi" />

            <div className="mx-auto max-w-4xl space-y-6">
                <div className="flex items-center justify-between">
                    <Link
                        href="/cliente/tienda"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9ba3af] hover:text-[#f59e0b]"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Volver a la tienda
                    </Link>
                    <span className="font-mono text-xs text-[#9ba3af]">
                        Apartado vigente por{' '}
                        {storeConfig.unpaid_order_expiry_hours}h
                    </span>
                </div>

                <div>
                    <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                        Cierre de pedido
                    </h1>
                    <p className="text-xs text-[#9ba3af]">
                        Elige entrega y forma de pago en un solo paso.
                    </p>
                </div>

                {reconciledItems.length === 0 ? (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center">
                        <ShoppingBag className="mx-auto h-10 w-10 text-[#3d4452]" />
                        <p className="mt-2 font-display text-base font-bold text-[#f9fafb]">
                            No tienes productos en el carrito
                        </p>
                        <Link
                            href="/cliente/tienda"
                            className="mt-4 inline-flex rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013]"
                        >
                            Ir al catálogo
                        </Link>
                    </div>
                ) : (
                    <form
                        onSubmit={handleSubmit}
                        className="grid gap-6 lg:grid-cols-3"
                    >
                        <div className="space-y-5 lg:col-span-2">
                            {/* Entrega */}
                            <section className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                                <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                    1. Método de entrega
                                </h2>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setDeliveryType('pickup')
                                        }
                                        className={`flex items-start gap-3 rounded-[4px] border p-4 text-left transition-colors ${
                                            deliveryType === 'pickup'
                                                ? 'border-[#f59e0b] bg-[#f59e0b]/10'
                                                : 'border-[#262a34] bg-[#0e1013] hover:border-[#3d4452]'
                                        }`}
                                    >
                                        <Store className="mt-0.5 h-5 w-5 shrink-0 text-[#f59e0b]" />
                                        <div>
                                            <p className="text-sm font-semibold text-[#f9fafb]">
                                                Recoger en la barbería
                                            </p>
                                            <p className="mt-0.5 text-xs text-[#9ba3af]">
                                                Sin costo · {businessAddress}
                                            </p>
                                        </div>
                                    </button>

                                    {storeConfig.delivery_enabled && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setDeliveryType('delivery')
                                            }
                                            className={`flex items-start gap-3 rounded-[4px] border p-4 text-left transition-colors ${
                                                deliveryType === 'delivery'
                                                    ? 'border-[#f59e0b] bg-[#f59e0b]/10'
                                                    : 'border-[#262a34] bg-[#0e1013] hover:border-[#3d4452]'
                                            }`}
                                        >
                                            <Truck className="mt-0.5 h-5 w-5 shrink-0 text-[#f59e0b]" />
                                            <div>
                                                <p className="text-sm font-semibold text-[#f9fafb]">
                                                    Envío a domicilio
                                                </p>
                                                <p className="mt-0.5 text-xs text-[#9ba3af]">
                                                    {storeConfig.shipping_mode ===
                                                    'zones'
                                                        ? 'Tarifa según colonia/zona'
                                                        : `Tarifa fija $${storeConfig.flat_shipping_rate.toFixed(2)}`}
                                                </p>
                                            </div>
                                        </button>
                                    )}
                                </div>

                                {deliveryType === 'delivery' && (
                                    <div className="space-y-3 border-t border-[#262a34] pt-4">
                                        {storeConfig.shipping_mode ===
                                            'zones' && (
                                            <div>
                                                <label className="mb-1 block text-xs font-medium text-[#e2e4e9]">
                                                    Colonia / Zona de envío
                                                </label>
                                                <select
                                                    value={selectedZoneId}
                                                    onChange={(e) =>
                                                        setSelectedZoneId(
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                                >
                                                    {storeConfig.zones.map(
                                                        (z) => (
                                                            <option
                                                                key={z.id}
                                                                value={z.id}
                                                            >
                                                                {z.name} (+$
                                                                {z.cost.toFixed(
                                                                    2,
                                                                )}
                                                                )
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            </div>
                                        )}

                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-[#e2e4e9]">
                                                Dirección completa y referencias
                                            </label>
                                            <div className="relative">
                                                <MapPin className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#717b8f]" />
                                                <input
                                                    type="text"
                                                    required
                                                    value={shippingAddress}
                                                    onChange={(e) =>
                                                        setShippingAddress(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Calle, número, colonia y referencia"
                                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] py-2 pr-3 pl-9 text-sm text-[#f9fafb]"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </section>

                            {/* Pago */}
                            <section className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                                <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                    2. Forma de pago
                                </h2>

                                <div className="grid gap-3 sm:grid-cols-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setPaymentOption('on_delivery')
                                        }
                                        className={`rounded-[4px] border p-4 text-left transition-colors ${
                                            paymentOption === 'on_delivery'
                                                ? 'border-[#f59e0b] bg-[#f59e0b]/10'
                                                : 'border-[#262a34] bg-[#0e1013] hover:border-[#3d4452]'
                                        }`}
                                    >
                                        <p className="text-sm font-semibold text-[#f9fafb]">
                                            Pagar al recoger o recibir
                                        </p>
                                        <p className="mt-0.5 text-xs text-[#9ba3af]">
                                            Efectivo o transferencia al
                                            entregar.
                                        </p>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setPaymentOption('transfer_upfront')
                                        }
                                        className={`rounded-[4px] border p-4 text-left transition-colors ${
                                            paymentOption === 'transfer_upfront'
                                                ? 'border-[#f59e0b] bg-[#f59e0b]/10'
                                                : 'border-[#262a34] bg-[#0e1013] hover:border-[#3d4452]'
                                        }`}
                                    >
                                        <p className="text-sm font-semibold text-[#f9fafb]">
                                            Transferencia por adelantado
                                        </p>
                                        <p className="mt-0.5 text-xs text-[#9ba3af]">
                                            Adjunta tu comprobante para
                                            agilizar.
                                        </p>
                                    </button>
                                </div>

                                {paymentOption === 'transfer_upfront' && (
                                    <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#0e1013] p-4">
                                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                            <div className="space-y-1">
                                                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#f59e0b]">
                                                    <Landmark className="h-4 w-4" />
                                                    Datos para transferencia
                                                </p>
                                                <div className="flex items-center gap-2">
                                                    <code className="font-mono text-sm text-[#f9fafb]">
                                                        {storeConfig.bank_clabe ||
                                                            'Solicita CLABE en sucursal'}
                                                    </code>
                                                    {storeConfig.bank_clabe && (
                                                        <button
                                                            type="button"
                                                            onClick={copyClabe}
                                                            className="rounded-[2px] border border-[#3d4452] p-1 text-[#9ba3af] hover:text-[#f59e0b]"
                                                        >
                                                            <Copy className="h-3.5 w-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            {storeConfig.bank_qr_path ? (
                                                <img
                                                    src={
                                                        storeConfig.bank_qr_path
                                                    }
                                                    alt="QR transferencia"
                                                    className="h-24 w-24 rounded-[2px] border border-[#262a34] bg-white object-contain p-1"
                                                />
                                            ) : (
                                                <QrCode className="h-10 w-10 text-[#3d4452]" />
                                            )}
                                        </div>

                                        <div>
                                            <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#e2e4e9]">
                                                <Upload className="h-3.5 w-3.5 text-[#f59e0b]" />
                                                Comprobante de transferencia
                                                (opcional ahora, puedes subirlo
                                                después)
                                            </label>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={(e) =>
                                                    setReceiptFile(
                                                        e.target.files?.[0] ??
                                                            null,
                                                    )
                                                }
                                                className="w-full rounded-[2px] border border-[#262a34] bg-[#14171d] px-3 py-2 text-xs text-[#9ba3af]"
                                            />
                                        </div>
                                    </div>
                                )}
                            </section>
                        </div>

                        {/* Resumen */}
                        <aside className="h-fit space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                            <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                Resumen del pedido
                            </h2>

                            <div className="space-y-2.5 border-b border-[#262a34] pb-3">
                                {reconciledItems.map((item) => (
                                    <div
                                        key={item.product_id}
                                        className="flex items-center justify-between gap-2 text-xs"
                                    >
                                        <div className="flex min-w-0 items-center gap-2">
                                            {item.photo_path ? (
                                                <img
                                                    src={item.photo_path}
                                                    alt={item.name}
                                                    className="h-8 w-8 rounded-[2px] object-cover"
                                                />
                                            ) : (
                                                <Package className="h-4 w-4 text-[#717b8f]" />
                                            )}
                                            <span className="truncate text-[#e2e4e9]">
                                                {item.quantity}× {item.name}
                                            </span>
                                        </div>
                                        <span className="font-mono text-[#f9fafb]">
                                            $
                                            {(
                                                item.price * item.quantity
                                            ).toFixed(2)}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <div className="space-y-1.5 text-sm">
                                <div className="flex justify-between text-[#9ba3af]">
                                    <span>Subtotal</span>
                                    <span className="font-mono">
                                        ${subtotal.toFixed(2)}
                                    </span>
                                </div>
                                <div className="flex justify-between text-[#9ba3af]">
                                    <span>Envío</span>
                                    <span className="font-mono">
                                        ${shippingCost.toFixed(2)}
                                    </span>
                                </div>
                                <div className="flex justify-between border-t border-[#262a34] pt-2 font-bold text-[#f9fafb]">
                                    <span>Total</span>
                                    <span className="font-mono text-lg text-[#f59e0b]">
                                        ${total.toFixed(2)} MXN
                                    </span>
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full rounded-[2px] bg-[#f59e0b] px-4 py-3 text-sm font-bold text-[#0e1013] transition-colors hover:bg-[#d97706] disabled:opacity-60"
                            >
                                {submitting
                                    ? 'Confirmando...'
                                    : 'Confirmar pedido'}
                            </button>
                        </aside>
                    </form>
                )}
            </div>
        </div>
    );
}
