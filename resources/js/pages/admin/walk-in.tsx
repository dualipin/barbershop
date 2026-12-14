import { Head } from '@inertiajs/react';
import { Scissors, ShoppingBag, UserPlus, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import QuickChargeCard, {
    type QuickChargeConfig,
    type QuickChargeTarget,
} from '@/components/quick-charge-card';

type WalkInService = {
    id: number;
    name: string;
    duration_minutes: number;
    walk_in_price: number;
    category: string | null;
};

type BarberOption = {
    id: number;
    name: string;
    availability_label: string;
};

type ClientOption = {
    id: number;
    name: string;
    phone: string | null;
    is_provisional: boolean;
};

type TodayWalkIn = {
    id: number;
    receipt_number: string;
    client_name: string;
    barber_name: string;
    items_summary: string;
    total: number;
    status: string;
    status_label: string;
    created_at: string | null;
};

type Props = {
    services: WalkInService[];
    barbers: BarberOption[];
    clients: ClientOption[];
    quickChargeConfig: QuickChargeConfig;
    todayWalkIns: TodayWalkIn[];
};

export default function AdminWalkIn({
    services,
    barbers,
    clients,
    quickChargeConfig,
    todayWalkIns,
}: Props) {
    const [selectedBarberId, setSelectedBarberId] = useState<number>(
        barbers[0]?.id ?? 0,
    );
    const [clientMode, setClientMode] = useState<'walk_in' | 'existing' | 'new'>(
        'walk_in',
    );
    const [clientSearch, setClientSearch] = useState('');
    const [selectedClientId, setSelectedClientId] = useState<number | null>(
        null,
    );
    const [newClientName, setNewClientName] = useState('');
    const [newClientPhone, setNewClientPhone] = useState('');
    const [chargeTarget, setChargeTarget] = useState<QuickChargeTarget | null>(
        null,
    );

    const filteredClients = useMemo(() => {
        const q = clientSearch.trim().toLowerCase();
        if (!q) return clients.slice(0, 12);
        return clients
            .filter(
                (c) =>
                    c.name.toLowerCase().includes(q) ||
                    (c.phone && c.phone.includes(q)),
            )
            .slice(0, 12);
    }, [clients, clientSearch]);

    const selectedBarberObj = barbers.find((b) => b.id === selectedBarberId);
    const selectedClientObj = clients.find((c) => c.id === selectedClientId);

    const resolvedClient = () => {
        if (clientMode === 'existing' && selectedClientObj) {
            return {
                client_id: selectedClientObj.id,
                client_label: selectedClientObj.name,
            };
        }
        if (clientMode === 'new' && newClientName.trim()) {
            return {
                new_client_name: newClientName.trim(),
                new_client_phone: newClientPhone.trim() || undefined,
                client_label: `${newClientName.trim()} (nuevo cliente)`,
            };
        }
        return {
            client_id: null,
            client_label: 'Cliente de paso',
        };
    };

    const openService = (svc: WalkInService) => {
        setChargeTarget({
            mode: 'walk_in',
            service_id: svc.id,
            service_name: svc.name,
            service_price: svc.walk_in_price,
            pricing_tier_label: 'Precio sin cita',
            barber_id: selectedBarberId || undefined,
            barber_name: selectedBarberObj?.name,
            ...resolvedClient(),
        });
    };

    const openProductOnly = () => {
        setChargeTarget({
            mode: 'product_only',
            pricing_tier_label: 'Mostrador · Solo producto',
            barber_id: selectedBarberId || undefined,
            barber_name: selectedBarberObj?.name,
            ...resolvedClient(),
        });
    };

    return (
        <>
            <Head title="Servicio sin cita — Administrador" />

            <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Servicio sin cita (Mostrador)
                        </h1>
                        <p className="text-sm text-[#9ba3af]">
                            Captura rápida con tarifa sin cita automática y cobro
                            inmediato.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openProductOnly}
                        className="inline-flex items-center gap-2 rounded-[2px] border border-[#f59e0b] bg-[#f59e0b]/15 px-4 py-2 text-xs font-bold text-[#f59e0b] hover:bg-[#f59e0b] hover:text-[#0e1013]"
                    >
                        <ShoppingBag className="h-4 w-4" />
                        Venta de solo producto
                    </button>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    {/* Barber selector */}
                    <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <p className="font-mono text-[10px] tracking-wider text-[#9ba3af] uppercase">
                            1. Barbero que atiende
                        </p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {barbers.map((b) => (
                                <button
                                    key={b.id}
                                    type="button"
                                    onClick={() => setSelectedBarberId(b.id)}
                                    className={`rounded-[2px] border px-3 py-2 text-left text-xs ${
                                        selectedBarberId === b.id
                                            ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f9fafb]'
                                            : 'border-[#262a34] bg-[#0e1013] text-[#9ba3af]'
                                    }`}
                                >
                                    <p className="font-semibold">{b.name}</p>
                                    <p className="font-mono text-[10px] text-[#f59e0b]">
                                        {b.availability_label}
                                    </p>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Client selector */}
                    <div className="space-y-2.5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <div className="flex items-center justify-between">
                            <p className="font-mono text-[10px] tracking-wider text-[#9ba3af] uppercase">
                                2. Cliente (opcional)
                            </p>
                            <div className="flex gap-1">
                                {[
                                    { id: 'walk_in', label: 'De paso' },
                                    { id: 'existing', label: 'Buscar' },
                                    { id: 'new', label: 'Nuevo' },
                                ].map((m) => (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() =>
                                            setClientMode(
                                                m.id as
                                                    | 'walk_in'
                                                    | 'existing'
                                                    | 'new',
                                            )
                                        }
                                        className={`rounded-[2px] border px-2.5 py-1 text-[11px] font-semibold ${
                                            clientMode === m.id
                                                ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f59e0b]'
                                                : 'border-[#262a34] bg-[#0e1013] text-[#9ba3af]'
                                        }`}
                                    >
                                        {m.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {clientMode === 'walk_in' && (
                            <p className="flex items-center gap-2 text-xs text-[#e2e4e9]">
                                <Users className="h-4 w-4 text-[#f59e0b]" />
                                Se registrará como{' '}
                                <strong>Cliente de paso</strong>.
                            </p>
                        )}

                        {clientMode === 'existing' && (
                            <div className="space-y-2">
                                <input
                                    type="search"
                                    placeholder="Buscar por nombre o teléfono..."
                                    value={clientSearch}
                                    onChange={(e) =>
                                        setClientSearch(e.target.value)
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-1.5 text-xs text-[#f9fafb]"
                                />
                                <div className="max-h-28 space-y-1 overflow-y-auto">
                                    {filteredClients.map((c) => (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() =>
                                                setSelectedClientId(c.id)
                                            }
                                            className={`flex w-full items-center justify-between rounded-[2px] border px-2.5 py-1.5 text-xs ${
                                                selectedClientId === c.id
                                                    ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f9fafb]'
                                                    : 'border-[#262a34] bg-[#0e1013] text-[#9ba3af]'
                                            }`}
                                        >
                                            <span>{c.name}</span>
                                            <span className="font-mono text-[10px]">
                                                {c.phone || 'Sin tel.'}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {clientMode === 'new' && (
                            <div className="grid gap-2 sm:grid-cols-2">
                                <div className="relative">
                                    <UserPlus className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#717b8f]" />
                                    <input
                                        type="text"
                                        placeholder="Nombre (nuevo cliente)"
                                        value={newClientName}
                                        onChange={(e) =>
                                            setNewClientName(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] py-1.5 pr-2.5 pl-8 text-xs text-[#f9fafb]"
                                    />
                                </div>
                                <input
                                    type="tel"
                                    placeholder="Teléfono (opcional)"
                                    value={newClientPhone}
                                    onChange={(e) =>
                                        setNewClientPhone(e.target.value)
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-1.5 text-xs text-[#f9fafb]"
                                />
                            </div>
                        )}
                    </div>
                </div>

                {/* Big service buttons */}
                <div className="space-y-2">
                    <p className="font-mono text-[10px] tracking-wider text-[#9ba3af] uppercase">
                        3. Elige el corte o paquete para abrir cobro rápido
                    </p>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {services.map((svc) => (
                            <button
                                key={svc.id}
                                type="button"
                                onClick={() => openService(svc)}
                                className="flex flex-col justify-between rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 text-left transition-colors hover:border-[#f59e0b]"
                            >
                                <div>
                                    <div className="flex items-center gap-1.5 text-[#f59e0b]">
                                        <Scissors className="h-3.5 w-3.5" />
                                        <span className="font-mono text-[10px]">
                                            {svc.duration_minutes} min
                                        </span>
                                    </div>
                                    <p className="mt-1 font-display text-base font-bold text-[#f9fafb]">
                                        {svc.name}
                                    </p>
                                </div>
                                <p className="mt-3 font-mono text-xl font-bold text-[#f59e0b] tabular-nums">
                                    ${svc.walk_in_price.toFixed(2)}
                                </p>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Today Walk-ins Table */}
                <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                    <h2 className="font-display text-base font-bold text-[#f9fafb]">
                        Servicios sin cita / mostrador de hoy
                    </h2>
                    {todayWalkIns.length === 0 ? (
                        <p className="text-xs text-[#717b8f]">
                            Aún no hay registros sin cita hoy.
                        </p>
                    ) : (
                        <div className="divide-y divide-[#262a34] text-xs">
                            {todayWalkIns.map((w) => (
                                <div
                                    key={w.id}
                                    className="flex items-center justify-between py-2.5"
                                >
                                    <div>
                                        <p className="font-semibold text-[#f9fafb]">
                                            <span className="mr-2 font-mono text-[#f59e0b]">
                                                {w.receipt_number}
                                            </span>
                                            {w.items_summary}
                                        </p>
                                        <p className="text-[#9ba3af]">
                                            {w.client_name} · Barbero:{' '}
                                            {w.barber_name} · {w.created_at}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-mono font-bold text-[#f9fafb]">
                                            ${w.total.toFixed(2)}
                                        </p>
                                        <p className="font-mono text-[10px] text-[#9ba3af]">
                                            {w.status_label}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <QuickChargeCard
                key={
                    chargeTarget
                        ? `admin-walkin-${chargeTarget.service_id ?? 'prod'}-${chargeTarget.barber_id}`
                        : 'closed'
                }
                open={chargeTarget !== null}
                onClose={() => setChargeTarget(null)}
                target={chargeTarget}
                config={quickChargeConfig}
                submitUrl="/admin/cobros"
                isAdmin
            />
        </>
    );
}
