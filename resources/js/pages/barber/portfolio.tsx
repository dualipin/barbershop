import { Head, router } from '@inertiajs/react';
import { Camera, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';

type PhotoItem = {
    id: number;
    photo_path: string;
    title: string | null;
    service_id: number;
    service_name: string;
    is_visible: boolean;
    created_at: string | null;
};

type ServiceOption = {
    id: number;
    name: string;
};

type Props = {
    photos: PhotoItem[];
    services: ServiceOption[];
};

export default function BarberPortfolio({ photos, services }: Props) {
    const [serviceId, setServiceId] = useState(
        services[0] ? String(services[0].id) : '',
    );
    const [title, setTitle] = useState('');
    const [photoFile, setPhotoFile] = useState<File | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!photoFile || !serviceId) return;

        const formData = new FormData();
        formData.append('service_id', serviceId);
        if (title.trim() !== '') {
            formData.append('title', title.trim());
        }
        formData.append('photo', photoFile);

        setSubmitting(true);
        router.post('/barbero/trabajos', formData, {
            forceFormData: true,
            onSuccess: () => {
                setTitle('');
                setPhotoFile(null);
            },
            onFinish: () => setSubmitting(false),
        });
    };

    return (
        <>
            <Head title="Mis trabajos — Barbero" />

            <div className="space-y-5">
                <div>
                    <h1 className="font-display text-lg font-bold text-[#f9fafb]">
                        Mis trabajos (portafolio)
                    </h1>
                    <p className="text-xs text-[#9ba3af]">
                        Sube fotos de tus cortes vinculadas a un servicio que
                        realizas. Se publican de inmediato en la galería
                        pública.
                    </p>
                </div>

                {services.length === 0 ? (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-5 text-xs text-[#9ba3af]">
                        Aún no tienes servicios asignados en tu perfil. Agrega
                        servicios en "Mi perfil y horario" para publicar
                        trabajos.
                    </div>
                ) : (
                    <form
                        onSubmit={handleSubmit}
                        className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                    >
                        <p className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#f59e0b]">
                            <Plus className="h-4 w-4" />
                            Publicar nuevo corte
                        </p>

                        <div>
                            <label className="mb-1 block text-xs text-[#e2e4e9]">
                                Servicio realizado
                            </label>
                            <select
                                value={serviceId}
                                onChange={(e) => setServiceId(e.target.value)}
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
                                placeholder="Ej. Skin fade con textura"
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                            />
                        </div>

                        <div>
                            <label className="mb-1 flex items-center gap-1.5 text-xs text-[#e2e4e9]">
                                <Camera className="h-3.5 w-3.5 text-[#f59e0b]" />
                                Tomar foto o elegir de galería
                            </label>
                            <input
                                type="file"
                                accept="image/*"
                                capture="environment"
                                required
                                onChange={(e) =>
                                    setPhotoFile(e.target.files?.[0] ?? null)
                                }
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#9ba3af]"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={submitting || !photoFile}
                            className="w-full rounded-[2px] bg-[#f59e0b] px-4 py-2.5 text-xs font-bold text-[#0e1013] disabled:opacity-50"
                        >
                            {submitting
                                ? 'Publicando...'
                                : 'Publicar en galería'}
                        </button>
                    </form>
                )}

                {photos.length > 0 && (
                    <div className="grid grid-cols-2 gap-3">
                        {photos.map((photo) => (
                            <div
                                key={photo.id}
                                className="overflow-hidden rounded-[4px] border border-[#262a34] bg-[#14171d]"
                            >
                                <img
                                    src={photo.photo_path}
                                    alt={photo.title || photo.service_name}
                                    className="aspect-square w-full object-cover"
                                />
                                <div className="space-y-1.5 p-2.5">
                                    <p className="truncate text-xs font-semibold text-[#f9fafb]">
                                        {photo.service_name}
                                    </p>
                                    <div className="flex items-center justify-between text-[10px] text-[#9ba3af]">
                                        <span>{photo.created_at}</span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.delete(
                                                    `/barbero/trabajos/${photo.id}`,
                                                )
                                            }
                                            className="text-red-400 hover:underline"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}
