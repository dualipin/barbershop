import { Head, router } from '@inertiajs/react';
import { Edit2, Percent, Plus, Power, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

type PromotionItem = {
    id: number;
    name: string;
    description: string | null;
    type: string;
    type_label: string;
    value: number;
    coupon_code: string | null;
    starts_at: string;
    ends_at: string;
    max_uses: number | null;
    uses_count: number;
    image_path: string | null;
    applies_to_all: boolean;
    is_active: boolean;
    service_ids: number[];
    product_ids: number[];
};

type OptionItem = {
    id: number;
    name: string;
};

type Props = {
    promotions: PromotionItem[];
    services: OptionItem[];
    products: OptionItem[];
    promotionTypes: Array<{ value: string; label: string }>;
};

export default function AdminPromotions({
    promotions,
    services,
    products,
    promotionTypes,
}: Props) {
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState<PromotionItem | null>(null);

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [type, setType] = useState('percentage');
    const [value, setValue] = useState('15');
    const [couponCode, setCouponCode] = useState('');
    const [startsAt, setStartsAt] = useState(
        new Date().toISOString().slice(0, 10),
    );
    const [endsAt, setEndsAt] = useState(
        new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    );
    const [maxUses, setMaxUses] = useState('');
    const [appliesToAll, setAppliesToAll] = useState(true);
    const [serviceIds, setServiceIds] = useState<number[]>([]);
    const [productIds, setProductIds] = useState<number[]>([]);
    const [imageFile, setImageFile] = useState<File | null>(null);

    const openCreate = () => {
        setEditing(null);
        setName('');
        setDescription('');
        setType('percentage');
        setValue('15');
        setCouponCode('');
        setStartsAt(new Date().toISOString().slice(0, 10));
        setEndsAt(
            new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        );
        setMaxUses('');
        setAppliesToAll(true);
        setServiceIds([]);
        setProductIds([]);
        setImageFile(null);
        setShowModal(true);
    };

    const openEdit = (promo: PromotionItem) => {
        setEditing(promo);
        setName(promo.name);
        setDescription(promo.description ?? '');
        setType(promo.type);
        setValue(String(promo.value));
        setCouponCode(promo.coupon_code ?? '');
        setStartsAt(promo.starts_at);
        setEndsAt(promo.ends_at);
        setMaxUses(promo.max_uses !== null ? String(promo.max_uses) : '');
        setAppliesToAll(promo.applies_to_all);
        setServiceIds(promo.service_ids);
        setProductIds(promo.product_ids);
        setImageFile(null);
        setShowModal(true);
    };

    const toggleId = (
        list: number[],
        id: number,
        setter: (v: number[]) => void,
    ) => {
        setter(
            list.includes(id) ? list.filter((i) => i !== id) : [...list, id],
        );
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        const formData = new FormData();
        formData.append('name', name);
        formData.append('description', description);
        formData.append('type', type);
        formData.append('value', value || '0');
        if (couponCode.trim() !== '') {
            formData.append('coupon_code', couponCode.trim().toUpperCase());
        }
        formData.append('starts_at', startsAt);
        formData.append('ends_at', endsAt);
        if (maxUses !== '') {
            formData.append('max_uses', maxUses);
        }
        formData.append('applies_to_all', appliesToAll ? '1' : '0');
        if (!appliesToAll) {
            serviceIds.forEach((id) =>
                formData.append('service_ids[]', String(id)),
            );
            productIds.forEach((id) =>
                formData.append('product_ids[]', String(id)),
            );
        }
        if (imageFile) {
            formData.append('image', imageFile);
        }

        const url = editing
            ? `/admin/promociones/${editing.id}`
            : '/admin/promociones';

        router.post(url, formData, {
            forceFormData: true,
            onSuccess: () => setShowModal(false),
        });
    };

    return (
        <>
            <Head title="Promociones — Administrador" />

            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Promociones y cupones
                        </h1>
                        <p className="text-sm text-[#9ba3af]">
                            Visibles únicamente en la página pública y sesión
                            del cliente. Se aplican automáticamente o por cupón
                            en cobro rápido.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openCreate}
                        className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        <Plus className="h-4 w-4" />
                        Nueva promoción
                    </button>
                </div>

                {promotions.length === 0 ? (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center text-sm text-[#9ba3af]">
                        Aún no has creado promociones.
                    </div>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {promotions.map((promo) => (
                            <div
                                key={promo.id}
                                className={`flex flex-col justify-between rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 ${
                                    !promo.is_active ? 'opacity-60' : ''
                                }`}
                            >
                                <div className="space-y-2.5">
                                    {promo.image_path && (
                                        <img
                                            src={promo.image_path}
                                            alt={promo.name}
                                            className="h-32 w-full rounded-[2px] object-cover"
                                        />
                                    )}
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#f59e0b]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#f59e0b]">
                                            <Percent className="h-3 w-3" />
                                            {promo.type_label}
                                        </span>
                                        <span className="font-mono text-[11px] text-[#9ba3af]">
                                            Usos: {promo.uses_count}
                                            {promo.max_uses !== null
                                                ? `/${promo.max_uses}`
                                                : ''}
                                        </span>
                                    </div>
                                    <h3 className="font-display text-lg font-bold text-[#f9fafb]">
                                        {promo.name}
                                    </h3>
                                    {promo.description && (
                                        <p className="text-xs text-[#9ba3af]">
                                            {promo.description}
                                        </p>
                                    )}
                                    <p className="font-mono text-xs text-[#e2e4e9]">
                                        Vigencia: {promo.starts_at} al{' '}
                                        {promo.ends_at}
                                    </p>
                                    {promo.coupon_code && (
                                        <p className="inline-block rounded-[2px] border border-dashed border-[#f59e0b] px-2 py-0.5 font-mono text-xs font-bold text-[#f59e0b]">
                                            Cupón: {promo.coupon_code}
                                        </p>
                                    )}
                                </div>

                                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#262a34] pt-3">
                                    <button
                                        type="button"
                                        onClick={() => openEdit(promo)}
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-[11px] text-[#e2e4e9]"
                                    >
                                        <Edit2 className="h-3.5 w-3.5" />
                                        Editar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.patch(
                                                `/admin/promociones/${promo.id}/estado`,
                                            )
                                        }
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-[11px] text-[#f59e0b]"
                                    >
                                        <Power className="h-3.5 w-3.5" />
                                        {promo.is_active
                                            ? 'Desactivar'
                                            : 'Activar'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.delete(
                                                `/admin/promociones/${promo.id}`,
                                            )
                                        }
                                        className="inline-flex items-center gap-1 rounded-[2px] border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] text-red-300"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        Eliminar
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                {editing
                                    ? `Editar ${editing.name}`
                                    : 'Nueva promoción'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="text-[#9ba3af]"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-3">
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

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs text-[#e2e4e9]">
                                        Tipo
                                    </label>
                                    <select
                                        value={type}
                                        onChange={(e) =>
                                            setType(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                    >
                                        {promotionTypes.map((t) => (
                                            <option
                                                key={t.value}
                                                value={t.value}
                                            >
                                                {t.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs text-[#e2e4e9]">
                                        Valor (% o $)
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        required
                                        value={value}
                                        onChange={(e) =>
                                            setValue(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                    />
                                </div>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs text-[#e2e4e9]">
                                        Código de cupón (opcional)
                                    </label>
                                    <input
                                        type="text"
                                        value={couponCode}
                                        onChange={(e) =>
                                            setCouponCode(e.target.value)
                                        }
                                        placeholder="Ej. JADHI20"
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 font-mono text-sm text-[#f9fafb] uppercase"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs text-[#e2e4e9]">
                                        Límite de usos (opcional)
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={maxUses}
                                        onChange={(e) =>
                                            setMaxUses(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                    />
                                </div>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs text-[#e2e4e9]">
                                        Inicia
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={startsAt}
                                        onChange={(e) =>
                                            setStartsAt(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs text-[#e2e4e9]">
                                        Termina
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={endsAt}
                                        onChange={(e) =>
                                            setEndsAt(e.target.value)
                                        }
                                        className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                    />
                                </div>
                            </div>

                            <label className="flex items-center gap-2 text-xs text-[#e2e4e9]">
                                <input
                                    type="checkbox"
                                    checked={appliesToAll}
                                    onChange={(e) =>
                                        setAppliesToAll(e.target.checked)
                                    }
                                />
                                Aplica a todos los servicios y productos
                            </label>

                            {!appliesToAll && (
                                <div className="grid gap-3 rounded-[4px] border border-[#262a34] bg-[#0e1013] p-3 sm:grid-cols-2">
                                    <div>
                                        <p className="mb-1 text-xs font-semibold text-[#f59e0b]">
                                            Servicios incluidos
                                        </p>
                                        <div className="max-h-32 space-y-1 overflow-y-auto text-xs">
                                            {services.map((s) => (
                                                <label
                                                    key={s.id}
                                                    className="flex items-center gap-2"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={serviceIds.includes(
                                                            s.id,
                                                        )}
                                                        onChange={() =>
                                                            toggleId(
                                                                serviceIds,
                                                                s.id,
                                                                setServiceIds,
                                                            )
                                                        }
                                                    />
                                                    <span>{s.name}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                    <div>
                                        <p className="mb-1 text-xs font-semibold text-[#f59e0b]">
                                            Productos incluidos
                                        </p>
                                        <div className="max-h-32 space-y-1 overflow-y-auto text-xs">
                                            {products.map((p) => (
                                                <label
                                                    key={p.id}
                                                    className="flex items-center gap-2"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={productIds.includes(
                                                            p.id,
                                                        )}
                                                        onChange={() =>
                                                            toggleId(
                                                                productIds,
                                                                p.id,
                                                                setProductIds,
                                                            )
                                                        }
                                                    />
                                                    <span>{p.name}</span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className="mb-1 block text-xs text-[#e2e4e9]">
                                    Imagen promocional (opcional)
                                </label>
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) =>
                                        setImageFile(
                                            e.target.files?.[0] ?? null,
                                        )
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#9ba3af]"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-4 py-2 text-xs text-[#e2e4e9]"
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
        </>
    );
}
