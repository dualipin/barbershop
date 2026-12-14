import { Head, useForm } from '@inertiajs/react';
import { Lock, Unlock, Wallet } from 'lucide-react';
import type { FormEvent } from 'react';

type Props = {
    openRegister: {
        id: number;
        opened_at: string;
        opening_balance: number;
    } | null;
    summary: {
        opening_balance: number;
        sales_cash: number;
        sales_transfer: number;
        gross_sales: number;
        expenses_total: number;
        tips_total: number;
        expected_cash_balance: number;
        net_income: number;
        movements: Array<{
            id: number;
            type_label: string;
            direction: string;
            payment_method_label: string;
            amount: number;
            description: string;
            occurred_at: string;
        }>;
    };
};

export default function BarberCashRegister({ openRegister, summary }: Props) {
    const openForm = useForm({
        opening_balance: '500',
        notes: '',
    });

    const expenseForm = useForm({
        amount: '',
        payment_method: 'cash',
        category: 'Insumos',
        description: '',
    });

    const closeForm = useForm({
        actual_cash_balance: String(summary.expected_cash_balance),
        notes: '',
    });

    const handleOpen = (e: FormEvent) => {
        e.preventDefault();
        openForm.post('/barbero/caja/abrir');
    };

    const handleExpense = (e: FormEvent) => {
        e.preventDefault();
        expenseForm.post('/barbero/caja/gastos', {
            onSuccess: () => expenseForm.reset('amount', 'description'),
        });
    };

    const handleClose = (e: FormEvent) => {
        e.preventDefault();
        closeForm.post('/barbero/caja/cerrar');
    };

    return (
        <>
            <Head title="Operar caja — Barbero" />

            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="font-display text-lg font-bold text-[#f9fafb]">
                            Operación de caja
                        </h1>
                        <p className="text-xs text-[#9ba3af]">
                            Acceso autorizado con trazabilidad en Bitácora.
                        </p>
                    </div>
                    <Wallet className="h-5 w-5 text-[#f59e0b]" />
                </div>

                {!openRegister ? (
                    <form
                        onSubmit={handleOpen}
                        className="space-y-3 rounded-[4px] border border-[#f59e0b]/40 bg-[#14171d] p-4"
                    >
                        <div className="flex items-center gap-2 text-xs font-bold text-[#f59e0b]">
                            <Unlock className="h-4 w-4" />
                            Abrir caja del día
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs text-[#e2e4e9]">
                                Fondo inicial ($)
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
                        <button
                            type="submit"
                            disabled={openForm.processing}
                            className="w-full rounded-[4px] bg-[#f59e0b] py-3 text-xs font-bold text-[#0e1013]"
                        >
                            Abrir caja
                        </button>
                    </form>
                ) : (
                    <>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-3.5">
                                <p className="text-[11px] text-[#9ba3af]">
                                    Ingresos acumulados
                                </p>
                                <p className="mt-1 font-mono text-lg font-bold text-[#f9fafb]">
                                    ${summary.gross_sales.toFixed(2)}
                                </p>
                            </div>
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-3.5">
                                <p className="text-[11px] text-[#9ba3af]">
                                    Efectivo esperado
                                </p>
                                <p className="mt-1 font-mono text-lg font-bold text-[#f59e0b]">
                                    ${summary.expected_cash_balance.toFixed(2)}
                                </p>
                            </div>
                        </div>

                        <form
                            onSubmit={handleExpense}
                            className="space-y-2.5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                        >
                            <h2 className="font-display text-sm font-bold text-[#f9fafb]">
                                Registrar gasto operativo
                            </h2>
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
                                    className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 font-mono text-xs text-[#f9fafb]"
                                />
                                <select
                                    value={expenseForm.data.category}
                                    onChange={(e) =>
                                        expenseForm.setData(
                                            'category',
                                            e.target.value,
                                        )
                                    }
                                    className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 py-2 text-xs text-[#e2e4e9]"
                                >
                                    <option value="Insumos">Insumos</option>
                                    <option value="Limpieza">Limpieza</option>
                                    <option value="Servicios">Servicios</option>
                                    <option value="Otro">Otro</option>
                                </select>
                            </div>
                            <input
                                type="text"
                                required
                                placeholder="Descripción del gasto"
                                value={expenseForm.data.description}
                                onChange={(e) =>
                                    expenseForm.setData(
                                        'description',
                                        e.target.value,
                                    )
                                }
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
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
                            onSubmit={handleClose}
                            className="space-y-2.5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                        >
                            <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#f9fafb]">
                                <Lock className="h-4 w-4 text-[#f59e0b]" />
                                Cerrar caja
                            </h2>
                            <input
                                type="number"
                                min="0"
                                step="0.01"
                                required
                                placeholder="Efectivo contado ($)"
                                value={closeForm.data.actual_cash_balance}
                                onChange={(e) =>
                                    closeForm.setData(
                                        'actual_cash_balance',
                                        e.target.value,
                                    )
                                }
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 font-mono text-xs text-[#f9fafb]"
                            />
                            <button
                                type="submit"
                                disabled={closeForm.processing}
                                className="w-full rounded-[2px] bg-[#f59e0b] py-2.5 text-xs font-bold text-[#0e1013]"
                            >
                                Ejecutar cierre de caja
                            </button>
                        </form>
                    </>
                )}
            </div>
        </>
    );
}
