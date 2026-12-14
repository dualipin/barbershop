import { Head, router, useForm } from '@inertiajs/react';
import { Pencil, Plus, Scissors, Search, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type ServiceRow = {
    id: number;
    name: string;
    description: string | null;
    category: string | null;
    duration_minutes: number;
    appointment_price: number;
    walk_in_price: number;
    suggested_return_days: number | null;
    is_package: boolean;
    is_active: boolean;
    display_order: number;
};

type Props = {
    services: ServiceRow[];
    filters: {
        service_id: number | null;
        search: string;
    };
};

export default function AdminServices({ services, filters }: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [editing, setEditing] = useState<ServiceRow | null>(null);
    const [showModal, setShowModal] = useState(false);

    const form = useForm({
        name: '',
        description: '',
        category: 'Cortes',
        duration_minutes: '30',
        appointment_price: '200',
        walk_in_price: '220',
        suggested_return_days: '21',
        is_package: false,
    });

    const openCreate = () => {
        setEditing(null);
        form.setData({
            name: '',
            description: '',
            category: 'Cortes',
            duration_minutes: '30',
            appointment_price: '200',
            walk_in_price: '220',
            suggested_return_days: '21',
            is_package: false,
        });
        setShowModal(true);
    };

    const openEdit = (svc: ServiceRow) => {
        setEditing(svc);
        form.setData({
            name: svc.name,
            description: svc.description ?? '',
            category: svc.category ?? 'Cortes',
            duration_minutes: String(svc.duration_minutes),
            appointment_price: String(svc.appointment_price),
            walk_in_price: String(svc.walk_in_price),
            suggested_return_days: svc.suggested_return_days
                ? String(svc.suggested_return_days)
                : '',
            is_package: svc.is_package,
        });
        setShowModal(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.patch(`/admin/servicios/${editing.id}`, {
                onSuccess: () => setShowModal(false),
            });
        } else {
            form.post('/admin/servicios', {
                onSuccess: () => setShowModal(false),
            });
        }
    };

    const handleSearch = (e: FormEvent) => {
        e.preventDefault();
        router.get(
            '/admin/servicios',
            { search: search || undefined },
            { preserveState: true },
        );
    };

    return (
        <>
            <Head title="Servicios — Administrador" />

            <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-[#f9fafb]">
                            <Scissors className="h-6 w-6 text-[#f59e0b]" />
                            Servicios y paquetes
                        </h1>
                        <p className="text-xs text-[#9ba3af]">
                            Catálogo de cortes, precios con cita vs. sin cita y
                            días sugeridos de regreso.
                        </p>
                    </div>
                    <Button
                        type="button"
                        onClick={openCreate}
                        className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        <Plus className="h-4 w-4" />
                        Nuevo servicio
                    </Button>
                </div>

                <form
                    onSubmit={handleSearch}
                    className="flex flex-col gap-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 sm:flex-row"
                >
                    <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#717b8f]" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar servicio o categoría..."
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] pl-9 text-xs text-[#f9fafb]"
                        />
                    </div>
                    <Button
                        type="submit"
                        className="rounded-[2px] bg-[#f59e0b] text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        Buscar
                    </Button>
                    {(filters.service_id || filters.search) && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                                setSearch('');
                                router.get('/admin/servicios');
                            }}
                            className="rounded-[2px] border-[#3d4452] bg-[#1a1e26] text-xs text-[#e2e4e9]"
                        >
                            Ver todos
                        </Button>
                    )}
                </form>

                {services.length === 0 ? (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center text-xs text-[#9ba3af]">
                        No hay servicios registrados con ese criterio.
                    </div>
                ) : (
                    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                        {services.map((svc) => (
                            <div
                                key={svc.id}
                                className="flex flex-col justify-between rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                            >
                                <div className="space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <span className="font-mono text-[10px] tracking-wider text-[#f59e0b] uppercase">
                                                {svc.category || 'Servicio'}
                                                {svc.is_package
                                                    ? ' · Paquete'
                                                    : ''}
                                            </span>
                                            <h3 className="font-display text-base font-bold text-[#f9fafb]">
                                                {svc.name}
                                            </h3>
                                        </div>
                                        <span
                                            className={`rounded-[2px] px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                                svc.is_active
                                                    ? 'bg-emerald-500/15 text-emerald-300'
                                                    : 'bg-red-500/15 text-red-300'
                                            }`}
                                        >
                                            {svc.is_active
                                                ? 'Activo'
                                                : 'Inactivo'}
                                        </span>
                                    </div>
                                    {svc.description && (
                                        <p className="text-xs text-[#9ba3af]">
                                            {svc.description}
                                        </p>
                                    )}
                                    <div className="grid grid-cols-3 gap-2 rounded-[2px] bg-[#0e1013] p-2.5 font-mono text-xs">
                                        <div>
                                            <p className="text-[10px] text-[#717b8f]">
                                                Con cita
                                            </p>
                                            <p className="font-bold text-emerald-400">
                                                $
                                                {svc.appointment_price.toFixed(
                                                    2,
                                                )}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-[#717b8f]">
                                                Sin cita
                                            </p>
                                            <p className="font-bold text-[#f59e0b]">
                                                ${svc.walk_in_price.toFixed(2)}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-[#717b8f]">
                                                Duración
                                            </p>
                                            <p className="font-bold text-[#f9fafb]">
                                                {svc.duration_minutes} min
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-4 flex items-center justify-between border-t border-[#262a34] pt-3">
                                    <button
                                        type="button"
                                        onClick={() => openEdit(svc)}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#f59e0b] hover:underline"
                                    >
                                        <Pencil className="h-3.5 w-3.5" />
                                        Editar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.patch(
                                                `/admin/servicios/${svc.id}/estado`,
                                            )
                                        }
                                        className="text-xs text-[#9ba3af] hover:text-[#f9fafb]"
                                    >
                                        {svc.is_active
                                            ? 'Desactivar'
                                            : 'Activar'}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <form
                        onSubmit={handleSubmit}
                        className="w-full max-w-md space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5"
                    >
                        <div className="flex items-center justify-between border-b border-[#262a34] pb-3">
                            <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                {editing ? 'Editar servicio' : 'Nuevo servicio'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="text-[#9ba3af] hover:text-[#f9fafb]"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="space-y-3">
                            <div>
                                <Label className="text-xs text-[#e2e4e9]">
                                    Nombre
                                </Label>
                                <Input
                                    required
                                    value={form.data.name}
                                    onChange={(e) =>
                                        form.setData('name', e.target.value)
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label className="text-xs text-[#e2e4e9]">
                                        Categoría
                                    </Label>
                                    <Input
                                        value={form.data.category}
                                        onChange={(e) =>
                                            form.setData(
                                                'category',
                                                e.target.value,
                                            )
                                        }
                                        className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                    />
                                </div>
                                <div>
                                    <Label className="text-xs text-[#e2e4e9]">
                                        Duración (min)
                                    </Label>
                                    <Input
                                        type="number"
                                        min="5"
                                        required
                                        value={form.data.duration_minutes}
                                        onChange={(e) =>
                                            form.setData(
                                                'duration_minutes',
                                                e.target.value,
                                            )
                                        }
                                        className="rounded-[2px] border-[#262a34] bg-[#0e1013] font-mono text-[#f9fafb]"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label className="text-xs text-[#e2e4e9]">
                                        Precio con cita ($)
                                    </Label>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        required
                                        value={form.data.appointment_price}
                                        onChange={(e) =>
                                            form.setData(
                                                'appointment_price',
                                                e.target.value,
                                            )
                                        }
                                        className="rounded-[2px] border-[#262a34] bg-[#0e1013] font-mono text-[#f9fafb]"
                                    />
                                </div>
                                <div>
                                    <Label className="text-xs text-[#e2e4e9]">
                                        Precio sin cita ($)
                                    </Label>
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        required
                                        value={form.data.walk_in_price}
                                        onChange={(e) =>
                                            form.setData(
                                                'walk_in_price',
                                                e.target.value,
                                            )
                                        }
                                        className="rounded-[2px] border-[#262a34] bg-[#0e1013] font-mono text-[#f9fafb]"
                                    />
                                </div>
                            </div>
                            <div>
                                <Label className="text-xs text-[#e2e4e9]">
                                    Días sugeridos de regreso (opcional)
                                </Label>
                                <Input
                                    type="number"
                                    min="1"
                                    value={form.data.suggested_return_days}
                                    onChange={(e) =>
                                        form.setData(
                                            'suggested_return_days',
                                            e.target.value,
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] font-mono text-[#f9fafb]"
                                />
                            </div>
                            <div>
                                <Label className="text-xs text-[#e2e4e9]">
                                    Descripción
                                </Label>
                                <Input
                                    value={form.data.description}
                                    onChange={(e) =>
                                        form.setData(
                                            'description',
                                            e.target.value,
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setShowModal(false)}
                                className="rounded-[2px] border-[#3d4452] bg-[#1a1e26] text-[#e2e4e9]"
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing}
                                className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                {editing ? 'Guardar cambios' : 'Crear servicio'}
                            </Button>
                        </div>
                    </form>
                </div>
            )}
        </>
    );
}
