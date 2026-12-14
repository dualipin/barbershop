import { Head, router } from '@inertiajs/react';
import {
    Camera,
    Eye,
    EyeOff,
    Plus,
    Trash2,
    Upload,
    User,
    X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';

type PhotoItem = {
    id: number;
    photo_path: string;
    title: string | null;
    barber_id: number;
    barber_name: string;
    service_id: number;
    service_name: string;
    uploaded_by: string;
    is_visible: boolean;
    created_at: string | null;
};

type BarberOption = {
    id: number;
    name: string;
    avatar_path: string | null;
    service_ids: number[];
};

type ServiceOption = {
    id: number;
    name: string;
};

type Props = {
    photos: PhotoItem[];
    barbers: BarberOption[];
    services: ServiceOption[];
};

export default function AdminGallery({ photos, barbers, services }: Props) {
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [barberId, setBarberId] = useState(
        barbers[0] ? String(barbers[0].id) : '',
    );
    const [serviceId, setServiceId] = useState(
        services[0] ? String(services[0].id) : '',
    );
    const [title, setTitle] = useState('');
    const [photoFile, setPhotoFile] = useState<File | null>(null);

    const handleUpload = (e: FormEvent) => {
        e.preventDefault();
        if (!photoFile) return;

        const formData = new FormData();
        formData.append('barber_id', barberId);
        formData.append('service_id', serviceId);
        if (title.trim() !== '') {
            formData.append('title', title.trim());
        }
        formData.append('photo', photoFile);

        router.post('/admin/galeria', formData, {
            forceFormData: true,
            onSuccess: () => {
                setShowUploadModal(false);
                setTitle('');
                setPhotoFile(null);
            },
        });
    };

    const handleAvatarChange = (barberIdTarget: number, file: File | null) => {
        if (!file) return;
        const formData = new FormData();
        formData.append('avatar', file);
        router.post(
            `/admin/galeria/barberos/${barberIdTarget}/foto`,
            formData,
            {
                forceFormData: true,
            },
        );
    };

    return (
        <>
            <Head title="Galería — Administrador" />

            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Galería y fotos del equipo
                        </h1>
                        <p className="text-sm text-[#9ba3af]">
                            Modera el portafolio público y actualiza las fotos
                            de perfil de los barberos.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowUploadModal(true)}
                        className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        <Plus className="h-4 w-4" />
                        Subir foto de corte
                    </button>
                </div>

                {/* Fotos de perfil de barberos */}
                {barbers.length > 0 && (
                    <section className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                        <h2 className="font-display text-sm font-bold text-[#f9fafb]">
                            Fotos de perfil de barberos
                        </h2>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            {barbers.map((b) => (
                                <div
                                    key={b.id}
                                    className="flex items-center justify-between gap-3 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-3"
                                >
                                    <div className="flex min-w-0 items-center gap-2.5">
                                        {b.avatar_path ? (
                                            <img
                                                src={b.avatar_path}
                                                alt={b.name}
                                                className="h-10 w-10 shrink-0 rounded-[2px] object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] bg-[#14171d] text-[#717b8f]">
                                                <User className="h-5 w-5" />
                                            </div>
                                        )}
                                        <span className="truncate text-xs font-semibold text-[#f9fafb]">
                                            {b.name}
                                        </span>
                                    </div>
                                    <label className="cursor-pointer rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2 py-1 text-[10px] font-semibold text-[#f59e0b] hover:border-[#f59e0b]">
                                        <Upload className="mr-1 inline h-3 w-3" />
                                        Cambiar
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) =>
                                                handleAvatarChange(
                                                    b.id,
                                                    e.target.files?.[0] ?? null,
                                                )
                                            }
                                        />
                                    </label>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* Portafolio */}
                {photos.length === 0 ? (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center text-sm text-[#9ba3af]">
                        Aún no hay fotografías en la galería.
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {photos.map((photo) => (
                            <div
                                key={photo.id}
                                className={`overflow-hidden rounded-[4px] border border-[#262a34] bg-[#14171d] ${
                                    !photo.is_visible ? 'opacity-60' : ''
                                }`}
                            >
                                <div className="aspect-[4/3] bg-[#0e1013]">
                                    <img
                                        src={photo.photo_path}
                                        alt={photo.title || photo.service_name}
                                        className="h-full w-full object-cover"
                                    />
                                </div>
                                <div className="space-y-2 p-4">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="font-display text-sm font-bold text-[#f9fafb]">
                                                {photo.service_name}
                                            </p>
                                            <p className="flex items-center gap-1 text-xs text-[#9ba3af]">
                                                <Camera className="h-3 w-3 text-[#f59e0b]" />
                                                {photo.barber_name}
                                            </p>
                                        </div>
                                        <span
                                            className={`rounded-[2px] px-2 py-0.5 font-mono text-[10px] ${
                                                photo.is_visible
                                                    ? 'bg-emerald-500/15 text-emerald-300'
                                                    : 'bg-zinc-700/40 text-[#9ba3af]'
                                            }`}
                                        >
                                            {photo.is_visible
                                                ? 'Visible'
                                                : 'Oculta'}
                                        </span>
                                    </div>

                                    <div className="flex gap-2 border-t border-[#262a34] pt-2.5">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.patch(
                                                    `/admin/galeria/${photo.id}/visibilidad`,
                                                )
                                            }
                                            className="inline-flex flex-1 items-center justify-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1.5 text-[11px] font-semibold text-[#e2e4e9]"
                                        >
                                            {photo.is_visible ? (
                                                <>
                                                    <EyeOff className="h-3.5 w-3.5" />
                                                    Ocultar
                                                </>
                                            ) : (
                                                <>
                                                    <Eye className="h-3.5 w-3.5" />
                                                    Mostrar
                                                </>
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.delete(
                                                    `/admin/galeria/${photo.id}`,
                                                )
                                            }
                                            className="inline-flex items-center gap-1 rounded-[2px] border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-[11px] text-red-300"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            Eliminar
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {showUploadModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <div className="w-full max-w-md rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                                Subir fotografía de corte
                            </h2>
                            <button
                                type="button"
                                onClick={() => setShowUploadModal(false)}
                                className="text-[#9ba3af]"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <form onSubmit={handleUpload} className="space-y-3">
                            <div>
                                <label className="mb-1 block text-xs text-[#e2e4e9]">
                                    Barbero autor
                                </label>
                                <select
                                    value={barberId}
                                    onChange={(e) =>
                                        setBarberId(e.target.value)
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                >
                                    {barbers.map((b) => (
                                        <option key={b.id} value={b.id}>
                                            {b.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs text-[#e2e4e9]">
                                    Servicio / Corte del catálogo
                                </label>
                                <select
                                    value={serviceId}
                                    onChange={(e) =>
                                        setServiceId(e.target.value)
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                                >
                                    {services.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs text-[#e2e4e9]">
                                    Título breve (opcional)
                                </label>
                                <input
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder="Ej. Mid fade con navaja"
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
                                    required
                                    onChange={(e) =>
                                        setPhotoFile(
                                            e.target.files?.[0] ?? null,
                                        )
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#9ba3af]"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowUploadModal(false)}
                                    className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-4 py-2 text-xs text-[#e2e4e9]"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013]"
                                >
                                    Publicar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
