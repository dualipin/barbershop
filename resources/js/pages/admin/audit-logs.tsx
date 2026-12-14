import { Head, Link, router } from '@inertiajs/react';
import { FileText, Lock, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type AuditLogRow = {
    id: number;
    action: string;
    description: string;
    old_values: Record<string, unknown> | null;
    new_values: Record<string, unknown> | null;
    ip_address: string | null;
    created_at: string;
    user?: {
        id: number;
        name: string | null;
        username: string | null;
        role: string;
    } | null;
};

type Props = {
    logs: {
        data: AuditLogRow[];
        links: Array<{ url: string | null; label: string; active: boolean }>;
        total: number;
    };
    filters: {
        user_id: string;
        action: string;
        date_from: string;
        date_to: string;
    };
    users: Array<{
        id: number;
        name: string | null;
        username: string | null;
        role: string;
    }>;
    actionTypes?: string[];
};

export default function AuditLogs({
    logs,
    filters,
    users,
    actionTypes = [],
}: Props) {
    const [userId, setUserId] = useState(filters.user_id || '');
    const [action, setAction] = useState(filters.action || '');
    const [dateFrom, setDateFrom] = useState(filters.date_from || '');
    const [dateTo, setDateTo] = useState(filters.date_to || '');

    const handleFilter = (e: FormEvent) => {
        e.preventDefault();
        router.get(
            '/admin/bitacora',
            {
                user_id: userId || undefined,
                action: action || undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
            },
            { preserveState: true },
        );
    };

    return (
        <>
            <Head title="Bitácora de seguridad" />

            <div className="space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-[#f9fafb]">
                            <FileText className="h-6 w-6 text-[#f59e0b]" />
                            Bitácora inalterable
                        </h1>
                        <p className="text-sm text-[#9ba3af]">
                            Registro cronológico de solo lectura ({logs.total}{' '}
                            eventos). Ningún usuario puede modificar o eliminar
                            entradas.
                        </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#14171d] px-3 py-1.5 font-mono text-xs text-[#f59e0b]">
                        <Lock className="h-3.5 w-3.5" />
                        Solo lectura
                    </span>
                </div>

                <form
                    onSubmit={handleFilter}
                    className="grid items-end gap-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 sm:grid-cols-5"
                >
                    <div className="space-y-1">
                        <Label className="text-xs text-[#9ba3af]">
                            Usuario
                        </Label>
                        <select
                            value={userId}
                            onChange={(e) => setUserId(e.target.value)}
                            className="h-9 w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 text-sm text-[#f9fafb]"
                        >
                            <option value="">Todos</option>
                            {users.map((u) => (
                                <option key={u.id} value={u.id}>
                                    {u.name || u.username || `#${u.id}`} (
                                    {u.role})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-1">
                        <Label className="text-xs text-[#9ba3af]">Acción</Label>
                        <Input
                            list="audit-action-types"
                            value={action}
                            onChange={(e) => setAction(e.target.value)}
                            placeholder="ej. auth."
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                        <datalist id="audit-action-types">
                            {actionTypes.map((type) => (
                                <option key={type} value={type} />
                            ))}
                        </datalist>
                    </div>

                    <div className="space-y-1">
                        <Label className="text-xs text-[#9ba3af]">Desde</Label>
                        <Input
                            type="date"
                            value={dateFrom}
                            onChange={(e) => setDateFrom(e.target.value)}
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                    </div>

                    <div className="space-y-1">
                        <Label className="text-xs text-[#9ba3af]">Hasta</Label>
                        <Input
                            type="date"
                            value={dateTo}
                            onChange={(e) => setDateTo(e.target.value)}
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                    </div>

                    <Button
                        type="submit"
                        className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        <Search className="h-4 w-4" />
                        Filtrar
                    </Button>
                </form>

                <div className="overflow-x-auto rounded-[4px] border border-[#262a34] bg-[#14171d]">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#262a34] bg-[#1a1e26] font-mono tracking-wider text-[#9ba3af] uppercase">
                            <tr>
                                <th className="px-4 py-3">Fecha y hora</th>
                                <th className="px-4 py-3">Usuario</th>
                                <th className="px-4 py-3">Acción</th>
                                <th className="px-4 py-3">Descripción</th>
                                <th className="px-4 py-3">IP</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#262a34]">
                            {logs.data.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={5}
                                        className="px-4 py-8 text-center text-[#717b8f]"
                                    >
                                        No hay registros que coincidan con los
                                        filtros seleccionados.
                                    </td>
                                </tr>
                            ) : (
                                logs.data.map((row) => (
                                    <tr
                                        key={row.id}
                                        className="hover:bg-[#1a1e26]/60"
                                    >
                                        <td className="px-4 py-3 font-mono whitespace-nowrap text-[#9ba3af]">
                                            {new Date(
                                                row.created_at,
                                            ).toLocaleString('es-MX')}
                                        </td>
                                        <td className="px-4 py-3 text-[#f9fafb]">
                                            {row.user
                                                ? `${row.user.name || row.user.username} (${row.user.role})`
                                                : 'Sistema'}
                                        </td>
                                        <td className="px-4 py-3 font-mono whitespace-nowrap text-[#f59e0b]">
                                            {row.action}
                                        </td>
                                        <td className="px-4 py-3 text-[#e2e4e9]">
                                            <p>{row.description}</p>
                                            {(row.old_values ||
                                                row.new_values) && (
                                                <details className="mt-1">
                                                    <summary className="cursor-pointer font-mono text-[11px] text-[#717b8f] hover:text-[#f59e0b]">
                                                        Ver detalles técnicos
                                                    </summary>
                                                    <pre className="mt-1 overflow-x-auto rounded-[2px] bg-[#0e1013] p-2 font-mono text-[11px] text-[#9ba3af]">
                                                        {JSON.stringify(
                                                            {
                                                                old: row.old_values,
                                                                new: row.new_values,
                                                            },
                                                            null,
                                                            2,
                                                        )}
                                                    </pre>
                                                </details>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 font-mono whitespace-nowrap text-[#717b8f]">
                                            {row.ip_address || '—'}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {logs.links.length > 3 && (
                    <div className="flex flex-wrap gap-1.5">
                        {logs.links.map((link, idx) =>
                            link.url ? (
                                <Link
                                    key={idx}
                                    href={link.url}
                                    className={`rounded-[2px] border px-3 py-1.5 text-xs ${
                                        link.active
                                            ? 'border-[#f59e0b] bg-[#f59e0b] font-bold text-[#0e1013]'
                                            : 'border-[#262a34] bg-[#14171d] text-[#9ba3af] hover:text-[#f9fafb]'
                                    }`}
                                    dangerouslySetInnerHTML={{
                                        __html: link.label,
                                    }}
                                />
                            ) : (
                                <span
                                    key={idx}
                                    className="rounded-[2px] border border-[#262a34] px-3 py-1.5 text-xs text-[#717b8f] opacity-50"
                                    dangerouslySetInnerHTML={{
                                        __html: link.label,
                                    }}
                                />
                            ),
                        )}
                    </div>
                )}
            </div>
        </>
    );
}
