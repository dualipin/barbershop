import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    GitMerge,
    Search,
    Users,
    X,
} from 'lucide-react';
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
    const [showMergeModal, setShowMergeModal] = useState(false);

    const mergeForm = useForm({
        source_client_id: clients[0]?.id ? String(clients[0].id) : '',
        target_client_id: clients[1]?.id ? String(clients[1].id) : '',
    });

    const handleMergeSubmit = (e: FormEvent) => {
        e.preventDefault();
        mergeForm.post('/admin/clientes/fusionar', {
            onSuccess: () => setShowMergeModal(false),
        });
    };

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
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Clientes
                        </h1>
                        <p className="text-xs text-[#9ba3af]">
                            Directorio de clientes, historial de faltas y
                            reactivación de reservas en línea.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <a
                            href={`/admin/clientes/exportar/pdf?search=${encodeURIComponent(query)}&suspended=${onlySuspended ? '1' : ''}`}
                            className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-2 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                        >
                            Exportar PDF
                        </a>
                        <a
                            href={`/admin/clientes/exportar/xlsx?search=${encodeURIComponent(query)}&suspended=${onlySuspended ? '1' : ''}`}
                            className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-2 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                        >
                            Exportar Excel
                        </a>
                        {clients.length >= 2 && (
                            <button
                                type="button"
                                onClick={() => setShowMergeModal(true)}
                                className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-3.5 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                <GitMerge className="h-3.5 w-3.5" />
                                Fusionar clientes
                            </button>
                        )}
                    </div>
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

            {showMergeModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <form
                        onSubmit={handleMergeSubmit}
                        className="w-full max-w-md space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5"
                    >
                        <div className="flex items-center justify-between border-b border-[#262a34] pb-3">
                            <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                                <GitMerge className="h-4 w-4 text-[#f59e0b]" />
                                Fusionar perfiles de clientes
                            </h2>
                            <button
                                type="button"
                                onClick={() => setShowMergeModal(false)}
                                className="text-[#9ba3af] hover:text-[#f9fafb]"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <p className="text-xs text-[#9ba3af]">
                            Se transferirán todas las citas, ventas, pedidos,
                            reseñas, acompañantes y faltas del perfil duplicado
                            al perfil principal. Esta acción queda registrada en
                            Bitácora.
                        </p>

                        <div className="space-y-3">
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#e2e4e9]">
                                    Perfil duplicado (se absorberá)
                                </label>
                                <select
                                    value={mergeForm.data.source_client_id}
                                    onChange={(e) =>
                                        mergeForm.setData(
                                            'source_client_id',
                                            e.target.value,
                                        )
                                    }
                                    className="h-9 w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 text-xs text-[#f9fafb]"
                                >
                                    {clients.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name} (
                                            {c.phone || c.email || `#${c.id}`})
                                            {c.is_provisional
                                                ? ' [Provisional]'
                                                : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-[#e2e4e9]">
                                    Perfil principal (se conserva)
                                </label>
                                <select
                                    value={mergeForm.data.target_client_id}
                                    onChange={(e) =>
                                        mergeForm.setData(
                                            'target_client_id',
                                            e.target.value,
                                        )
                                    }
                                    className="h-9 w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 text-xs text-[#f9fafb]"
                                >
                                    {clients.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name} (
                                            {c.phone || c.email || `#${c.id}`})
                                            {c.is_provisional
                                                ? ' [Provisional]'
                                                : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowMergeModal(false)}
                                className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-4 py-2 text-xs font-semibold text-[#e2e4e9]"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={mergeForm.processing}
                                className="rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                Confirmar fusión
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </>
    );
}
