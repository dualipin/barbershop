import { Head, router, useForm } from '@inertiajs/react';
import {
    Calculator,
    CheckCircle2,
    DollarSign,
    Edit3,
    History,
    Wallet,
    X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';

type SettlementRow = {
    barber_id: number;
    barber_name: string;
    commission_rate: number;
    period_services: number;
    period_commissions: number;
    period_tips: number;
    live_commissions: number;
    live_tips: number;
    live_advances: number;
    live_net: number;
    settlement: {
        id: number;
        status: string;
        status_label: string;
        commissions_total: number;
        tips_total: number;
        advances_deducted: number;
        calculated_amount: number;
        final_amount: number;
        adjustment_note: string | null;
        paid_at: string | null;
    } | null;
};

type HistoryItem = {
    id: number;
    barber_id: number;
    barber_name: string;
    date: string;
    commissions_total: number;
    tips_total: number;
    advances_deducted: number;
    calculated_amount: number;
    final_amount: number;
    adjustment_note: string | null;
    status: string;
    status_label: string;
    paid_by: string | null;
    paid_at: string | null;
};

type AdvanceItem = {
    id: number;
    barber_id: number;
    barber_name: string;
    amount: number;
    advance_date: string;
    notes: string | null;
    status: string;
    status_label: string;
    recorded_by: string;
};

type Props = {
    period: 'day' | 'week' | 'month';
    selectedDate: string;
    barberRows: SettlementRow[];
    history: HistoryItem[];
    advances: AdvanceItem[];
};

export default function AdminSettlements({
    period,
    selectedDate,
    barberRows,
    history,
    advances,
}: Props) {
    const [showHistory, setShowHistory] = useState(false);
    const [advanceBarber, setAdvanceBarber] = useState<SettlementRow | null>(
        null,
    );
    const [editingSettlement, setEditingSettlement] = useState<{
        id: number;
        barberName: string;
        calculated: number;
        finalAmount: number;
        note: string;
    } | null>(null);
    const [payingSettlement, setPayingSettlement] = useState<{
        id: number;
        barberName: string;
        finalAmount: number;
    } | null>(null);
    const [payMethod, setPayMethod] = useState<'cash' | 'transfer'>('cash');

    const advanceForm = useForm({
        barber_id: 0,
        amount: '',
        advance_date: selectedDate,
        notes: '',
        payment_method: 'cash',
    });

    const editForm = useForm({
        final_amount: '',
        adjustment_note: '',
    });

    const openAdvance = (row: SettlementRow) => {
        advanceForm.setData({
            barber_id: row.barber_id,
            amount: '',
            advance_date: selectedDate,
            notes: '',
            payment_method: 'cash',
        });
        setAdvanceBarber(row);
    };

    const submitAdvance = (e: FormEvent) => {
        e.preventDefault();
        advanceForm.post('/admin/liquidacion/adelantos', {
            onSuccess: () => setAdvanceBarber(null),
        });
    };

    const submitEdit = (e: FormEvent) => {
        e.preventDefault();
        if (!editingSettlement) return;
        editForm.patch(`/admin/liquidacion/${editingSettlement.id}/monto`, {
            onSuccess: () => setEditingSettlement(null),
        });
    };

    const submitPay = (e: FormEvent) => {
        e.preventDefault();
        if (!payingSettlement) return;
        router.post(
            `/admin/liquidacion/${payingSettlement.id}/pagar`,
            { payment_method: payMethod },
            { onSuccess: () => setPayingSettlement(null) },
        );
    };

    return (
        <>
            <Head title="Liquidación diaria — Administrador" />

            <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Liquidación de barberos
                        </h1>
                        <p className="text-sm text-[#9ba3af]">
                            Comisiones sobre servicios cobrados + propinas -
                            adelantos pendientes.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex rounded-[2px] border border-[#262a34] bg-[#14171d] p-0.5">
                            {[
                                { id: 'day', label: 'Día' },
                                { id: 'week', label: 'Semana' },
                                { id: 'month', label: 'Mes' },
                            ].map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() =>
                                        router.get('/admin/liquidacion', {
                                            period: p.id,
                                            date: selectedDate,
                                        })
                                    }
                                    className={`rounded-[2px] px-3 py-1 text-xs font-semibold ${
                                        period === p.id
                                            ? 'bg-[#f59e0b] text-[#0e1013]'
                                            : 'text-[#9ba3af]'
                                    }`}
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>
                        <input
                            type="date"
                            value={selectedDate}
                            onChange={(e) =>
                                router.get('/admin/liquidacion', {
                                    period,
                                    date: e.target.value,
                                })
                            }
                            className="rounded-[2px] border border-[#262a34] bg-[#14171d] px-3 py-1.5 font-mono text-xs text-[#f9fafb]"
                        />
                        <a
                            href={`/admin/liquidacion/exportar/pdf?period=${period}&date=${selectedDate}`}
                            className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                        >
                            Exportar PDF
                        </a>
                        <a
                            href={`/admin/liquidacion/exportar/xlsx?period=${period}&date=${selectedDate}`}
                            className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                        >
                            Exportar Excel
                        </a>
                        <button
                            type="button"
                            onClick={() => setShowHistory((v) => !v)}
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#e2e4e9]"
                        >
                            <History className="h-4 w-4 text-[#f59e0b]" />
                            Ver historial
                        </button>
                    </div>
                </div>

                {/* Barber Settlement Cards */}
                <div className="grid gap-4 lg:grid-cols-2">
                    {barberRows.map((row) => {
                        const s = row.settlement;
                        return (
                            <div
                                key={row.barber_id}
                                className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5"
                            >
                                <div className="flex items-start justify-between">
                                    <div>
                                        <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                            {row.barber_name}
                                        </h2>
                                        <p className="font-mono text-[11px] text-[#9ba3af]">
                                            Comisión: {row.commission_rate}% ·
                                            Periodo ({row.period_services}{' '}
                                            serv.): $
                                            {row.period_commissions.toFixed(2)}{' '}
                                            + Prop: $
                                            {row.period_tips.toFixed(2)}
                                        </p>
                                    </div>
                                    <span
                                        className={`rounded-[2px] px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                                            s?.status === 'paid'
                                                ? 'bg-emerald-500/20 text-emerald-300'
                                                : 'bg-amber-500/20 text-amber-300'
                                        }`}
                                    >
                                        {s ? s.status_label : 'Sin calcular'}
                                    </span>
                                </div>

                                <div className="grid grid-cols-4 gap-2 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-3 text-xs">
                                    <div>
                                        <p className="text-[10px] text-[#717b8f]">
                                            Comisiones
                                        </p>
                                        <p className="font-mono font-semibold text-[#f9fafb]">
                                            $
                                            {(
                                                s?.commissions_total ??
                                                row.live_commissions
                                            ).toFixed(2)}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-[#717b8f]">
                                            Propinas
                                        </p>
                                        <p className="font-mono font-semibold text-emerald-400">
                                            +$
                                            {(
                                                s?.tips_total ?? row.live_tips
                                            ).toFixed(2)}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-[#717b8f]">
                                            Adelantos
                                        </p>
                                        <p className="font-mono font-semibold text-red-400">
                                            -$
                                            {(
                                                s?.advances_deducted ??
                                                row.live_advances
                                            ).toFixed(2)}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-[#717b8f]">
                                            A liquidar
                                        </p>
                                        <p className="font-mono font-bold text-[#f59e0b]">
                                            $
                                            {(
                                                s?.final_amount ?? row.live_net
                                            ).toFixed(2)}
                                        </p>
                                    </div>
                                </div>

                                {s &&
                                    s.final_amount !== s.calculated_amount && (
                                        <p className="text-[11px] text-[#9ba3af]">
                                            Calculado original: $
                                            {s.calculated_amount.toFixed(2)} ·
                                            Ajustado a: $
                                            {s.final_amount.toFixed(2)}
                                            {s.adjustment_note
                                                ? ` (${s.adjustment_note})`
                                                : ''}
                                        </p>
                                    )}

                                <div className="flex flex-wrap gap-2 pt-1">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.post(
                                                '/admin/liquidacion/calcular',
                                                {
                                                    barber_id: row.barber_id,
                                                    date: selectedDate,
                                                },
                                            )
                                        }
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                                    >
                                        <Calculator className="h-3.5 w-3.5 text-[#f59e0b]" />
                                        Calcular
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => openAdvance(row)}
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                                    >
                                        <DollarSign className="h-3.5 w-3.5 text-[#f59e0b]" />
                                        Registrar adelanto
                                    </button>

                                    {s && s.status === 'pending' && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    editForm.setData({
                                                        final_amount: String(
                                                            s.final_amount,
                                                        ),
                                                        adjustment_note:
                                                            s.adjustment_note ??
                                                            '',
                                                    });
                                                    setEditingSettlement({
                                                        id: s.id,
                                                        barberName:
                                                            row.barber_name,
                                                        calculated:
                                                            s.calculated_amount,
                                                        finalAmount:
                                                            s.final_amount,
                                                        note:
                                                            s.adjustment_note ??
                                                            '',
                                                    });
                                                }}
                                                className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#e2e4e9]"
                                            >
                                                <Edit3 className="h-3.5 w-3.5" />
                                                Editar monto
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPayingSettlement({
                                                        id: s.id,
                                                        barberName:
                                                            row.barber_name,
                                                        finalAmount:
                                                            s.final_amount,
                                                    })
                                                }
                                                className="inline-flex items-center gap-1 rounded-[2px] bg-emerald-500 px-3 py-1.5 text-xs font-bold text-[#0e1013] hover:bg-emerald-400"
                                            >
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                Marcar pagado
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* History & Advances */}
                {(showHistory || advances.length > 0) && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                            <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                                <Wallet className="h-4 w-4 text-[#f59e0b]" />
                                Historial de liquidaciones
                            </h2>
                            {history.length === 0 ? (
                                <p className="text-xs text-[#717b8f]">
                                    Sin liquidaciones guardadas aún.
                                </p>
                            ) : (
                                <div className="divide-y divide-[#262a34] text-xs">
                                    {history.map((h) => (
                                        <div
                                            key={h.id}
                                            className="flex items-center justify-between py-2"
                                        >
                                            <div>
                                                <p className="font-semibold text-[#f9fafb]">
                                                    {h.barber_name} · {h.date}
                                                </p>
                                                <p className="text-[11px] text-[#9ba3af]">
                                                    {h.status_label} ·
                                                    Calculado: $
                                                    {h.calculated_amount.toFixed(
                                                        2,
                                                    )}
                                                </p>
                                            </div>
                                            <span className="font-mono font-bold text-[#f59e0b]">
                                                ${h.final_amount.toFixed(2)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                            <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                Adelantos recientes
                            </h2>
                            {advances.length === 0 ? (
                                <p className="text-xs text-[#717b8f]">
                                    Sin adelantos registrados.
                                </p>
                            ) : (
                                <div className="divide-y divide-[#262a34] text-xs">
                                    {advances.map((a) => (
                                        <div
                                            key={a.id}
                                            className="flex items-center justify-between py-2"
                                        >
                                            <div>
                                                <p className="font-semibold text-[#f9fafb]">
                                                    {a.barber_name} ·{' '}
                                                    {a.advance_date}
                                                </p>
                                                <p className="text-[11px] text-[#9ba3af]">
                                                    {a.status_label}
                                                    {a.notes
                                                        ? ` · ${a.notes}`
                                                        : ''}
                                                </p>
                                            </div>
                                            <span className="font-mono font-bold text-red-400">
                                                ${a.amount.toFixed(2)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Modal: Record Advance */}
            {advanceBarber && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <form
                        onSubmit={submitAdvance}
                        className="w-full max-w-sm space-y-3.5 rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5"
                    >
                        <div className="flex items-center justify-between">
                            <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                Adelanto — {advanceBarber.barber_name}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setAdvanceBarber(null)}
                            >
                                <X className="h-5 w-5 text-[#9ba3af]" />
                            </button>
                        </div>
                        <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            required
                            placeholder="Monto ($)"
                            value={advanceForm.data.amount}
                            onChange={(e) =>
                                advanceForm.setData('amount', e.target.value)
                            }
                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 font-mono text-sm text-[#f9fafb]"
                        />
                        <div className="grid grid-cols-2 gap-2">
                            <input
                                type="date"
                                required
                                value={advanceForm.data.advance_date}
                                onChange={(e) =>
                                    advanceForm.setData(
                                        'advance_date',
                                        e.target.value,
                                    )
                                }
                                className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-2 font-mono text-xs text-[#f9fafb]"
                            />
                            <select
                                value={advanceForm.data.payment_method}
                                onChange={(e) =>
                                    advanceForm.setData(
                                        'payment_method',
                                        e.target.value,
                                    )
                                }
                                className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-2 text-xs text-[#e2e4e9]"
                            >
                                <option value="cash">Efectivo</option>
                                <option value="transfer">Transferencia</option>
                            </select>
                        </div>
                        <input
                            type="text"
                            placeholder="Comentario (opcional)"
                            value={advanceForm.data.notes}
                            onChange={(e) =>
                                advanceForm.setData('notes', e.target.value)
                            }
                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                        />
                        <button
                            type="submit"
                            disabled={advanceForm.processing}
                            className="w-full rounded-[2px] bg-[#f59e0b] py-2.5 text-xs font-bold text-[#0e1013]"
                        >
                            Guardar adelanto y registrar salida en caja
                        </button>
                    </form>
                </div>
            )}

            {/* Modal: Adjust Amount */}
            {editingSettlement && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <form
                        onSubmit={submitEdit}
                        className="w-full max-w-sm space-y-3.5 rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5"
                    >
                        <div className="flex items-center justify-between">
                            <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                Editar monto — {editingSettlement.barberName}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setEditingSettlement(null)}
                            >
                                <X className="h-5 w-5 text-[#9ba3af]" />
                            </button>
                        </div>
                        <p className="font-mono text-xs text-[#9ba3af]">
                            Calculado original: $
                            {editingSettlement.calculated.toFixed(2)}
                        </p>
                        <input
                            type="number"
                            step="0.01"
                            required
                            value={editForm.data.final_amount}
                            onChange={(e) =>
                                editForm.setData('final_amount', e.target.value)
                            }
                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 font-mono text-sm text-[#f9fafb]"
                        />
                        <input
                            type="text"
                            placeholder="Motivo del ajuste"
                            value={editForm.data.adjustment_note}
                            onChange={(e) =>
                                editForm.setData(
                                    'adjustment_note',
                                    e.target.value,
                                )
                            }
                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                        />
                        <button
                            type="submit"
                            disabled={editForm.processing}
                            className="w-full rounded-[2px] bg-[#f59e0b] py-2.5 text-xs font-bold text-[#0e1013]"
                        >
                            Guardar ajuste
                        </button>
                    </form>
                </div>
            )}

            {/* Modal: Mark Paid */}
            {payingSettlement && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <form
                        onSubmit={submitPay}
                        className="w-full max-w-sm space-y-3.5 rounded-[4px] border border-[#3d4452] bg-[#14171d] p-5"
                    >
                        <div className="flex items-center justify-between">
                            <h2 className="font-display text-base font-bold text-[#f9fafb]">
                                Pagar liquidación —{' '}
                                {payingSettlement.barberName}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setPayingSettlement(null)}
                            >
                                <X className="h-5 w-5 text-[#9ba3af]" />
                            </button>
                        </div>
                        <p className="font-mono text-xl font-bold text-[#f59e0b]">
                            ${payingSettlement.finalAmount.toFixed(2)}
                        </p>
                        <select
                            value={payMethod}
                            onChange={(e) =>
                                setPayMethod(
                                    e.target.value as 'cash' | 'transfer',
                                )
                            }
                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                        >
                            <option value="cash">Efectivo (salida caja)</option>
                            <option value="transfer">Transferencia</option>
                        </select>
                        <button
                            type="submit"
                            className="w-full rounded-[2px] bg-emerald-500 py-2.5 text-xs font-bold text-[#0e1013]"
                        >
                            Confirmar pago y notificar al barbero
                        </button>
                    </form>
                </div>
            )}
        </>
    );
}
