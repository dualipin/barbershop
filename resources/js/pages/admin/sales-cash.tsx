import { Head, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Check,
    CreditCard,
    Lock,
    Percent,
    Printer,
    Receipt,
    ShoppingBag,
    Truck,
    Unlock,
    X,
    XCircle,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';

type SaleRecord = {
    id: number;
    receipt_number: string;
    client_name: string;
    barber_name: string;
    status: string;
    status_label: string;
    subtotal: number;
    discount_total: number;
    tip_amount: number;
    total: number;
    paid_at: string | null;
    created_at: string | null;
    items: Array<{
        name: string;
        type: string;
        quantity: number;
        unit_price: number;
        discount_amount: number;
        line_total: number;
    }>;
    payments: Array<{
        method: string;
        method_label: string;
        amount: number;
        reference: string | null;
    }>;
    pending_discount_note?: string | null;
    discount_reason_note?: string | null;
};

type WebOrderRecord = {
    id: number;
    order_number: string;
    client_name: string;
    client_phone: string | null;
    status: string;
    status_label: string;
    delivery_type: string;
    delivery_type_label: string;
    shipping_zone_name: string | null;
    shipping_address: string | null;
    payment_option: string;
    payment_option_label: string;
    payment_method: string | null;
    transfer_receipt_path: string | null;
    receipt_validated_at: string | null;
    subtotal: number;
    shipping_cost: number;
    total: number;
    expires_at: string | null;
    paid_at: string | null;
    delivered_at: string | null;
    cancelled_at: string | null;
    cancellation_reason: string | null;
    created_at: string | null;
    items: Array<{
        product_name: string;
        quantity: number;
        unit_price: number;
        subtotal: number;
    }>;
};

type Props = {
    initialTab: string;
    openRegister: {
        id: number;
        opened_at: string;
        opened_by: string;
        opening_balance: number;
        status: string;
    } | null;
    viewingRegister: {
        id: number;
        status: string;
        opened_at: string;
        closed_at: string | null;
    } | null;
    summary: {
        opening_balance: number;
        sales_cash: number;
        sales_transfer: number;
        gross_sales: number;
        services_total: number;
        products_total: number;
        tips_total: number;
        expenses_total: number;
        advances_total: number;
        settlements_total: number;
        refunds_total: number;
        expected_cash_balance: number;
        transfer_net: number;
        net_income: number;
        by_barber: Array<{
            barber_id: number | null;
            barber_name: string;
            services_count: number;
            services_total: number;
            products_total: number;
            tips_total: number;
            discounts_total: number;
            total: number;
        }>;
        discounts: Array<{
            id: number;
            receipt_number: string;
            barber_name: string;
            applied_by: string;
            client_name: string;
            original_amount: number;
            discount_amount: number;
            reason_label: string;
            reason_note: string | null;
            status: string;
            status_label: string;
            created_at: string | null;
        }>;
        movements: Array<{
            id: number;
            type_label: string;
            direction: string;
            payment_method_label: string;
            amount: number;
            category: string | null;
            description: string;
            user_name: string;
            occurred_at: string;
        }>;
    };
    salesHistory: SaleRecord[];
    pendingSales: SaleRecord[];
    discountAudit: Array<{
        id: number;
        receipt_number: string;
        barber_name: string;
        applied_by: string;
        approved_by: string | null;
        client_name: string;
        original_amount: number;
        discount_amount: number;
        reason_label: string;
        reason_note: string | null;
        status: string;
        status_label: string;
        created_at: string | null;
    }>;
    pastRegisters: Array<{
        id: number;
        opened_at: string;
        closed_at: string | null;
        opening_balance: number;
        expected_cash_balance: number;
        actual_cash_balance: number;
        difference: number;
        closed_by: string;
    }>;
    barbers: Array<{ id: number; name: string }>;
    webOrders?: WebOrderRecord[];
};

export default function AdminSalesCash({
    initialTab,
    openRegister,
    summary,
    salesHistory,
    pendingSales,
    discountAudit,
    pastRegisters,
    barbers,
    webOrders = [],
}: Props) {
    const [tab, setTab] = useState(initialTab || 'corte');
    const [receiptSale, setReceiptSale] = useState<SaleRecord | null>(null);
    const [payingSale, setPayingSale] = useState<SaleRecord | null>(null);
    const [payCash, setPayCash] = useState('');
    const [payTransfer, setPayTransfer] = useState('');
    const [orderStatusFilter, setOrderStatusFilter] = useState('all');
    const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(
        null,
    );
    const [deliveringOrder, setDeliveringOrder] =
        useState<WebOrderRecord | null>(null);
    const [deliveryPayMethod, setDeliveryPayMethod] = useState<
        'cash' | 'transfer'
    >('cash');

    const openForm = useForm({ opening_balance: '500', notes: '' });
    const expenseForm = useForm({
        amount: '',
        payment_method: 'cash',
        category: 'Insumos',
        description: '',
    });
    const tipForm = useForm({
        amount: '',
        payment_method: 'cash',
        barber_id: barbers[0]?.id ? String(barbers[0].id) : '',
        description: 'Propina directa en caja',
    });
    const closeForm = useForm({
        actual_cash_balance: String(summary.expected_cash_balance),
        notes: '',
    });

    const submitOpen = (e: FormEvent) => {
        e.preventDefault();
        openForm.post('/admin/caja/abrir');
    };

    const submitExpense = (e: FormEvent) => {
        e.preventDefault();
        expenseForm.post('/admin/caja/gastos', {
            onSuccess: () => expenseForm.reset('amount', 'description'),
        });
    };

    const submitTip = (e: FormEvent) => {
        e.preventDefault();
        tipForm.post('/admin/caja/propinas', {
            onSuccess: () => tipForm.reset('amount'),
        });
    };

    const submitClose = (e: FormEvent) => {
        e.preventDefault();
        closeForm.post('/admin/caja/cerrar');
    };

    const openPayModal = (s: SaleRecord) => {
        setPayCash(String(s.total));
        setPayTransfer('0');
        setPayingSale(s);
    };

    const submitPendingPayment = (e: FormEvent) => {
        e.preventDefault();
        if (!payingSale) return;
        const payments = [];
        if (
            Number(payCash) > 0 ||
            (Number(payCash) === 0 && Number(payTransfer) === 0)
        ) {
            payments.push({ method: 'cash', amount: Number(payCash || 0) });
        }
        if (Number(payTransfer) > 0) {
            payments.push({
                method: 'transfer',
                amount: Number(payTransfer || 0),
            });
        }
        const endpoint =
            payingSale.status === 'pending_discount_approval'
                ? `/admin/cobros/${payingSale.id}/aprobar-descuento`
                : `/admin/cobros/${payingSale.id}/cobrar`;
        router.post(
            endpoint,
            { payments },
            {
                onSuccess: () => setPayingSale(null),
            },
        );
    };

    return (
        <>
            <Head title="Ventas y caja — Administrador" />

            <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Ventas y caja diaria
                        </h1>
                        <p className="text-sm text-[#9ba3af]">
                            {openRegister
                                ? `Caja #${openRegister.id} abierta desde ${openRegister.opened_at} (Fondo: $${openRegister.opening_balance.toFixed(2)})`
                                : 'Caja cerrada actualmente. Los cobros de barberos se integrarán al abrir.'}
                        </p>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap gap-1.5 border-b border-[#262a34] pb-3">
                    {[
                        { id: 'corte', label: 'Corte y operación' },
                        {
                            id: 'pendientes',
                            label: `Pendientes (${pendingSales.length})`,
                        },
                        {
                            id: 'pedidos',
                            label: `Pedidos web (${webOrders.filter((o) => o.status === 'pending').length})`,
                        },
                        { id: 'ventas', label: 'Historial de ventas' },
                        { id: 'descuentos', label: 'Descuentos por barbero' },
                        { id: 'historial-cajas', label: 'Cierres anteriores' },
                    ].map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setTab(t.id)}
                            className={`rounded-[2px] border px-3.5 py-1.5 text-xs font-semibold ${
                                tab === t.id
                                    ? 'border-[#f59e0b] bg-[#f59e0b] text-[#0e1013]'
                                    : 'border-[#262a34] bg-[#14171d] text-[#9ba3af] hover:text-[#f9fafb]'
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {tab === 'corte' && (
                    <div className="space-y-6">
                        {/* Open or Close register */}
                        {!openRegister ? (
                            <form
                                onSubmit={submitOpen}
                                className="flex flex-col gap-3 rounded-[4px] border border-[#f59e0b]/40 bg-[#14171d] p-5 sm:flex-row sm:items-end"
                            >
                                <div className="flex-1 space-y-1">
                                    <label className="text-xs font-semibold text-[#f59e0b]">
                                        Fondo inicial para abrir caja ($)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        required
                                        value={openForm.data.opening_balance}
                                        onChange={(e) =>
                                            openForm.setData(
                                                'opening_balance',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 font-mono text-sm text-[#f9fafb]"
                                    />
                                </div>
                                <div className="flex-1 space-y-1">
                                    <label className="text-xs text-[#9ba3af]">
                                        Notas (opcional)
                                    </label>
                                    <input
                                        type="text"
                                        value={openForm.data.notes}
                                        onChange={(e) =>
                                            openForm.setData(
                                                'notes',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={openForm.processing}
                                    className="inline-flex items-center gap-2 rounded-[2px] bg-[#f59e0b] px-5 py-2.5 text-xs font-bold text-[#0e1013]"
                                >
                                    <Unlock className="h-4 w-4" />
                                    Abrir caja
                                </button>
                            </form>
                        ) : null}

                        {/* Summary Breakdown */}
                        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                                <p className="text-xs text-[#9ba3af]">
                                    Ventas Efectivo / Transf.
                                </p>
                                <p className="mt-1 font-mono text-lg font-bold text-[#f9fafb] tabular-nums">
                                    ${summary.sales_cash.toFixed(2)} / $
                                    {summary.sales_transfer.toFixed(2)}
                                </p>
                            </div>
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                                <p className="text-xs text-[#9ba3af]">
                                    Servicios vs Productos
                                </p>
                                <p className="mt-1 font-mono text-lg font-bold text-[#f9fafb] tabular-nums">
                                    ${summary.services_total.toFixed(2)} / $
                                    {summary.products_total.toFixed(2)}
                                </p>
                            </div>
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                                <p className="text-xs text-[#9ba3af]">
                                    Gastos / Adelantos / Liq.
                                </p>
                                <p className="mt-1 font-mono text-sm font-bold text-red-400 tabular-nums">
                                    -$
                                    {(
                                        summary.expenses_total +
                                        summary.advances_total +
                                        summary.settlements_total
                                    ).toFixed(2)}
                                </p>
                            </div>
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                                <p className="text-xs text-[#9ba3af]">
                                    Efectivo esperado en caja
                                </p>
                                <p className="mt-1 font-mono text-xl font-bold text-[#f59e0b] tabular-nums">
                                    ${summary.expected_cash_balance.toFixed(2)}
                                </p>
                            </div>
                        </div>

                        {/* By Barber Breakdown */}
                        <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                            <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                Desglose por barbero
                            </h2>
                            {summary.by_barber.length === 0 ? (
                                <p className="text-xs text-[#717b8f]">
                                    Sin ventas registradas en este corte.
                                </p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b border-[#262a34] text-[#9ba3af]">
                                                <th className="py-2">
                                                    Barbero
                                                </th>
                                                <th className="py-2">
                                                    Servicios
                                                </th>
                                                <th className="py-2">
                                                    Productos
                                                </th>
                                                <th className="py-2">
                                                    Propinas
                                                </th>
                                                <th className="py-2">
                                                    Descuentos
                                                </th>
                                                <th className="py-2 text-right">
                                                    Total vendido
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-[#262a34]">
                                            {summary.by_barber.map((b, i) => (
                                                <tr key={i}>
                                                    <td className="py-2 font-semibold text-[#f9fafb]">
                                                        {b.barber_name} (
                                                        {b.services_count})
                                                    </td>
                                                    <td className="py-2 font-mono">
                                                        $
                                                        {b.services_total.toFixed(
                                                            2,
                                                        )}
                                                    </td>
                                                    <td className="py-2 font-mono">
                                                        $
                                                        {b.products_total.toFixed(
                                                            2,
                                                        )}
                                                    </td>
                                                    <td className="py-2 font-mono text-emerald-400">
                                                        +$
                                                        {b.tips_total.toFixed(
                                                            2,
                                                        )}
                                                    </td>
                                                    <td className="py-2 font-mono text-amber-300">
                                                        -$
                                                        {b.discounts_total.toFixed(
                                                            2,
                                                        )}
                                                    </td>
                                                    <td className="py-2 text-right font-mono font-bold text-[#f59e0b]">
                                                        ${b.total.toFixed(2)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Expenses, Tips & Close */}
                        {openRegister && (
                            <div className="grid gap-4 lg:grid-cols-3">
                                <form
                                    onSubmit={submitExpense}
                                    className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                                >
                                    <h3 className="font-display text-sm font-bold text-[#f9fafb]">
                                        Registrar gasto operativo
                                    </h3>
                                    <div className="grid grid-cols-2 gap-2">
                                        <input
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            required
                                            placeholder="Monto ($)"
                                            value={expenseForm.data.amount}
                                            onChange={(e) =>
                                                expenseForm.setData(
                                                    'amount',
                                                    e.target.value,
                                                )
                                            }
                                            className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-1.5 font-mono text-xs text-[#f9fafb]"
                                        />
                                        <select
                                            value={
                                                expenseForm.data.payment_method
                                            }
                                            onChange={(e) =>
                                                expenseForm.setData(
                                                    'payment_method',
                                                    e.target.value,
                                                )
                                            }
                                            className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2 py-1.5 text-xs text-[#e2e4e9]"
                                        >
                                            <option value="cash">
                                                Efectivo
                                            </option>
                                            <option value="transfer">
                                                Transferencia
                                            </option>
                                        </select>
                                    </div>
                                    <input
                                        type="text"
                                        required
                                        placeholder="Categoría (ej. Insumos)"
                                        value={expenseForm.data.category}
                                        onChange={(e) =>
                                            expenseForm.setData(
                                                'category',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-1.5 text-xs text-[#f9fafb]"
                                    />
                                    <input
                                        type="text"
                                        required
                                        placeholder="Descripción"
                                        value={expenseForm.data.description}
                                        onChange={(e) =>
                                            expenseForm.setData(
                                                'description',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-1.5 text-xs text-[#f9fafb]"
                                    />
                                    <button
                                        type="submit"
                                        disabled={expenseForm.processing}
                                        className="w-full rounded-[2px] border border-[#3d4452] bg-[#1a1e26] py-2 text-xs font-bold text-[#f9fafb] hover:border-[#f59e0b]"
                                    >
                                        Guardar gasto
                                    </button>
                                </form>

                                <form
                                    onSubmit={submitTip}
                                    className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                                >
                                    <h3 className="font-display text-sm font-bold text-[#f9fafb]">
                                        Registrar propina
                                    </h3>
                                    <div className="grid grid-cols-2 gap-2">
                                        <input
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            required
                                            placeholder="Monto ($)"
                                            value={tipForm.data.amount}
                                            onChange={(e) =>
                                                tipForm.setData(
                                                    'amount',
                                                    e.target.value,
                                                )
                                            }
                                            className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-1.5 font-mono text-xs text-[#f9fafb]"
                                        />
                                        <select
                                            value={tipForm.data.barber_id}
                                            onChange={(e) =>
                                                tipForm.setData(
                                                    'barber_id',
                                                    e.target.value,
                                                )
                                            }
                                            className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2 py-1.5 text-xs text-[#e2e4e9]"
                                        >
                                            {barbers.map((b) => (
                                                <option key={b.id} value={b.id}>
                                                    {b.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <input
                                        type="text"
                                        required
                                        value={tipForm.data.description}
                                        onChange={(e) =>
                                            tipForm.setData(
                                                'description',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-1.5 text-xs text-[#f9fafb]"
                                    />
                                    <button
                                        type="submit"
                                        disabled={tipForm.processing}
                                        className="w-full rounded-[2px] border border-[#3d4452] bg-[#1a1e26] py-2 text-xs font-bold text-[#f9fafb] hover:border-[#f59e0b]"
                                    >
                                        Registrar propina
                                    </button>
                                </form>

                                <form
                                    onSubmit={submitClose}
                                    className="space-y-3 rounded-[4px] border border-[#f59e0b]/40 bg-[#14171d] p-4"
                                >
                                    <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#f9fafb]">
                                        <Lock className="h-4 w-4 text-[#f59e0b]" />
                                        Cerrar caja del día
                                    </h3>
                                    <div className="space-y-1">
                                        <label className="text-[11px] text-[#9ba3af]">
                                            Efectivo contado físicamente ($)
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            required
                                            value={
                                                closeForm.data
                                                    .actual_cash_balance
                                            }
                                            onChange={(e) =>
                                                closeForm.setData(
                                                    'actual_cash_balance',
                                                    e.target.value,
                                                )
                                            }
                                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-1.5 font-mono text-sm text-[#f9fafb]"
                                        />
                                    </div>
                                    <input
                                        type="text"
                                        placeholder="Observaciones del corte"
                                        value={closeForm.data.notes}
                                        onChange={(e) =>
                                            closeForm.setData(
                                                'notes',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-1.5 text-xs text-[#f9fafb]"
                                    />
                                    <button
                                        type="submit"
                                        disabled={closeForm.processing}
                                        className="w-full rounded-[2px] bg-[#f59e0b] py-2 text-xs font-bold text-[#0e1013]"
                                    >
                                        Ejecutar corte y cierre
                                    </button>
                                </form>
                            </div>
                        )}

                        {/* Movements Ledger */}
                        <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                            <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                Libro de movimientos de caja
                            </h2>
                            <div className="divide-y divide-[#262a34] text-xs">
                                {summary.movements.map((m) => (
                                    <div
                                        key={m.id}
                                        className="flex items-center justify-between py-2"
                                    >
                                        <div>
                                            <p className="font-semibold text-[#f9fafb]">
                                                {m.type_label} · {m.description}
                                            </p>
                                            <p className="text-[11px] text-[#9ba3af]">
                                                {m.payment_method_label} ·{' '}
                                                {m.user_name} · {m.occurred_at}
                                            </p>
                                        </div>
                                        <span
                                            className={`font-mono font-bold ${
                                                m.direction === 'in'
                                                    ? 'text-emerald-400'
                                                    : 'text-red-400'
                                            }`}
                                        >
                                            {m.direction === 'in' ? '+' : '-'}$
                                            {m.amount.toFixed(2)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {tab === 'pendientes' && (
                    <div className="space-y-3">
                        {pendingSales.length === 0 ? (
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center text-xs text-[#9ba3af]">
                                No hay cobros ni descuentos pendientes de
                                revisión.
                            </div>
                        ) : (
                            pendingSales.map((s) => (
                                <div
                                    key={s.id}
                                    className="flex flex-col gap-3 rounded-[4px] border border-amber-500/40 bg-[#14171d] p-4 sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div className="space-y-1 text-xs">
                                        <p className="font-mono font-bold text-[#f59e0b]">
                                            {s.receipt_number} ·{' '}
                                            {s.status_label}
                                        </p>
                                        <p className="text-sm font-bold text-[#f9fafb]">
                                            {s.client_name} · Barbero:{' '}
                                            {s.barber_name}
                                        </p>
                                        <p className="text-[#9ba3af]">
                                            {s.items
                                                .map(
                                                    (i) =>
                                                        `${i.quantity}x ${i.name}`,
                                                )
                                                .join(', ')}{' '}
                                            · Subtotal: ${s.subtotal.toFixed(2)}
                                            {s.discount_total > 0
                                                ? ` · Descuento: -$${s.discount_total.toFixed(2)}`
                                                : ''}
                                        </p>
                                        {s.discount_reason_note && (
                                            <p className="text-amber-300">
                                                Nota: {s.discount_reason_note}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="mr-2 font-mono text-lg font-bold text-[#f9fafb]">
                                            ${s.total.toFixed(2)}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => openPayModal(s)}
                                            className="inline-flex items-center gap-1 rounded-[2px] bg-[#f59e0b] px-3 py-1.5 text-xs font-bold text-[#0e1013]"
                                        >
                                            <Check className="h-3.5 w-3.5" />
                                            {s.status ===
                                            'pending_discount_approval'
                                                ? 'Autorizar y cobrar'
                                                : 'Cobrar'}
                                        </button>
                                        {s.status ===
                                            'pending_discount_approval' && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    router.post(
                                                        `/admin/cobros/${s.id}/rechazar-descuento`,
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 rounded-[2px] border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300"
                                            >
                                                <XCircle className="h-3.5 w-3.5" />
                                                Rechazar desc.
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {tab === 'ventas' && (
                    <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        {salesHistory.map((s) => (
                            <div
                                key={s.id}
                                className="flex flex-col gap-2 border-b border-[#262a34] pb-3 text-xs last:border-0 sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div>
                                    <p className="font-semibold text-[#f9fafb]">
                                        <span className="mr-2 font-mono text-[#f59e0b]">
                                            {s.receipt_number}
                                        </span>
                                        {s.client_name} · {s.barber_name}
                                    </p>
                                    <p className="text-[#9ba3af]">
                                        {s.items
                                            .map(
                                                (i) =>
                                                    `${i.quantity}x ${i.name}`,
                                            )
                                            .join(', ')}{' '}
                                        · {s.status_label} ·{' '}
                                        {s.paid_at || s.created_at}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="font-mono text-sm font-bold text-[#f9fafb]">
                                        ${s.total.toFixed(2)}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setReceiptSale(s)}
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-[11px] font-semibold text-[#e2e4e9]"
                                    >
                                        <Receipt className="h-3.5 w-3.5" />
                                        Comprobante
                                    </button>
                                    {s.status !== 'cancelled' && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const reason = window.prompt(
                                                    'Motivo de cancelación del ticket:',
                                                );
                                                if (reason) {
                                                    router.post(
                                                        `/admin/cobros/${s.id}/cancelar`,
                                                        { reason },
                                                    );
                                                }
                                            }}
                                            className="rounded-[2px] border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-300"
                                        >
                                            Cancelar
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {tab === 'descuentos' && (
                    <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                            <Percent className="h-4 w-4 text-[#f59e0b]" />
                            Registro inalterable de descuentos por barbero
                        </h2>
                        {discountAudit.length === 0 ? (
                            <p className="text-xs text-[#717b8f]">
                                Sin descuentos registrados.
                            </p>
                        ) : (
                            <div className="divide-y divide-[#262a34] text-xs">
                                {discountAudit.map((d) => (
                                    <div
                                        key={d.id}
                                        className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div>
                                            <p className="font-semibold text-[#f9fafb]">
                                                <span className="mr-2 font-mono text-[#f59e0b]">
                                                    {d.receipt_number}
                                                </span>
                                                {d.barber_name} ·{' '}
                                                {d.reason_label} (
                                                {d.status_label})
                                            </p>
                                            <p className="text-[#9ba3af]">
                                                Cliente: {d.client_name} ·{' '}
                                                {d.created_at}
                                                {d.reason_note
                                                    ? ` · Nota: ${d.reason_note}`
                                                    : ''}
                                            </p>
                                        </div>
                                        <div className="text-right font-mono">
                                            <p className="font-bold text-amber-300">
                                                -${d.discount_amount.toFixed(2)}
                                            </p>
                                            <p className="text-[10px] text-[#717b8f]">
                                                Orig: $
                                                {d.original_amount.toFixed(2)}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {tab === 'historial-cajas' && (
                    <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        {pastRegisters.length === 0 ? (
                            <p className="text-xs text-[#717b8f]">
                                Sin cierres anteriores registrados.
                            </p>
                        ) : (
                            <div className="divide-y divide-[#262a34] text-xs">
                                {pastRegisters.map((r) => (
                                    <div
                                        key={r.id}
                                        className="flex items-center justify-between py-2.5"
                                    >
                                        <div>
                                            <p className="font-semibold text-[#f9fafb]">
                                                Caja #{r.id} · {r.opened_at} –{' '}
                                                {r.closed_at}
                                            </p>
                                            <p className="text-[#9ba3af]">
                                                Cerró: {r.closed_by} · Fondo: $
                                                {r.opening_balance.toFixed(2)}
                                            </p>
                                        </div>
                                        <div className="text-right font-mono">
                                            <p className="font-bold text-[#f9fafb]">
                                                Contado: $
                                                {r.actual_cash_balance.toFixed(
                                                    2,
                                                )}
                                            </p>
                                            <p
                                                className={
                                                    r.difference === 0
                                                        ? 'text-emerald-400'
                                                        : 'text-[#f59e0b]'
                                                }
                                            >
                                                Dif: ${r.difference.toFixed(2)}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {tab === 'pedidos' && (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                Pedidos de tienda en línea
                            </h2>
                            <select
                                value={orderStatusFilter}
                                onChange={(e) =>
                                    setOrderStatusFilter(e.target.value)
                                }
                                className="rounded-[2px] border border-[#262a34] bg-[#14171d] px-3 py-1.5 text-xs text-[#f9fafb]"
                            >
                                <option value="all">Todos los estados</option>
                                <option value="pending">Pendiente</option>
                                <option value="paid">Pagado</option>
                                <option value="in_transit">En camino</option>
                                <option value="delivered">Entregado</option>
                                <option value="cancelled">Cancelado</option>
                            </select>
                        </div>

                        {webOrders.filter(
                            (o) =>
                                orderStatusFilter === 'all' ||
                                o.status === orderStatusFilter,
                        ).length === 0 ? (
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center text-sm text-[#9ba3af]">
                                No hay pedidos web con este filtro.
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {webOrders
                                    .filter(
                                        (o) =>
                                            orderStatusFilter === 'all' ||
                                            o.status === orderStatusFilter,
                                    )
                                    .map((order) => (
                                        <div
                                            key={order.id}
                                            className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <ShoppingBag className="h-4 w-4 text-[#f59e0b]" />
                                                        <span className="font-mono text-sm font-bold text-[#f9fafb]">
                                                            {order.order_number}
                                                        </span>
                                                        <span className="rounded-[2px] bg-[#f59e0b]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#f59e0b]">
                                                            {order.status_label}
                                                        </span>
                                                    </div>
                                                    <p className="mt-1 text-xs text-[#e2e4e9]">
                                                        {order.client_name}{' '}
                                                        {order.client_phone &&
                                                            `(${order.client_phone})`}{' '}
                                                        ·{' '}
                                                        {
                                                            order.delivery_type_label
                                                        }{' '}
                                                        {order.shipping_zone_name &&
                                                            `(${order.shipping_zone_name})`}
                                                    </p>
                                                    {order.shipping_address && (
                                                        <p className="text-xs text-[#9ba3af]">
                                                            Dirección:{' '}
                                                            {
                                                                order.shipping_address
                                                            }
                                                        </p>
                                                    )}
                                                    <p className="text-xs text-[#9ba3af]">
                                                        Pago:{' '}
                                                        {
                                                            order.payment_option_label
                                                        }{' '}
                                                        · Creado:{' '}
                                                        {order.created_at}
                                                    </p>
                                                </div>

                                                <div className="text-right font-mono">
                                                    <p className="text-base font-bold text-[#f59e0b]">
                                                        $
                                                        {order.total.toFixed(2)}{' '}
                                                        MXN
                                                    </p>
                                                    {order.shipping_cost >
                                                        0 && (
                                                        <p className="text-[10px] text-[#9ba3af]">
                                                            Incluye envío $
                                                            {order.shipping_cost.toFixed(
                                                                2,
                                                            )}
                                                        </p>
                                                    )}
                                                </div>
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
                                                            $
                                                            {it.subtotal.toFixed(
                                                                2,
                                                            )}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2">
                                                {order.transfer_receipt_path && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setPreviewReceiptUrl(
                                                                order.transfer_receipt_path,
                                                            )
                                                        }
                                                        className="rounded-[2px] border border-[#f59e0b]/50 bg-[#f59e0b]/10 px-3 py-1.5 text-xs font-semibold text-[#f59e0b]"
                                                    >
                                                        Ver comprobante
                                                    </button>
                                                )}

                                                {order.status === 'pending' && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            router.post(
                                                                `/admin/pedidos/${order.id}/pagado`,
                                                            )
                                                        }
                                                        className="inline-flex items-center gap-1 rounded-[2px] bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                                                    >
                                                        <Check className="h-3.5 w-3.5" />
                                                        Validar pago
                                                    </button>
                                                )}

                                                {order.delivery_type ===
                                                    'delivery' &&
                                                    (order.status ===
                                                        'pending' ||
                                                        order.status ===
                                                            'paid') && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                router.post(
                                                                    `/admin/pedidos/${order.id}/en-camino`,
                                                                )
                                                            }
                                                            className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#f9fafb]"
                                                        >
                                                            <Truck className="h-3.5 w-3.5 text-[#f59e0b]" />
                                                            En camino
                                                        </button>
                                                    )}

                                                {(order.status === 'pending' ||
                                                    order.status === 'paid' ||
                                                    order.status ===
                                                        'in_transit') && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (
                                                                order.payment_option ===
                                                                    'on_delivery' &&
                                                                !order.paid_at
                                                            ) {
                                                                setDeliveringOrder(
                                                                    order,
                                                                );
                                                            } else {
                                                                router.post(
                                                                    `/admin/pedidos/${order.id}/entregado`,
                                                                );
                                                            }
                                                        }}
                                                        className="inline-flex items-center gap-1 rounded-[2px] bg-[#f59e0b] px-3 py-1.5 text-xs font-bold text-[#0e1013]"
                                                    >
                                                        <Check className="h-3.5 w-3.5" />
                                                        Marcar entregado
                                                    </button>
                                                )}

                                                {(order.status === 'pending' ||
                                                    order.status === 'paid' ||
                                                    order.status ===
                                                        'in_transit') && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            router.post(
                                                                `/admin/pedidos/${order.id}/cancelar`,
                                                                {
                                                                    reason: 'Cancelado por el administrador',
                                                                },
                                                            )
                                                        }
                                                        className="inline-flex items-center gap-1 rounded-[2px] border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300"
                                                    >
                                                        <XCircle className="h-3.5 w-3.5" />
                                                        Cancelar
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {previewReceiptUrl && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
                    <div className="w-full max-w-lg rounded-[4px] border border-[#3d4452] bg-[#14171d] p-4">
                        <div className="mb-3 flex items-center justify-between">
                            <h3 className="font-display text-sm font-bold text-[#f9fafb]">
                                Comprobante de transferencia
                            </h3>
                            <button
                                type="button"
                                onClick={() => setPreviewReceiptUrl(null)}
                            >
                                <X className="h-5 w-5 text-[#9ba3af]" />
                            </button>
                        </div>
                        <img
                            src={previewReceiptUrl}
                            alt="Comprobante"
                            className="max-h-[75vh] w-full rounded-[2px] object-contain"
                        />
                    </div>
                </div>
            )}

            {deliveringOrder && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <div className="w-full max-w-sm space-y-4 rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5">
                        <div className="flex items-center justify-between">
                            <h3 className="font-display text-base font-bold text-[#f9fafb]">
                                Entregar {deliveringOrder.order_number}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setDeliveringOrder(null)}
                            >
                                <X className="h-5 w-5 text-[#9ba3af]" />
                            </button>
                        </div>
                        <p className="text-xs text-[#9ba3af]">
                            Selecciona cómo pagó el cliente al recibir ($
                            {deliveringOrder.total.toFixed(2)}):
                        </p>
                        <select
                            value={deliveryPayMethod}
                            onChange={(e) =>
                                setDeliveryPayMethod(
                                    e.target.value as 'cash' | 'transfer',
                                )
                            }
                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                        >
                            <option value="cash">Efectivo</option>
                            <option value="transfer">Transferencia</option>
                        </select>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeliveringOrder(null)}
                                className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs text-[#e2e4e9]"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    router.post(
                                        `/admin/pedidos/${deliveringOrder.id}/entregado`,
                                        { payment_method: deliveryPayMethod },
                                        {
                                            onSuccess: () =>
                                                setDeliveringOrder(null),
                                        },
                                    );
                                }}
                                className="rounded-[2px] bg-[#f59e0b] px-4 py-1.5 text-xs font-bold text-[#0e1013]"
                            >
                                Confirmar entrega
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Settle / Approve Payment Modal */}
            {payingSale && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <form
                        onSubmit={submitPendingPayment}
                        className="w-full max-w-sm space-y-3.5 rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5"
                    >
                        <div className="flex items-center justify-between">
                            <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                Cobrar {payingSale.receipt_number} ($
                                {payingSale.total.toFixed(2)})
                            </h2>
                            <button
                                type="button"
                                onClick={() => setPayingSale(null)}
                            >
                                <X className="h-5 w-5 text-[#9ba3af]" />
                            </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                                <label className="text-xs text-[#9ba3af]">
                                    Efectivo ($)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={payCash}
                                    onChange={(e) => setPayCash(e.target.value)}
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-2 font-mono text-xs text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs text-[#9ba3af]">
                                    Transferencia ($)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={payTransfer}
                                    onChange={(e) =>
                                        setPayTransfer(e.target.value)
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-2 font-mono text-xs text-[#f9fafb]"
                                />
                            </div>
                        </div>
                        <button
                            type="submit"
                            className="w-full rounded-[2px] bg-[#f59e0b] py-2.5 text-xs font-bold text-[#0e1013]"
                        >
                            Confirmar cobro
                        </button>
                    </form>
                </div>
            )}

            {/* Printable Receipt Modal */}
            {receiptSale && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <div className="w-full max-w-sm space-y-3 rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5 text-xs">
                        <div className="flex items-center justify-between border-b border-[#262a34] pb-2">
                            <h2 className="font-mono text-sm font-bold text-[#f59e0b]">
                                {receiptSale.receipt_number}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setReceiptSale(null)}
                            >
                                <X className="h-4 w-4 text-[#9ba3af]" />
                            </button>
                        </div>
                        <p className="text-[#e2e4e9]">
                            Cliente: <strong>{receiptSale.client_name}</strong>{' '}
                            · Barbero: {receiptSale.barber_name}
                        </p>
                        <div className="space-y-1 border-y border-[#262a34] py-2">
                            {receiptSale.items.map((item, idx) => (
                                <div key={idx} className="flex justify-between">
                                    <span>
                                        {item.quantity}x {item.name}
                                    </span>
                                    <span className="font-mono">
                                        ${item.line_total.toFixed(2)}
                                    </span>
                                </div>
                            ))}
                        </div>
                        <div className="space-y-1 font-mono">
                            <div className="flex justify-between text-[#9ba3af]">
                                <span>Subtotal</span>
                                <span>${receiptSale.subtotal.toFixed(2)}</span>
                            </div>
                            {receiptSale.discount_total > 0 && (
                                <div className="flex justify-between text-amber-300">
                                    <span>Descuento</span>
                                    <span>
                                        -$
                                        {receiptSale.discount_total.toFixed(2)}
                                    </span>
                                </div>
                            )}
                            {receiptSale.tip_amount > 0 && (
                                <div className="flex justify-between text-emerald-400">
                                    <span>Propina</span>
                                    <span>
                                        +${receiptSale.tip_amount.toFixed(2)}
                                    </span>
                                </div>
                            )}
                            <div className="flex justify-between text-sm font-bold text-[#f9fafb]">
                                <span>Total</span>
                                <span>${receiptSale.total.toFixed(2)}</span>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-[2px] bg-[#f59e0b] py-2 text-xs font-bold text-[#0e1013]"
                        >
                            <Printer className="h-4 w-4" />
                            Imprimir comprobante
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}
