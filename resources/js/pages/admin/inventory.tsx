import { Head, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDownCircle,
    ArrowUpCircle,
    Edit2,
    History,
    Package,
    Plus,
    Power,
    SlidersHorizontal,
    Wrench,
    X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';

type ProductItem = {
    id: number;
    name: string;
    type: 'retail' | 'supply';
    type_label: string;
    description: string | null;
    photo_path: string | null;
    category: string | null;
    price: number | null;
    stock: number;
    stock_reserved: number;
    available_stock: number;
    min_stock: number;
    unit: string;
    supplier_name: string | null;
    is_active: boolean;
    is_low_stock: boolean;
};

type MovementItem = {
    id: number;
    type: string;
    type_label: string;
    quantity: number;
    stock_after: number;
    detail: string | null;
    user_name: string;
    created_at: string | null;
};

type Props = {
    initialTab: string;
    products: ProductItem[];
};

export default function AdminInventory({ initialTab, products }: Props) {
    const [tab, setTab] = useState<'retail' | 'supply'>(
        initialTab === 'supply' ? 'supply' : 'retail',
    );
    const [showFormModal, setShowFormModal] = useState(false);
    const [editing, setEditing] = useState<ProductItem | null>(null);
    const [formType, setFormType] = useState<'retail' | 'supply'>('retail');
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState('');
    const [price, setPrice] = useState('');
    const [stock, setStock] = useState('0');
    const [minStock, setMinStock] = useState('3');
    const [unit, setUnit] = useState('pz');
    const [supplierName, setSupplierName] = useState('');
    const [photoFile, setPhotoFile] = useState<File | null>(null);

    const [movementTarget, setMovementTarget] = useState<ProductItem | null>(
        null,
    );
    const [movementType, setMovementType] = useState<
        'in' | 'out' | 'adjustment'
    >('in');
    const [movementQty, setMovementQty] = useState('1');
    const [movementDetail, setMovementDetail] = useState('');

    const [historyTarget, setHistoryTarget] = useState<ProductItem | null>(
        null,
    );
    const [movements, setMovements] = useState<MovementItem[]>([]);
    const [loadingHistory, setLoadingHistory] = useState(false);

    const filtered = products.filter((p) => p.type === tab);

    const openCreate = (type: 'retail' | 'supply') => {
        setEditing(null);
        setFormType(type);
        setName('');
        setDescription('');
        setCategory('');
        setPrice('');
        setStock('0');
        setMinStock('3');
        setUnit('pz');
        setSupplierName('');
        setPhotoFile(null);
        setShowFormModal(true);
    };

    const openEdit = (item: ProductItem) => {
        setEditing(item);
        setFormType(item.type);
        setName(item.name);
        setDescription(item.description ?? '');
        setCategory(item.category ?? '');
        setPrice(item.price !== null ? String(item.price) : '');
        setStock(String(item.stock));
        setMinStock(String(item.min_stock));
        setUnit(item.unit);
        setSupplierName(item.supplier_name ?? '');
        setPhotoFile(null);
        setShowFormModal(true);
    };

    const submitProduct = (e: FormEvent) => {
        e.preventDefault();
        const formData = new FormData();
        formData.append('name', name);
        formData.append('type', formType);
        formData.append('description', description);
        formData.append('category', category);
        if (formType === 'retail') {
            formData.append('price', price || '0');
        }
        if (!editing) {
            formData.append('stock', stock || '0');
        }
        formData.append('min_stock', minStock || '0');
        formData.append('unit', unit || 'pz');
        formData.append('supplier_name', supplierName);
        if (photoFile) {
            formData.append('photo', photoFile);
        }

        const url = editing
            ? `/admin/inventario/${editing.id}`
            : '/admin/inventario';

        router.post(url, formData, {
            forceFormData: true,
            onSuccess: () => setShowFormModal(false),
        });
    };

    const openMovement = (
        item: ProductItem,
        type: 'in' | 'out' | 'adjustment',
    ) => {
        setMovementTarget(item);
        setMovementType(type);
        setMovementQty(type === 'adjustment' ? String(item.stock) : '1');
        setMovementDetail('');
    };

    const submitMovement = (e: FormEvent) => {
        e.preventDefault();
        if (!movementTarget) return;

        router.post(
            `/admin/inventario/${movementTarget.id}/movimiento`,
            {
                type: movementType,
                quantity: Number(movementQty),
                detail: movementDetail,
            },
            {
                onSuccess: () => setMovementTarget(null),
            },
        );
    };

    const openHistory = async (item: ProductItem) => {
        setHistoryTarget(item);
        setLoadingHistory(true);
        try {
            const res = await fetch(`/admin/inventario/${item.id}/movimientos`);
            const data = await res.json();
            setMovements(data.movements ?? []);
        } finally {
            setLoadingHistory(false);
        }
    };

    return (
        <>
            <Head title="Inventario y productos — Administrador" />

            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Inventario y productos
                        </h1>
                        <p className="text-sm text-[#9ba3af]">
                            Productos a la venta en tienda e insumos internos de
                            trabajo.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => openCreate('retail')}
                            className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                        >
                            <Plus className="h-4 w-4" />
                            Nuevo producto
                        </button>
                        <button
                            type="button"
                            onClick={() => openCreate('supply')}
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-4 py-2 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                        >
                            <Plus className="h-4 w-4 text-[#f59e0b]" />
                            Nuevo insumo
                        </button>
                    </div>
                </div>

                {/* Tabs */}
                <div className="inline-flex rounded-[2px] border border-[#262a34] bg-[#14171d] p-1">
                    <button
                        type="button"
                        onClick={() => setTab('retail')}
                        className={`inline-flex items-center gap-2 rounded-[2px] px-4 py-1.5 text-xs font-semibold ${
                            tab === 'retail'
                                ? 'bg-[#f59e0b] text-[#0e1013]'
                                : 'text-[#9ba3af] hover:text-[#f9fafb]'
                        }`}
                    >
                        <Package className="h-3.5 w-3.5" />
                        Productos a la venta
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('supply')}
                        className={`inline-flex items-center gap-2 rounded-[2px] px-4 py-1.5 text-xs font-semibold ${
                            tab === 'supply'
                                ? 'bg-[#f59e0b] text-[#0e1013]'
                                : 'text-[#9ba3af] hover:text-[#f9fafb]'
                        }`}
                    >
                        <Wrench className="h-3.5 w-3.5" />
                        Insumos internos
                    </button>
                </div>

                {filtered.length === 0 ? (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center text-sm text-[#9ba3af]">
                        No hay artículos registrados en esta categoría.
                    </div>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {filtered.map((item) => (
                            <div
                                key={item.id}
                                className={`flex flex-col justify-between rounded-[4px] border bg-[#14171d] p-4 ${
                                    item.is_low_stock
                                        ? 'border-amber-500/60'
                                        : 'border-[#262a34]'
                                } ${!item.is_active ? 'opacity-60' : ''}`}
                            >
                                <div className="space-y-3">
                                    <div className="flex items-start gap-3">
                                        {item.photo_path ? (
                                            <img
                                                src={item.photo_path}
                                                alt={item.name}
                                                className="h-14 w-14 shrink-0 rounded-[2px] border border-[#262a34] object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[2px] border border-[#262a34] bg-[#0e1013] text-[#717b8f]">
                                                <Package className="h-6 w-6" />
                                            </div>
                                        )}

                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-start justify-between gap-2">
                                                <h3 className="truncate font-display text-base font-bold text-[#f9fafb]">
                                                    {item.name}
                                                </h3>
                                                {item.is_low_stock && (
                                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-[2px] bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                                                        <AlertTriangle className="h-3 w-3" />
                                                        Bajo
                                                    </span>
                                                )}
                                            </div>

                                            <p className="text-xs text-[#9ba3af]">
                                                {item.category ||
                                                    'Sin categoría'}
                                                {item.supplier_name &&
                                                    ` · Prov: ${item.supplier_name}`}
                                            </p>

                                            {item.type === 'retail' &&
                                                item.price !== null && (
                                                    <p className="mt-1 font-mono text-sm font-bold text-[#f59e0b]">
                                                        ${item.price.toFixed(2)}{' '}
                                                        MXN
                                                    </p>
                                                )}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-3 gap-2 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-2.5 text-center font-mono text-xs">
                                        <div>
                                            <p className="text-[10px] text-[#717b8f]">
                                                Stock
                                            </p>
                                            <p className="font-bold text-[#f9fafb]">
                                                {item.stock} {item.unit}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-[#717b8f]">
                                                Apartado
                                            </p>
                                            <p className="font-bold text-[#f59e0b]">
                                                {item.stock_reserved}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-[#717b8f]">
                                                Mínimo
                                            </p>
                                            <p className="font-bold text-[#9ba3af]">
                                                {item.min_stock}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#262a34] pt-3">
                                    <button
                                        type="button"
                                        onClick={() => openMovement(item, 'in')}
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"
                                    >
                                        <ArrowUpCircle className="h-3.5 w-3.5" />
                                        Entrada
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            openMovement(item, 'out')
                                        }
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-300"
                                    >
                                        <ArrowDownCircle className="h-3.5 w-3.5" />
                                        Salida
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            openMovement(item, 'adjustment')
                                        }
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-[11px] font-semibold text-[#e2e4e9]"
                                    >
                                        <SlidersHorizontal className="h-3.5 w-3.5" />
                                        Ajustar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => openEdit(item)}
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-[11px] text-[#e2e4e9]"
                                    >
                                        <Edit2 className="h-3.5 w-3.5" />
                                        Editar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => void openHistory(item)}
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-[11px] text-[#e2e4e9]"
                                    >
                                        <History className="h-3.5 w-3.5" />
                                        Historial
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.patch(
                                                `/admin/inventario/${item.id}/estado`,
                                            )
                                        }
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-[11px] text-[#f59e0b]"
                                    >
                                        <Power className="h-3.5 w-3.5" />
                                        {item.is_active
                                            ? 'Desactivar'
                                            : 'Activar'}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Modal Crear/Editar */}
            {showFormModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <div className="w-full max-w-lg rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                {editing
                                    ? `Editar ${editing.name}`
                                    : formType === 'retail'
                                      ? 'Nuevo producto a la venta'
                                      : 'Nuevo insumo interno'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setShowFormModal(false)}
                                className="text-[#9ba3af] hover:text-[#f9fafb]"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <form onSubmit={submitProduct} className="space-y-3">
                            <div>
                                <label className="mb-1 block text-xs text-[#e2e4e9]">
                                    Nombre
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                />
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs text-[#e2e4e9]">
                                        Categoría
                                    </label>
                                    <input
                                        type="text"
                                        value={category}
                                        onChange={(e) =>
                                            setCategory(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs text-[#e2e4e9]">
                                        Proveedor (informativo)
                                    </label>
                                    <input
                                        type="text"
                                        value={supplierName}
                                        onChange={(e) =>
                                            setSupplierName(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                    />
                                </div>
                            </div>

                            {formType === 'retail' && (
                                <div>
                                    <label className="mb-1 block text-xs text-[#e2e4e9]">
                                        Precio de venta (MXN)
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        required
                                        value={price}
                                        onChange={(e) =>
                                            setPrice(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                    />
                                </div>
                            )}

                            <div className="grid gap-3 sm:grid-cols-3">
                                {!editing && (
                                    <div>
                                        <label className="mb-1 block text-xs text-[#e2e4e9]">
                                            Stock inicial
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            required
                                            value={stock}
                                            onChange={(e) =>
                                                setStock(e.target.value)
                                            }
                                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                        />
                                    </div>
                                )}
                                <div>
                                    <label className="mb-1 block text-xs text-[#e2e4e9]">
                                        Existencia mínima
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        required
                                        value={minStock}
                                        onChange={(e) =>
                                            setMinStock(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs text-[#e2e4e9]">
                                        Unidad (pz, ml, kg)
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={unit}
                                        onChange={(e) =>
                                            setUnit(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                    />
                                </div>
                            </div>

                            {formType === 'retail' && (
                                <>
                                    <div>
                                        <label className="mb-1 block text-xs text-[#e2e4e9]">
                                            Descripción
                                        </label>
                                        <textarea
                                            rows={2}
                                            value={description}
                                            onChange={(e) =>
                                                setDescription(e.target.value)
                                            }
                                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1 block text-xs text-[#e2e4e9]">
                                            Fotografía
                                        </label>
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(e) =>
                                                setPhotoFile(
                                                    e.target.files?.[0] ?? null,
                                                )
                                            }
                                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#9ba3af]"
                                        />
                                    </div>
                                </>
                            )}

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowFormModal(false)}
                                    className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-4 py-2 text-xs font-semibold text-[#e2e4e9]"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013]"
                                >
                                    Guardar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Movimiento */}
            {movementTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <div className="w-full max-w-md rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                {movementType === 'in'
                                    ? 'Registrar entrada'
                                    : movementType === 'out'
                                      ? 'Registrar salida'
                                      : 'Ajustar inventario'}{' '}
                                — {movementTarget.name}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setMovementTarget(null)}
                                className="text-[#9ba3af]"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <form onSubmit={submitMovement} className="space-y-3">
                            <div>
                                <label className="mb-1 block text-xs text-[#e2e4e9]">
                                    {movementType === 'adjustment'
                                        ? `Existencia final real (actual: ${movementTarget.stock}, apartado: ${movementTarget.stock_reserved})`
                                        : `Cantidad (${movementTarget.unit})`}
                                </label>
                                <input
                                    type="number"
                                    min={movementType === 'adjustment' ? 0 : 1}
                                    required
                                    value={movementQty}
                                    onChange={(e) =>
                                        setMovementQty(e.target.value)
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs text-[#e2e4e9]">
                                    Detalle / motivo
                                </label>
                                <input
                                    type="text"
                                    value={movementDetail}
                                    onChange={(e) =>
                                        setMovementDetail(e.target.value)
                                    }
                                    placeholder="Ej. Compra a proveedor, uso interno, conteo físico"
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                />
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setMovementTarget(null)}
                                    className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-4 py-2 text-xs text-[#e2e4e9]"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013]"
                                >
                                    Confirmar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Historial */}
            {historyTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <div className="w-full max-w-xl rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                Historial de movimientos — {historyTarget.name}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setHistoryTarget(null)}
                                className="text-[#9ba3af]"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {loadingHistory ? (
                            <p className="py-6 text-center text-xs text-[#9ba3af]">
                                Cargando historial...
                            </p>
                        ) : movements.length === 0 ? (
                            <p className="py-6 text-center text-xs text-[#9ba3af]">
                                Sin movimientos registrados.
                            </p>
                        ) : (
                            <div className="max-h-96 space-y-2 overflow-y-auto">
                                {movements.map((m) => (
                                    <div
                                        key={m.id}
                                        className="flex items-center justify-between rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs"
                                    >
                                        <div>
                                            <p className="font-semibold text-[#f9fafb]">
                                                {m.type_label}
                                            </p>
                                            <p className="text-[#9ba3af]">
                                                {m.detail || '-'} ·{' '}
                                                {m.user_name}
                                            </p>
                                        </div>
                                        <div className="text-right font-mono">
                                            <p
                                                className={
                                                    m.quantity >= 0
                                                        ? 'font-bold text-emerald-400'
                                                        : 'font-bold text-red-400'
                                                }
                                            >
                                                {m.quantity >= 0
                                                    ? `+${m.quantity}`
                                                    : m.quantity}
                                            </p>
                                            <p className="text-[10px] text-[#717b8f]">
                                                Stock: {m.stock_after} ·{' '}
                                                {m.created_at}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
