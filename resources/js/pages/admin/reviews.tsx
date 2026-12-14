import { Head, router } from '@inertiajs/react';
import { Eye, EyeOff, MessageSquareReply, Star, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';

type ReviewItem = {
    id: number;
    client_name: string;
    barber_id: number;
    barber_name: string;
    service_name: string;
    rating: number;
    comment: string | null;
    admin_reply: string | null;
    admin_replied_at: string | null;
    is_visible: boolean;
    created_at: string | null;
};

type BarberOption = {
    id: number;
    name: string;
};

type Props = {
    reviews: ReviewItem[];
    barbers: BarberOption[];
    selectedBarberId: number | null;
    overallAverage: number | null;
    totalCount: number;
};

export default function AdminReviews({
    reviews,
    barbers,
    selectedBarberId,
    overallAverage,
    totalCount,
}: Props) {
    const [replyingId, setReplyingId] = useState<number | null>(null);
    const [replyText, setReplyText] = useState('');

    const handleFilter = (barberId: string) => {
        router.get('/admin/resenas', barberId ? { barber_id: barberId } : {}, {
            preserveState: true,
        });
    };

    const submitReply = (e: FormEvent, reviewId: number) => {
        e.preventDefault();
        router.post(
            `/admin/resenas/${reviewId}/responder`,
            { admin_reply: replyText },
            {
                onSuccess: () => {
                    setReplyingId(null);
                    setReplyText('');
                },
            },
        );
    };

    return (
        <>
            <Head title="Reseñas — Administrador" />

            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Reseñas de clientes
                        </h1>
                        <p className="text-sm text-[#9ba3af]">
                            Responde públicamente o modera calificaciones de los
                            servicios.
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] px-4 py-2 text-right">
                            <p className="font-mono text-[10px] text-[#717b8f] uppercase">
                                Promedio general
                            </p>
                            <p className="flex items-center justify-end gap-1 font-mono text-lg font-bold text-[#f59e0b]">
                                <Star className="h-4 w-4 fill-[#f59e0b]" />
                                {overallAverage ?? '-'} ({totalCount})
                            </p>
                        </div>

                        <select
                            value={
                                selectedBarberId ? String(selectedBarberId) : ''
                            }
                            onChange={(e) => handleFilter(e.target.value)}
                            className="rounded-[2px] border border-[#262a34] bg-[#14171d] px-3 py-2 text-xs text-[#f9fafb]"
                        >
                            <option value="">Todos los barberos</option>
                            {barbers.map((b) => (
                                <option key={b.id} value={b.id}>
                                    {b.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {reviews.length === 0 ? (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center text-sm text-[#9ba3af]">
                        No hay reseñas registradas con este filtro.
                    </div>
                ) : (
                    <div className="space-y-3">
                        {reviews.map((rev) => (
                            <div
                                key={rev.id}
                                className={`space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4 ${
                                    !rev.is_visible ? 'opacity-60' : ''
                                }`}
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="font-display text-sm font-bold text-[#f9fafb]">
                                                {rev.client_name}
                                            </span>
                                            <span className="text-xs text-[#9ba3af]">
                                                → {rev.barber_name} (
                                                {rev.service_name})
                                            </span>
                                        </div>
                                        <div className="mt-1 flex items-center gap-1 text-[#f59e0b]">
                                            {Array.from({
                                                length: rev.rating,
                                            }).map((_, idx) => (
                                                <Star
                                                    key={idx}
                                                    className="h-3.5 w-3.5 fill-[#f59e0b]"
                                                />
                                            ))}
                                            <span className="ml-2 font-mono text-[11px] text-[#717b8f]">
                                                {rev.created_at}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setReplyingId(rev.id);
                                                setReplyText(
                                                    rev.admin_reply ?? '',
                                                );
                                            }}
                                            className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-[11px] font-semibold text-[#f59e0b]"
                                        >
                                            <MessageSquareReply className="h-3.5 w-3.5" />
                                            Responder
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.patch(
                                                    `/admin/resenas/${rev.id}/visibilidad`,
                                                )
                                            }
                                            className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-[11px] text-[#e2e4e9]"
                                        >
                                            {rev.is_visible ? (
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
                                                    `/admin/resenas/${rev.id}`,
                                                )
                                            }
                                            className="inline-flex items-center gap-1 rounded-[2px] border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] text-red-300"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            Eliminar
                                        </button>
                                    </div>
                                </div>

                                {rev.comment && (
                                    <p className="text-sm text-[#e2e4e9]">
                                        {rev.comment}
                                    </p>
                                )}

                                {rev.admin_reply && replyingId !== rev.id && (
                                    <div className="border-l-2 border-[#f59e0b] pl-3 text-xs text-[#9ba3af]">
                                        <span className="font-semibold text-[#f59e0b]">
                                            Respuesta pública:{' '}
                                        </span>
                                        {rev.admin_reply}
                                    </div>
                                )}

                                {replyingId === rev.id && (
                                    <form
                                        onSubmit={(e) => submitReply(e, rev.id)}
                                        className="space-y-2 border-t border-[#262a34] pt-3"
                                    >
                                        <textarea
                                            rows={2}
                                            required
                                            value={replyText}
                                            onChange={(e) =>
                                                setReplyText(e.target.value)
                                            }
                                            placeholder="Escribe tu respuesta pública..."
                                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-xs text-[#f9fafb]"
                                        />
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setReplyingId(null)
                                                }
                                                className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1 text-xs text-[#e2e4e9]"
                                            >
                                                Cancelar
                                            </button>
                                            <button
                                                type="submit"
                                                className="rounded-[2px] bg-[#f59e0b] px-3 py-1 text-xs font-bold text-[#0e1013]"
                                            >
                                                Guardar respuesta
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}
