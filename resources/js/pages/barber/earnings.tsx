import { Head, router } from '@inertiajs/react';
import { CheckCircle2, Clock, DollarSign, Scissors } from 'lucide-react';

type PeriodSummary = {
    services_count: number;
    commissions: number;
    tips: number;
    advances: number;
    net: number;
};

type ServiceRecord = {
    id: number;
    receipt_number: string;
    service_name: string;
    pricing_tier: string;
    client_name: string;
    line_total: number;
    commission_amount: number;
    paid_at: string | null;
    settled: boolean;
};

type SettlementRecord = {
    id: number;
    date: string;
    commissions_total: number;
    tips_total: number;
    advances_deducted: number;
    calculated_amount: number;
    final_amount: number;
    adjustment_note: string | null;
    status: string;
    status_label: string;
    paid_at: string | null;
};

type AdvanceRecord = {
    id: number;
    amount: number;
    date: string;
    notes: string | null;
    status_label: string;
};

type Props = {
    commissionRate: number;
    filter: string;
    summaries: {
        today: PeriodSummary;
        week: PeriodSummary;
        month: PeriodSummary;
    };
    services: ServiceRecord[];
    settlements: SettlementRecord[];
    advances: AdvanceRecord[];
};

export default function BarberEarnings({
    commissionRate,
    filter,
    summaries,
    services,
    settlements,
    advances,
}: Props) {
    const cards = [
        { key: 'today', label: 'Hoy', data: summaries.today },
        { key: 'week', label: 'Esta semana', data: summaries.week },
        { key: 'month', label: 'Este mes', data: summaries.month },
    ];

    return (
        <>
            <Head title="Ganancias — Barbero" />

            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="font-display text-lg font-bold text-[#f9fafb]">
                            Mis ganancias
                        </h1>
                        <p className="text-xs text-[#9ba3af]">
                            Comisión asignada:{' '}
                            <span className="font-mono text-[#f59e0b]">
                                {commissionRate}%
                            </span>
                        </p>
                    </div>
                </div>

                {/* Period Cards */}
                <div className="grid gap-3">
                    {cards.map((c) => (
                        <div
                            key={c.key}
                            className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                        >
                            <div className="flex items-center justify-between">
                                <span className="font-mono text-xs font-bold text-[#f59e0b] uppercase">
                                    {c.label}
                                </span>
                                <span className="font-mono text-[11px] text-[#9ba3af]">
                                    {c.data.services_count} servicios
                                </span>
                            </div>
                            <p className="mt-1 font-mono text-2xl font-bold text-[#f9fafb] tabular-nums">
                                ${c.data.net.toFixed(2)}
                            </p>
                            <div className="mt-2 grid grid-cols-3 gap-2 border-t border-[#262a34] pt-2 text-[11px]">
                                <div>
                                    <p className="text-[#717b8f]">Comisiones</p>
                                    <p className="font-mono text-[#e2e4e9]">
                                        ${c.data.commissions.toFixed(2)}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[#717b8f]">Propinas</p>
                                    <p className="font-mono text-emerald-400">
                                        +${c.data.tips.toFixed(2)}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[#717b8f]">Adelantos</p>
                                    <p className="font-mono text-red-400">
                                        -${c.data.advances.toFixed(2)}
                                    </p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Settlements History */}
                <div className="space-y-2.5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                    <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#f9fafb]">
                        <DollarSign className="h-4 w-4 text-[#f59e0b]" />
                        Liquidaciones
                    </h2>
                    {settlements.length === 0 ? (
                        <p className="text-xs text-[#717b8f]">
                            Aún no tienes liquidaciones registradas.
                        </p>
                    ) : (
                        <div className="divide-y divide-[#262a34]">
                            {settlements.map((s) => (
                                <div
                                    key={s.id}
                                    className="flex items-center justify-between py-2.5 text-xs"
                                >
                                    <div>
                                        <p className="font-semibold text-[#f9fafb]">
                                            {s.date} ·{' '}
                                            <span
                                                className={
                                                    s.status === 'paid'
                                                        ? 'text-emerald-400'
                                                        : 'text-[#f59e0b]'
                                                }
                                            >
                                                {s.status_label}
                                            </span>
                                        </p>
                                        <p className="font-mono text-[10px] text-[#9ba3af]">
                                            Com: $
                                            {s.commissions_total.toFixed(2)} ·
                                            Prop: ${s.tips_total.toFixed(2)} ·
                                            Adel: -$
                                            {s.advances_deducted.toFixed(2)}
                                        </p>
                                        {s.adjustment_note && (
                                            <p className="text-[10px] text-[#9ba3af]">
                                                Nota: {s.adjustment_note}
                                            </p>
                                        )}
                                    </div>
                                    <div className="text-right">
                                        <p className="font-mono text-sm font-bold text-[#f9fafb]">
                                            ${s.final_amount.toFixed(2)}
                                        </p>
                                        {s.status === 'paid' ? (
                                            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                                                <CheckCircle2 className="h-3 w-3" />
                                                Pagada
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 text-[10px] text-[#f59e0b]">
                                                <Clock className="h-3 w-3" />
                                                Pendiente
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Advances */}
                {advances.length > 0 && (
                    <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <h2 className="font-display text-sm font-bold text-[#f9fafb]">
                            Adelantos registrados
                        </h2>
                        <div className="divide-y divide-[#262a34] text-xs">
                            {advances.map((a) => (
                                <div
                                    key={a.id}
                                    className="flex items-center justify-between py-2"
                                >
                                    <div>
                                        <p className="font-semibold text-[#f9fafb]">
                                            {a.date} · {a.status_label}
                                        </p>
                                        {a.notes && (
                                            <p className="text-[11px] text-[#9ba3af]">
                                                {a.notes}
                                            </p>
                                        )}
                                    </div>
                                    <span className="font-mono font-bold text-red-400">
                                        -${a.amount.toFixed(2)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Services Performed Filterable List */}
                <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                    <div className="flex items-center justify-between">
                        <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#f9fafb]">
                            <Scissors className="h-4 w-4 text-[#f59e0b]" />
                            Servicios realizados
                        </h2>
                        <select
                            value={filter}
                            onChange={(e) =>
                                router.get(
                                    '/barbero/ganancias',
                                    { filter: e.target.value },
                                    { preserveState: true },
                                )
                            }
                            className="rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2 py-1 text-[11px] text-[#e2e4e9]"
                        >
                            <option value="all">Todos</option>
                            <option value="appointment">Con cita</option>
                            <option value="walk_in">Sin cita</option>
                        </select>
                    </div>

                    {services.length === 0 ? (
                        <p className="text-xs text-[#717b8f]">
                            Sin servicios cobrados en este filtro.
                        </p>
                    ) : (
                        <div className="divide-y divide-[#262a34] text-xs">
                            {services.map((svc) => (
                                <div
                                    key={svc.id}
                                    className="flex items-center justify-between py-2.5"
                                >
                                    <div>
                                        <p className="font-semibold text-[#f9fafb]">
                                            {svc.service_name}
                                        </p>
                                        <p className="text-[11px] text-[#9ba3af]">
                                            {svc.client_name} ·{' '}
                                            {svc.pricing_tier} · {svc.paid_at}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-mono font-bold text-[#f59e0b]">
                                            +${svc.commission_amount.toFixed(2)}
                                        </p>
                                        <p className="font-mono text-[10px] text-[#717b8f]">
                                            Cobrado: $
                                            {svc.line_total.toFixed(2)}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
