import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Search, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';

type ClientRow = {
    id: number;
    name: string;
    phone: string | null;
    email: string | null;
    is_provisional: boolean;
    is_suspended: boolean;
    suspension_reason: string | null;
    total_appointments: number;
    active_no_shows: number;
};

type Props = {
    clients: ClientRow[];
    search: string;
    onlySuspended: boolean;
};

export default function AdminClients({
    clients,
    search,
    onlySuspended,
}: Props) {
    const [query, setQuery] = useState(search);

    const submitFilter = (e?: FormEvent, nextSuspended = onlySuspended) => {
        e?.preventDefault();
        router.get(
            '/admin/clientes',
            { search: query, suspended: nextSuspended ? '1' : '' },
            { preserveState: true },
        );
    };

    return (
        <>
            <Head title="Clientes — Administrador" />

            <div className="space-y-6">
                <div>
                    <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                        Clientes
                    </h1>
                    <p className="text-xs text-[#9ba3af]">
                        Directorio de clientes, historial de faltas y
                        reactivación de reservas en línea.
                    </p>
                </div>

                <form
                    onSubmit={(e) => submitFilter(e)}
                    className="flex flex-col gap-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 sm:flex-row"
                >
                    <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#717b8f]" />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Buscar por nombre, teléfono o correo..."
                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] py-2 pr-3 pl-9 text-xs text-[#f9fafb]"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={() => submitFilter(undefined, !onlySuspended)}
                        className={`rounded-[2px] border px-3.5 py-2 text-xs font-semibold ${
                            onlySuspended
                                ? 'border-red-500/50 bg-red-500/15 text-red-300'
                                : 'border-[#3d4452] bg-[#1a1e26] text-[#e2e4e9]'
                        }`}
                    >
                        {onlySuspended
                            ? 'Mostrando solo suspendidos'
                            : 'Filtrar suspendidos'}
                    </button>

                    <button
                        type="submit"
                        className="rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013]"
                    >
                        Buscar
                    </button>
                </form>

                {clients.length === 0 ? (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center text-xs text-[#9ba3af]">
                        <Users className="mx-auto mb-2 h-7 w-7 text-[#717b8f]" />
                        No se encontraron clientes con ese criterio.
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {clients.map((client) => (
                            <div
                                key={client.id}
                                className="flex flex-col gap-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Link
                                            href={`/admin/clientes/${client.id}`}
                                            className="font-display text-base font-bold text-[#f9fafb] hover:text-[#f59e0b]"
                                        >
                                            {client.name}
                                        </Link>
                                        {client.is_suspended && (
                                            <span className="inline-flex items-center gap-1 rounded-[2px] border border-red-500/40 bg-red-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-red-300">
                                                <AlertTriangle className="h-3 w-3" />
                                                Reservas suspendidas
                                            </span>
                                        )}
                                        {client.active_no_shows > 0 && (
                                            <span className="rounded-[2px] bg-[#1a1e26] px-2 py-0.5 font-mono text-[10px] text-[#f59e0b]">
                                                {client.active_no_shows}{' '}
                                                falta(s)
                                            </span>
                                        )}
                                    </div>
                                    <p className="font-mono text-xs text-[#9ba3af]">
                                        {client.phone || 'Sin teléfono'} ·{' '}
                                        {client.email || 'Sin correo'} ·{' '}
                                        {client.total_appointments} cita(s)
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    {client.is_suspended && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.post(
                                                    `/admin/clientes/${client.id}/reactivar`,
                                                )
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-3 py-1.5 text-xs font-bold text-[#0e1013]"
                                        >
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                            Reactivar reservas
                                        </button>
                                    )}
                                    <Link
                                        href={`/admin/clientes/${client.id}`}
                                        className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                                    >
                                        Ver ficha
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}
