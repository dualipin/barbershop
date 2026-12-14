import { Head } from '@inertiajs/react';
import {
    DollarSign,
    Scissors,
    ShoppingBag,
    UserPlus,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import QuickChargeCard, {
    type QuickChargeConfig,
    type QuickChargeTarget,
} from '@/components/quick-charge-card';
import RecentSaleUndoBanner, {
    type UndoableSaleInfo,
} from '@/components/recent-sale-undo-banner';

type WalkInService = {
    id: number;
    name: string;
    duration_minutes: number;
    walk_in_price: number;
    category: string | null;
};

type ClientOption = {
    id: number;
    name: string;
    phone: string | null;
    is_provisional: boolean;
};

type Props = {
    barberId: number;
    services: WalkInService[];
    clients: ClientOption[];
    quickChargeConfig: QuickChargeConfig;
    recentUndoableSale: UndoableSaleInfo | null;
};

export default function BarberWalkIn({
    barberId,
    services,
    clients,
    quickChargeConfig,
    recentUndoableSale,
}: Props) {
    const [tab, setTab] = useState<'services' | 'products'>('services');
    const [clientMode, setClientMode] = useState<
        'walk_in' | 'existing' | 'new'
    >('walk_in');
    const [clientSearch, setClientSearch] = useState('');
    const [selectedClientId, setSelectedClientId] = useState<number | null>(
        null,
    );
    const [newClientName, setNewClientName] = useState('');
    const [newClientPhone, setNewClientPhone] = useState('');
    const [productBasket, setProductBasket] = useState<Record<number, number>>(
        {},
    );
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

    const selectedClientObj = clients.find((c) => c.id === selectedClientId);

    const resolvedClientInfo = () => {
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

    const openServiceCharge = (svc: WalkInService) => {
        const clientInfo = resolvedClientInfo();
        setChargeTarget({
            mode: 'walk_in',
            service_id: svc.id,
            service_name: svc.name,
            service_price: svc.walk_in_price,
            pricing_tier_label: 'Precio sin cita',
            barber_id: barberId,
            ...clientInfo,
        });
    };

    const totalBasketItems = Object.values(productBasket).reduce(
        (a, b) => a + b,
        0,
    );

    const openProductOnlyCharge = () => {
        const clientInfo = resolvedClientInfo();
        setChargeTarget({
            mode: 'product_only',
            pricing_tier_label: 'Solo producto',
            barber_id: barberId,
            initial_products: productBasket,
            ...clientInfo,
        });
    };

    return (
        <>
            <Head title="Servicio sin cita — Barbero" />

            <div className="space-y-4">
                <RecentSaleUndoBanner sale={recentUndoableSale} />

                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="font-display text-lg font-bold text-[#f9fafb]">
                            Servicio sin cita
                        </h1>
                        <p className="text-xs text-[#9ba3af]">
                            Elige un corte o producto para cobrar al instante.
                        </p>
                    </div>
                </div>

                {/* Mode Tabs */}
                <div className="grid grid-cols-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-1">
                    <button
                        type="button"
                        onClick={() => setTab('services')}
                        className={`flex items-center justify-center gap-1.5 rounded-[2px] py-2 text-xs font-bold ${
                            tab === 'services'
                                ? 'bg-[#f59e0b] text-[#0e1013]'
                                : 'text-[#9ba3af]'
                        }`}
                    >
                        <Scissors className="h-4 w-4" />
                        Cortes sin cita
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('products')}
                        className={`flex items-center justify-center gap-1.5 rounded-[2px] py-2 text-xs font-bold ${
                            tab === 'products'
                                ? 'bg-[#f59e0b] text-[#0e1013]'
                                : 'text-[#9ba3af]'
                        }`}
                    >
                        <ShoppingBag className="h-4 w-4" />
                        Solo producto
                    </button>
                </div>

                {/* Optional Client Selector */}
                <div className="space-y-2.5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-3.5">
                    <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] tracking-wider text-[#9ba3af] uppercase">
                            Cliente (opcional)
                        </span>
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
                                    className={`rounded-[2px] border px-2 py-1 text-[11px] font-semibold ${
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
                        <p className="flex items-center gap-1.5 text-xs text-[#e2e4e9]">
                            <Users className="h-3.5 w-3.5 text-[#f59e0b]" />
                            Se registrará como <strong>Cliente de paso</strong>.
                        </p>
                    )}

                    {clientMode === 'existing' && (
                        <div className="space-y-2">
                            <input
                                type="search"
                                placeholder="Buscar cliente por nombre o teléfono..."
                                value={clientSearch}
                                onChange={(e) =>
                                    setClientSearch(e.target.value)
                                }
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                            />
                            <div className="max-h-32 space-y-1 overflow-y-auto">
                                {filteredClients.map((c) => (
                                    <button
                                        key={c.id}
                                        type="button"
                                        onClick={() =>
                                            setSelectedClientId(c.id)
                                        }
                                        className={`flex w-full items-center justify-between rounded-[2px] border px-2.5 py-1.5 text-left text-xs ${
                                            selectedClientId === c.id
                                                ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f9fafb]'
                                                : 'border-[#262a34] bg-[#0e1013] text-[#9ba3af]'
                                        }`}
                                    >
                                        <span className="font-medium">
                                            {c.name}
                                            {c.is_provisional
                                                ? ' (provisional)'
                                                : ''}
                                        </span>
                                        <span className="font-mono text-[10px]">
                                            {c.phone || 'Sin tel.'}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {clientMode === 'new' && (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <div className="relative">
                                <UserPlus className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[#717b8f]" />
                                <input
                                    type="text"
                                    placeholder="Nombre (nuevo cliente)"
                                    value={newClientName}
                                    onChange={(e) =>
                                        setNewClientName(e.target.value)
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] py-2 pr-2.5 pl-8 text-xs text-[#f9fafb]"
                                />
                            </div>
                            <input
                                type="tel"
                                placeholder="Teléfono (opcional)"
                                value={newClientPhone}
                                onChange={(e) =>
                                    setNewClientPhone(e.target.value)
                                }
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                            />
                        </div>
                    )}
                </div>

                {/* Tab Content */}
                {tab === 'services' ? (
                    <div className="grid grid-cols-2 gap-2.5">
                        {services.map((svc) => (
                            <button
                                key={svc.id}
                                type="button"
                                onClick={() => openServiceCharge(svc)}
                                className="flex flex-col justify-between rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 text-left transition-colors hover:border-[#f59e0b] active:scale-[0.99]"
                            >
                                <div>
                                    <p className="font-display text-sm font-bold text-[#f9fafb]">
                                        {svc.name}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-[#9ba3af]">
                                        {svc.duration_minutes} min
                                    </p>
                                </div>
                                <p className="mt-3 font-mono text-lg font-bold text-[#f59e0b] tabular-nums">
                                    ${svc.walk_in_price.toFixed(2)}
                                </p>
                            </button>
                        ))}
                    </div>
                ) : (
                    <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2.5">
                            {quickChargeConfig.products.map((p) => {
                                const qty = productBasket[p.id] ?? 0;
                                return (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() =>
                                            setProductBasket((prev) => ({
                                                ...prev,
                                                [p.id]: Math.min(
                                                    p.available_stock,
                                                    (prev[p.id] ?? 0) + 1,
                                                ),
                                            }))
                                        }
                                        className={`relative flex flex-col justify-between rounded-[4px] border p-3 text-left ${
                                            qty > 0
                                                ? 'border-[#f59e0b] bg-[#1a1e26]'
                                                : 'border-[#262a34] bg-[#14171d]'
                                        }`}
                                    >
                                        {qty > 0 && (
                                            <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#f59e0b] font-mono text-xs font-bold text-[#0e1013]">
                                                {qty}
                                            </span>
                                        )}
                                        <p className="pr-6 font-display text-sm font-bold text-[#f9fafb]">
                                            {p.name}
                                        </p>
                                        <p className="mt-2 font-mono text-xs text-[#f59e0b]">
                                            ${p.price.toFixed(2)} · Stock:{' '}
                                            {p.available_stock}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>

                        {totalBasketItems > 0 && (
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setProductBasket({})}
                                    className="rounded-[4px] border border-[#3d4452] bg-[#14171d] px-4 py-3 text-xs font-semibold text-[#9ba3af]"
                                >
                                    Limpiar
                                </button>
                                <button
                                    type="button"
                                    onClick={openProductOnlyCharge}
                                    className="flex flex-1 items-center justify-center gap-2 rounded-[4px] bg-[#f59e0b] py-3 text-sm font-bold text-[#0e1013]"
                                >
                                    <DollarSign className="h-4 w-4" />
                                    Cobrar productos ({totalBasketItems})
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <QuickChargeCard
                key={
                    chargeTarget
                        ? `${chargeTarget.mode}-${chargeTarget.service_id ?? 'prod'}-${totalBasketItems}`
                        : 'closed'
                }
                open={chargeTarget !== null}
                onClose={() => {
                    setChargeTarget(null);
                    setProductBasket({});
                }}
                target={chargeTarget}
                config={quickChargeConfig}
                submitUrl="/barbero/cobros"
            />
        </>
    );
}
