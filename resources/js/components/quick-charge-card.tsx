import { router } from '@inertiajs/react';
import {
    AlertTriangle,
    Banknote,
    Check,
    Copy,
    Landmark,
    Minus,
    Percent,
    Plus,
    QrCode,
    ShoppingBag,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

export type QuickProductOption = {
    id: number;
    name: string;
    category: string | null;
    photo_path: string | null;
    price: number;
    available_stock: number;
    unit: string;
    sold_count: number;
};

export type QuickDiscountOption = {
    label: string;
    type: 'percentage' | 'fixed';
    value: number;
};

export type QuickPromotion = {
    id: number;
    name: string;
    type: string;
    value: number;
    applies_to_all: boolean;
    service_ids: number[];
    product_ids: number[];
};

export type QuickChargeConfig = {
    products: QuickProductOption[];
    quick_discounts: QuickDiscountOption[];
    barber_max_percent: number;
    daily_alert_threshold: number;
    discount_reasons: Array<{ value: string; label: string }>;
    bank_clabe: string;
    bank_qr_path: string;
    active_promotions: QuickPromotion[];
};

export type QuickChargeTarget = {
    mode: 'appointment' | 'walk_in' | 'product_only';
    appointment_id?: number;
    service_id?: number;
    service_name?: string;
    service_price?: number;
    pricing_tier_label?: string;
    barber_id?: number;
    barber_name?: string;
    client_id?: number | null;
    new_client_name?: string;
    new_client_phone?: string;
    client_label?: string;
    initial_products?: Record<number, number>;
};

type Props = {
    open: boolean;
    onClose: () => void;
    target: QuickChargeTarget | null;
    config: QuickChargeConfig;
    submitUrl: string;
    isAdmin?: boolean;
};

export default function QuickChargeCard({
    open,
    onClose,
    target,
    config,
    submitUrl,
    isAdmin = false,
}: Props) {
    const [productQty, setProductQty] = useState<Record<number, number>>(
        () => target?.initial_products ?? {},
    );
    const [showProducts, setShowProducts] = useState(false);
    const [showDiscount, setShowDiscount] = useState(false);
    const [selectedDiscount, setSelectedDiscount] =
        useState<QuickDiscountOption | null>(null);
    const [customDiscountPercent, setCustomDiscountPercent] = useState('');
    const [discountReason, setDiscountReason] = useState('promotion');
    const [discountNote, setDiscountNote] = useState('');

    const [tipAmount, setTipAmount] = useState<number>(0);
    const [customTip, setCustomTip] = useState('');
    const [showCustomTip, setShowCustomTip] = useState(false);

    const [paymentStep, setPaymentStep] = useState<
        'choose' | 'transfer' | 'split'
    >('choose');
    const [transferReference, setTransferReference] = useState('');
    const [splitCash, setSplitCash] = useState('');
    const [splitTransfer, setSplitTransfer] = useState('');
    const [couponInput, setCouponInput] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState<{
        code: string;
        name: string;
        discount_amount: number;
    } | null>(null);
    const [validatingCoupon, setValidatingCoupon] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const selectedProductsList = useMemo(() => {
        return config.products
            .filter((p) => (productQty[p.id] ?? 0) > 0)
            .map((p) => ({
                ...p,
                qty: productQty[p.id] ?? 0,
            }));
    }, [config.products, productQty]);

    if (!open || !target) return null;

    const servicePrice = target.service_price ?? 0;
    const productsSubtotal = selectedProductsList.reduce(
        (acc, p) => acc + p.price * p.qty,
        0,
    );
    const subtotal = Number((servicePrice + productsSubtotal).toFixed(2));

    // Automatic promotion preview
    const autoPromoDiscount = (() => {
        let totalAuto = 0;
        if (target.service_id && servicePrice > 0) {
            let best = 0;
            for (const promo of config.active_promotions) {
                const applies =
                    promo.applies_to_all ||
                    promo.service_ids.includes(target.service_id);
                if (!applies) continue;
                const amt =
                    promo.type === 'percentage'
                        ? servicePrice * (promo.value / 100)
                        : promo.type === 'fixed_amount'
                          ? Math.min(servicePrice, promo.value)
                          : 0;
                if (amt > best) best = amt;
            }
            totalAuto += best;
        }
        for (const item of selectedProductsList) {
            const lineGross = item.price * item.qty;
            let best = 0;
            for (const promo of config.active_promotions) {
                const applies =
                    promo.applies_to_all || promo.product_ids.includes(item.id);
                if (!applies) continue;
                const amt =
                    promo.type === 'percentage'
                        ? lineGross * (promo.value / 100)
                        : promo.type === 'fixed_amount'
                          ? Math.min(lineGross, promo.value)
                          : 0;
                if (amt > best) best = amt;
            }
            totalAuto += best;
        }
        return Number(totalAuto.toFixed(2));
    })();

    const couponDiscount = appliedCoupon?.discount_amount ?? 0;
    const afterAutoSubtotal = Math.max(
        0,
        subtotal - autoPromoDiscount - couponDiscount,
    );

    const activeDiscount = selectedDiscount
        ? selectedDiscount
        : customDiscountPercent !== '' && Number(customDiscountPercent) > 0
          ? {
                label: `${customDiscountPercent}%`,
                type: 'percentage' as const,
                value: Number(customDiscountPercent),
            }
          : null;

    const manualDiscountAmount = activeDiscount
        ? activeDiscount.type === 'percentage'
            ? Number(
                  (
                      afterAutoSubtotal *
                      (Math.min(100, Math.max(0, activeDiscount.value)) / 100)
                  ).toFixed(2),
              )
            : Number(
                  Math.min(
                      afterAutoSubtotal,
                      Math.max(0, activeDiscount.value),
                  ).toFixed(2),
              )
        : 0;

    const effectivePercent =
        afterAutoSubtotal > 0
            ? (manualDiscountAmount / afterAutoSubtotal) * 100
            : 0;
    const exceedsCap =
        !isAdmin &&
        manualDiscountAmount > 0 &&
        effectivePercent > config.barber_max_percent + 0.001;

    const total = Math.max(
        0,
        Number((afterAutoSubtotal - manualDiscountAmount).toFixed(2)),
    );
    const effectiveTip = showCustomTip ? Number(customTip || 0) : tipAmount;
    const grandTotal = Number((total + Math.max(0, effectiveTip)).toFixed(2));

    const addProductUnit = (product: QuickProductOption) => {
        const current = productQty[product.id] ?? 0;
        if (current >= product.available_stock) {
            toast.error(`Existencia máxima alcanzada para ${product.name}.`);
            return;
        }
        setProductQty((prev) => ({ ...prev, [product.id]: current + 1 }));
    };

    const removeProductUnit = (productId: number) => {
        const current = productQty[productId] ?? 0;
        if (current <= 0) return;
        setProductQty((prev) => ({ ...prev, [productId]: current - 1 }));
    };

    const submitCharge = (
        payments: Array<{ method: string; amount: number; reference?: string }>,
        leavePending = false,
    ) => {
        if (
            manualDiscountAmount > 0 &&
            discountReason === 'other' &&
            !discountNote.trim()
        ) {
            toast.error('Escribe una nota breve para el motivo "Otro".');
            return;
        }

        setSubmitting(true);
        const payload: Record<string, unknown> = {
            appointment_id: target.appointment_id ?? null,
            service_id: target.service_id ?? null,
            barber_id: target.barber_id ?? null,
            client_id: target.client_id ?? null,
            new_client_name: target.new_client_name ?? null,
            new_client_phone: target.new_client_phone ?? null,
            products: selectedProductsList.map((p) => ({
                product_id: p.id,
                quantity: p.qty,
            })),
            discount: activeDiscount
                ? {
                      type: activeDiscount.type,
                      value: activeDiscount.value,
                      reason_type: discountReason,
                      reason_note: discountNote.trim() || null,
                  }
                : null,
            coupon_code: appliedCoupon?.code ?? null,
            tip_amount: Math.max(0, effectiveTip),
            leave_pending: leavePending,
            payments,
        };

        router.post(submitUrl, payload as never, {
            preserveScroll: true,
            onFinish: () => setSubmitting(false),
            onSuccess: () => onClose(),
        });
    };

    const copyClabe = async () => {
        if (!config.bank_clabe) return;
        try {
            await navigator.clipboard.writeText(config.bank_clabe);
            toast.success('CLABE copiada.');
        } catch {
            toast.info(`CLABE: ${config.bank_clabe}`);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-4">
            <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[6px] border border-[#3d4452] bg-[#14171d] p-4 shadow-2xl sm:rounded-[4px] sm:p-5">
                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b border-[#262a34] pb-3">
                    <div>
                        <p className="font-mono text-[10px] tracking-widest text-[#f59e0b] uppercase">
                            Cobro rápido ·{' '}
                            {target.pricing_tier_label || 'Servicio'}
                        </p>
                        <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                            {target.service_name || 'Venta de productos'}
                        </h2>
                        <p className="text-xs text-[#9ba3af]">
                            Cliente: {target.client_label || 'Cliente de paso'}
                            {target.barber_name
                                ? ` · Barbero: ${target.barber_name}`
                                : ''}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-[2px] border border-[#262a34] p-1.5 text-[#9ba3af] hover:text-[#f9fafb]"
                        aria-label="Cerrar"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Price Breakdown */}
                <div className="mt-3 space-y-1.5 rounded-[4px] border border-[#262a34] bg-[#0e1013] p-3 text-xs">
                    {target.service_name && (
                        <div className="flex items-center justify-between">
                            <span className="text-[#e2e4e9]">
                                {target.service_name}
                            </span>
                            <span className="font-mono font-semibold text-[#f9fafb] tabular-nums">
                                ${servicePrice.toFixed(2)}
                            </span>
                        </div>
                    )}
                    {selectedProductsList.map((p) => (
                        <div
                            key={p.id}
                            className="flex items-center justify-between text-[#e2e4e9]"
                        >
                            <span>
                                {p.qty}x {p.name}
                            </span>
                            <span className="font-mono tabular-nums">
                                ${(p.price * p.qty).toFixed(2)}
                            </span>
                        </div>
                    ))}
                    {autoPromoDiscount > 0 && (
                        <div className="flex items-center justify-between text-emerald-400">
                            <span>Promoción automática</span>
                            <span className="font-mono tabular-nums">
                                -${autoPromoDiscount.toFixed(2)}
                            </span>
                        </div>
                    )}
                    {manualDiscountAmount > 0 && (
                        <div className="flex items-center justify-between text-amber-300">
                            <span>Descuento ({activeDiscount?.label})</span>
                            <span className="font-mono tabular-nums">
                                -${manualDiscountAmount.toFixed(2)}
                            </span>
                        </div>
                    )}
                    {effectiveTip > 0 && (
                        <div className="flex items-center justify-between text-[#9ba3af]">
                            <span>Propina para el barbero</span>
                            <span className="font-mono tabular-nums">
                                +${effectiveTip.toFixed(2)}
                            </span>
                        </div>
                    )}
                    <div className="flex items-center justify-between border-t border-[#262a34] pt-2 text-sm font-bold text-[#f9fafb]">
                        <span>Total a cobrar</span>
                        <span className="font-mono text-lg text-[#f59e0b] tabular-nums">
                            ${grandTotal.toFixed(2)}
                        </span>
                    </div>
                </div>

                {/* Action toggles: + Producto & Descuento */}
                <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={() => setShowProducts((v) => !v)}
                        className={`flex items-center justify-center gap-1.5 rounded-[2px] border py-2 text-xs font-semibold transition-colors ${
                            showProducts || selectedProductsList.length > 0
                                ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f59e0b]'
                                : 'border-[#3d4452] bg-[#1a1e26] text-[#e2e4e9]'
                        }`}
                    >
                        <ShoppingBag className="h-4 w-4" />+ Producto
                        {selectedProductsList.length > 0 &&
                            ` (${selectedProductsList.reduce((a, p) => a + p.qty, 0)})`}
                    </button>
                    <button
                        type="button"
                        onClick={() => setShowDiscount((v) => !v)}
                        className={`flex items-center justify-center gap-1.5 rounded-[2px] border py-2 text-xs font-semibold transition-colors ${
                            showDiscount || manualDiscountAmount > 0
                                ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f59e0b]'
                                : 'border-[#3d4452] bg-[#1a1e26] text-[#e2e4e9]'
                        }`}
                    >
                        <Percent className="h-4 w-4" />
                        Descuento
                    </button>
                </div>

                {/* Product Grid */}
                {showProducts && (
                    <div className="mt-3 space-y-2 rounded-[4px] border border-[#262a34] bg-[#0e1013] p-3">
                        <p className="font-mono text-[10px] tracking-wider text-[#9ba3af] uppercase">
                            Productos disponibles (toca para sumar)
                        </p>
                        {config.products.length === 0 ? (
                            <p className="py-2 text-xs text-[#717b8f]">
                                Sin productos activos con existencia disponible.
                            </p>
                        ) : (
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                {config.products.map((p) => {
                                    const qty = productQty[p.id] ?? 0;
                                    return (
                                        <div
                                            key={p.id}
                                            className={`relative flex flex-col justify-between rounded-[4px] border p-2 transition-colors ${
                                                qty > 0
                                                    ? 'border-[#f59e0b] bg-[#1a1e26]'
                                                    : 'border-[#262a34] bg-[#14171d]'
                                            }`}
                                        >
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    addProductUnit(p)
                                                }
                                                className="text-left"
                                            >
                                                <div className="relative mb-1.5 aspect-square w-full overflow-hidden rounded-[2px] bg-[#0e1013]">
                                                    {p.photo_path ? (
                                                        <img
                                                            src={p.photo_path}
                                                            alt={p.name}
                                                            className="h-full w-full object-cover"
                                                        />
                                                    ) : (
                                                        <div className="flex h-full w-full items-center justify-center text-[#717b8f]">
                                                            <ShoppingBag className="h-6 w-6" />
                                                        </div>
                                                    )}
                                                    {qty > 0 && (
                                                        <span className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#f59e0b] font-mono text-xs font-bold text-[#0e1013] shadow">
                                                            {qty}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="truncate text-xs font-semibold text-[#f9fafb]">
                                                    {p.name}
                                                </p>
                                                <p className="font-mono text-[11px] text-[#f59e0b]">
                                                    ${p.price.toFixed(2)} ·
                                                    Stock: {p.available_stock}
                                                </p>
                                            </button>
                                            {qty > 0 && (
                                                <div className="mt-1.5 flex items-center justify-between border-t border-[#262a34] pt-1">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            removeProductUnit(
                                                                p.id,
                                                            )
                                                        }
                                                        className="rounded-[2px] bg-[#0e1013] p-1 text-[#e2e4e9]"
                                                    >
                                                        <Minus className="h-3 w-3" />
                                                    </button>
                                                    <span className="font-mono text-xs font-bold">
                                                        {qty}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            addProductUnit(p)
                                                        }
                                                        className="rounded-[2px] bg-[#0e1013] p-1 text-[#f59e0b]"
                                                    >
                                                        <Plus className="h-3 w-3" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* Discount Section */}
                {showDiscount && (
                    <div className="mt-3 space-y-2.5 rounded-[4px] border border-[#262a34] bg-[#0e1013] p-3">
                        {/* Coupon code input */}
                        <div className="space-y-1.5 border-b border-[#262a34] pb-2.5">
                            <p className="font-mono text-[10px] tracking-wider text-[#9ba3af] uppercase">
                                Cupón promocional
                            </p>
                            <div className="flex gap-1.5">
                                <input
                                    type="text"
                                    placeholder="Código de cupón"
                                    value={couponInput}
                                    onChange={(e) =>
                                        setCouponInput(
                                            e.target.value.toUpperCase(),
                                        )
                                    }
                                    className="flex-1 rounded-[2px] border border-[#262a34] bg-[#14171d] px-2.5 py-1.5 font-mono text-xs text-[#f9fafb] uppercase"
                                />
                                <button
                                    type="button"
                                    disabled={
                                        validatingCoupon ||
                                        couponInput.trim() === ''
                                    }
                                    onClick={async () => {
                                        const lines = [
                                            ...(target.service_id
                                                ? [
                                                      {
                                                          service_id:
                                                              target.service_id,
                                                          quantity: 1,
                                                          unit_price:
                                                              servicePrice,
                                                      },
                                                  ]
                                                : []),
                                            ...selectedProductsList.map(
                                                (p) => ({
                                                    product_id: p.id,
                                                    quantity: p.qty,
                                                    unit_price: p.price,
                                                }),
                                            ),
                                        ];
                                        if (lines.length === 0) return;
                                        setValidatingCoupon(true);
                                        try {
                                            const xsrf = document.cookie.match(
                                                /(?:^|;\s*)XSRF-TOKEN=([^;]+)/,
                                            );
                                            const res = await fetch(
                                                '/cobros/validar-cupon',
                                                {
                                                    method: 'POST',
                                                    headers: {
                                                        'Content-Type':
                                                            'application/json',
                                                        Accept: 'application/json',
                                                        'X-XSRF-TOKEN': xsrf
                                                            ? decodeURIComponent(
                                                                  xsrf[1],
                                                              )
                                                            : '',
                                                    },
                                                    body: JSON.stringify({
                                                        coupon_code:
                                                            couponInput.trim(),
                                                        lines,
                                                    }),
                                                },
                                            );
                                            const data = await res.json();
                                            if (!res.ok || !data.valid) {
                                                toast.error(
                                                    data.message ||
                                                        'Cupón no válido.',
                                                );
                                                return;
                                            }
                                            setAppliedCoupon({
                                                code: data.promotion
                                                    .coupon_code,
                                                name: data.promotion.name,
                                                discount_amount:
                                                    data.discount_amount,
                                            });
                                            toast.success(data.message);
                                        } finally {
                                            setValidatingCoupon(false);
                                        }
                                    }}
                                    className="rounded-[2px] bg-[#f59e0b] px-3 py-1.5 text-xs font-bold text-[#0e1013] disabled:opacity-50"
                                >
                                    Aplicar
                                </button>
                                {appliedCoupon && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setAppliedCoupon(null);
                                            setCouponInput('');
                                        }}
                                        className="rounded-[2px] border border-red-500/40 px-2 py-1 text-[11px] text-red-300"
                                    >
                                        Quitar
                                    </button>
                                )}
                            </div>
                            {appliedCoupon && (
                                <p className="font-mono text-[11px] text-emerald-400">
                                    Cupón {appliedCoupon.code} aplicado: -$
                                    {appliedCoupon.discount_amount.toFixed(2)}
                                </p>
                            )}
                        </div>

                        <div className="flex items-center justify-between">
                            <p className="font-mono text-[10px] tracking-wider text-[#9ba3af] uppercase">
                                Descuentos rápidos (tope sin autorización:{' '}
                                {config.barber_max_percent}%)
                            </p>
                            {activeDiscount && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedDiscount(null);
                                        setCustomDiscountPercent('');
                                    }}
                                    className="text-[11px] text-red-400 hover:underline"
                                >
                                    Quitar
                                </button>
                            )}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                            {config.quick_discounts.map((opt) => {
                                const active =
                                    selectedDiscount?.label === opt.label;
                                return (
                                    <button
                                        key={opt.label}
                                        type="button"
                                        onClick={() => {
                                            setSelectedDiscount(
                                                active ? null : opt,
                                            );
                                            setCustomDiscountPercent('');
                                        }}
                                        className={`rounded-[2px] border px-3 py-1.5 font-mono text-xs font-bold ${
                                            active
                                                ? 'border-[#f59e0b] bg-[#f59e0b] text-[#0e1013]'
                                                : 'border-[#3d4452] bg-[#14171d] text-[#e2e4e9]'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                );
                            })}
                            <input
                                type="number"
                                min="0"
                                max="100"
                                placeholder="% otro"
                                value={customDiscountPercent}
                                onChange={(e) => {
                                    setCustomDiscountPercent(e.target.value);
                                    setSelectedDiscount(null);
                                }}
                                className="w-20 rounded-[2px] border border-[#262a34] bg-[#14171d] px-2 py-1 font-mono text-xs text-[#f9fafb]"
                            />
                        </div>

                        {activeDiscount && (
                            <div className="space-y-2 pt-1">
                                <p className="text-[11px] text-[#9ba3af]">
                                    Motivo:
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                    {config.discount_reasons.map((r) => (
                                        <button
                                            key={r.value}
                                            type="button"
                                            onClick={() =>
                                                setDiscountReason(r.value)
                                            }
                                            className={`rounded-[2px] border px-2.5 py-1 text-[11px] font-semibold ${
                                                discountReason === r.value
                                                    ? 'border-[#f59e0b] bg-[#f59e0b]/20 text-[#f59e0b]'
                                                    : 'border-[#262a34] bg-[#14171d] text-[#9ba3af]'
                                            }`}
                                        >
                                            {r.label}
                                        </button>
                                    ))}
                                </div>
                                {discountReason === 'other' && (
                                    <input
                                        type="text"
                                        placeholder="Nota breve obligatoria..."
                                        value={discountNote}
                                        onChange={(e) =>
                                            setDiscountNote(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#14171d] px-2.5 py-1.5 text-xs text-[#f9fafb]"
                                    />
                                )}

                                {exceedsCap && (
                                    <div className="flex items-start gap-2 rounded-[2px] border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#f59e0b]" />
                                        <span>
                                            Este descuento (
                                            {effectivePercent.toFixed(0)}%)
                                            supera tu tope de{' '}
                                            {config.barber_max_percent}%. El
                                            cobro quedará{' '}
                                            <strong>
                                                pendiente de autorización del
                                                administrador
                                            </strong>
                                            .
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* Tip Selector */}
                <div className="mt-3 space-y-1.5">
                    <p className="font-mono text-[10px] tracking-wider text-[#9ba3af] uppercase">
                        Propina (opcional)
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                        {[
                            { label: 'Sin propina', val: 0 },
                            { label: '+$20', val: 20 },
                            { label: '+$50', val: 50 },
                        ].map((t) => {
                            const active =
                                !showCustomTip && tipAmount === t.val;
                            return (
                                <button
                                    key={t.label}
                                    type="button"
                                    onClick={() => {
                                        setShowCustomTip(false);
                                        setTipAmount(t.val);
                                    }}
                                    className={`rounded-[2px] border py-1.5 font-mono text-[11px] font-semibold ${
                                        active
                                            ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f59e0b]'
                                            : 'border-[#262a34] bg-[#0e1013] text-[#9ba3af]'
                                    }`}
                                >
                                    {t.label}
                                </button>
                            );
                        })}
                        <button
                            type="button"
                            onClick={() => setShowCustomTip(true)}
                            className={`rounded-[2px] border py-1.5 font-mono text-[11px] font-semibold ${
                                showCustomTip
                                    ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f59e0b]'
                                    : 'border-[#262a34] bg-[#0e1013] text-[#9ba3af]'
                            }`}
                        >
                            Otro
                        </button>
                    </div>
                    {showCustomTip && (
                        <input
                            type="number"
                            min="0"
                            step="1"
                            placeholder="Monto de propina ($)"
                            value={customTip}
                            onChange={(e) => setCustomTip(e.target.value)}
                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-1.5 font-mono text-xs text-[#f9fafb]"
                        />
                    )}
                </div>

                {/* Payment Actions */}
                <div className="mt-4 space-y-2.5 border-t border-[#262a34] pt-4">
                    {exceedsCap ? (
                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => submitCharge([], false)}
                            className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#f59e0b] py-3.5 text-sm font-bold text-[#0e1013] hover:bg-[#d97706] disabled:opacity-50"
                        >
                            <AlertTriangle className="h-4 w-4" />
                            Enviar a autorización del administrador
                        </button>
                    ) : paymentStep === 'choose' ? (
                        <>
                            <div className="grid grid-cols-2 gap-2.5">
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() =>
                                        submitCharge([
                                            { method: 'cash', amount: total },
                                        ])
                                    }
                                    className="flex items-center justify-center gap-2 rounded-[4px] bg-emerald-500 py-4 text-sm font-bold text-[#0e1013] shadow hover:bg-emerald-400 disabled:opacity-50"
                                >
                                    <Banknote className="h-5 w-5" />
                                    Efectivo
                                </button>
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => setPaymentStep('transfer')}
                                    className="flex items-center justify-center gap-2 rounded-[4px] bg-[#f59e0b] py-4 text-sm font-bold text-[#0e1013] shadow hover:bg-[#d97706] disabled:opacity-50"
                                >
                                    <Landmark className="h-5 w-5" />
                                    Transferencia
                                </button>
                            </div>

                            <div className="flex items-center justify-between pt-1">
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => submitCharge([], true)}
                                    className="text-xs text-[#9ba3af] underline-offset-2 hover:text-[#f9fafb] hover:underline"
                                >
                                    Dejar pendiente
                                </button>
                                {isAdmin && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSplitCash(String(total));
                                            setSplitTransfer('0');
                                            setPaymentStep('split');
                                        }}
                                        className="text-xs font-semibold text-[#f59e0b] hover:underline"
                                    >
                                        Pago dividido (Efectivo + Transf.)
                                    </button>
                                )}
                            </div>
                        </>
                    ) : paymentStep === 'transfer' ? (
                        <div className="space-y-3 rounded-[4px] border border-[#f59e0b]/40 bg-[#0e1013] p-3.5">
                            <div className="flex items-center justify-between">
                                <p className="font-mono text-xs font-bold text-[#f59e0b]">
                                    Datos para transferencia
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setPaymentStep('choose')}
                                    className="text-xs text-[#9ba3af] hover:text-[#f9fafb]"
                                >
                                    Volver
                                </button>
                            </div>

                            {config.bank_clabe ? (
                                <div className="flex items-center justify-between rounded-[2px] border border-[#262a34] bg-[#14171d] px-3 py-2">
                                    <div>
                                        <p className="text-[10px] text-[#9ba3af]">
                                            CLABE interbancaria
                                        </p>
                                        <p className="font-mono text-sm font-bold text-[#f9fafb]">
                                            {config.bank_clabe}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={copyClabe}
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-xs font-semibold text-[#f59e0b]"
                                    >
                                        <Copy className="h-3.5 w-3.5" />
                                        Copiar
                                    </button>
                                </div>
                            ) : (
                                <p className="text-xs text-[#9ba3af]">
                                    No hay CLABE configurada aún en Ajustes.
                                </p>
                            )}

                            {config.bank_qr_path ? (
                                <div className="flex justify-center rounded-[2px] bg-white p-3">
                                    <img
                                        src={config.bank_qr_path}
                                        alt="QR de transferencia"
                                        className="max-h-44 object-contain"
                                    />
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 text-[11px] text-[#717b8f]">
                                    <QrCode className="h-4 w-4" />
                                    Sin código QR configurado.
                                </div>
                            )}

                            <input
                                type="text"
                                placeholder="Referencia / folio (opcional)"
                                value={transferReference}
                                onChange={(e) =>
                                    setTransferReference(e.target.value)
                                }
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#14171d] px-3 py-2 text-xs text-[#f9fafb]"
                            />

                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() =>
                                    submitCharge([
                                        {
                                            method: 'transfer',
                                            amount: total,
                                            reference:
                                                transferReference.trim() ||
                                                undefined,
                                        },
                                    ])
                                }
                                className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#f59e0b] py-3 text-sm font-bold text-[#0e1013] hover:bg-[#d97706] disabled:opacity-50"
                            >
                                <Check className="h-4 w-4" />
                                Confirmar cobro por transferencia ($
                                {grandTotal.toFixed(2)})
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-3 rounded-[4px] border border-[#3d4452] bg-[#0e1013] p-3.5">
                            <div className="flex items-center justify-between">
                                <p className="font-mono text-xs font-bold text-[#f59e0b]">
                                    Pago dividido (Total servicio/prod: $
                                    {total.toFixed(2)})
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setPaymentStep('choose')}
                                    className="text-xs text-[#9ba3af]"
                                >
                                    Volver
                                </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                    <label className="text-[11px] text-[#9ba3af]">
                                        Efectivo ($)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={splitCash}
                                        onChange={(e) =>
                                            setSplitCash(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#14171d] px-2.5 py-1.5 font-mono text-xs text-[#f9fafb]"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[11px] text-[#9ba3af]">
                                        Transferencia ($)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={splitTransfer}
                                        onChange={(e) =>
                                            setSplitTransfer(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#14171d] px-2.5 py-1.5 font-mono text-xs text-[#f9fafb]"
                                    />
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() =>
                                    submitCharge([
                                        {
                                            method: 'cash',
                                            amount: Number(splitCash || 0),
                                        },
                                        {
                                            method: 'transfer',
                                            amount: Number(splitTransfer || 0),
                                        },
                                    ])
                                }
                                className="w-full rounded-[4px] bg-[#f59e0b] py-2.5 text-xs font-bold text-[#0e1013]"
                            >
                                Confirmar pago dividido
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
