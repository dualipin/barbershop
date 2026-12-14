import { Head, router } from '@inertiajs/react';
import { Search, Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';

type BarberClient = {
    id: number;
    name: string;
    phone: string | null;
    notes: string | null;
    visits_count: number;
    recent_appointments: Array<{
        id: number;
        service_name: string;
        date: string;
        status_label: string;
    }>;
};

type Props = {
    clients: BarberClient[];
    search: string;
};

export default function BarberClients({ clients, search }: Props) {
    const [query, setQuery] = useState(search);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [notesDraft, setNotesDraft] = useState('');

    const handleSearch = (e: FormEvent) => {
        e.preventDefault();
        router.get(
            '/barbero/clientes',
            { search: query },
            { preserveState: true },
        );
    };

    const saveNotes = (clientId: number) => {
        router.patch(
            `/barbero/clientes/${clientId}/notas`,
            { notes: notesDraft },
            {
                onSuccess: () => setEditingId(null),
            },
        );
    };

    return (
        <>
            <Head title="Mis clientes — Barbero" />

            <div className="space-y-4">
                <h1 className="font-display text-xl font-bold text-[#f9fafb]">
                    Mis clientes
                </h1>

                <form onSubmit={handleSearch} className="flex gap-2">
                    <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#717b8f]" />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Buscar por nombre o teléfono..."
                            className="w-full rounded-[2px] border border-[#262a34] bg-[#14171d] py-2 pr-3 pl-9 text-xs text-[#f9fafb]"
                        />
                    </div>
                    <button
                        type="submit"
                        className="rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013]"
                    >
                        Buscar
                    </button>
                </form>

                {clients.length === 0 ? (
                    <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center">
                        <Users className="mx-auto h-7 w-7 text-[#717b8f]" />
                        <p className="text-xs text-[#9ba3af]">
                            Aún no tienes clientes registrados contigo.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {clients.map((client) => (
                            <div
                                key={client.id}
                                className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="font-display text-base font-bold text-[#f9fafb]">
                                            {client.name}
                                        </p>
                                        <p className="font-mono text-[11px] text-[#9ba3af]">
                                            {client.phone || 'Sin teléfono'} ·{' '}
                                            {client.visits_count} visita(s)
                                            contigo
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingId(
                                                editingId === client.id
                                                    ? null
                                                    : client.id,
                                            );
                                            setNotesDraft(client.notes || '');
                                        }}
                                        className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-[11px] font-semibold text-[#e2e4e9]"
                                    >
                                        {editingId === client.id
                                            ? 'Cerrar'
                                            : 'Editar notas'}
                                    </button>
                                </div>

                                {client.notes && editingId !== client.id && (
                                    <p className="rounded-[2px] border border-[#262a34] bg-[#0e1013] p-2.5 text-xs text-[#e2e4e9]">
                                        {client.notes}
                                    </p>
                                )}

                                {editingId === client.id && (
                                    <div className="space-y-2">
                                        <textarea
                                            rows={3}
                                            value={notesDraft}
                                            onChange={(e) =>
                                                setNotesDraft(e.target.value)
                                            }
                                            placeholder="Ej. Prefiere desvanecido medio y navaja baja..."
                                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] p-2.5 text-xs text-[#f9fafb]"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => saveNotes(client.id)}
                                            className="rounded-[2px] bg-[#f59e0b] px-4 py-1.5 text-xs font-bold text-[#0e1013]"
                                        >
                                            Guardar notas
                                        </button>
                                    </div>
                                )}

                                {client.recent_appointments.length > 0 && (
                                    <div className="space-y-1 border-t border-[#262a34] pt-2 text-[11px] text-[#9ba3af]">
                                        {client.recent_appointments.map((a) => (
                                            <div
                                                key={a.id}
                                                className="flex items-center justify-between"
                                            >
                                                <span>{a.service_name}</span>
                                                <span className="font-mono">
                                                    {a.date} · {a.status_label}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}
