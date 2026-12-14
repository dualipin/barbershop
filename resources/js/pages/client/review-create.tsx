import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Star } from 'lucide-react';
import { useState, type FormEvent } from 'react';

type Props = {
    saleItemId: number | null;
    appointmentId: number | null;
    serviceName: string;
    barberName: string;
    preselectedRating: number | null;
    alreadyReviewed: boolean;
};

export default function ClientReviewCreate({
    saleItemId,
    appointmentId,
    serviceName,
    barberName,
    preselectedRating,
    alreadyReviewed,
}: Props) {
    const [rating, setRating] = useState<number>(preselectedRating ?? 5);
    const [comment, setComment] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        router.post(
            '/cliente/resenas',
            {
                rating,
                comment: comment.trim() || null,
                sale_item_id: saleItemId,
                appointment_id: appointmentId,
            },
            { onFinish: () => setSubmitting(false) },
        );
    };

    return (
        <>
            <Head title="Calificar visita — Cliente" />

            <div className="mx-auto max-w-lg space-y-6">
                <Link
                    href="/cliente/citas"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9ba3af] hover:text-[#f59e0b]"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Volver a mis citas
                </Link>

                {alreadyReviewed ? (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-6 text-center">
                        <p className="font-display text-base font-bold text-[#f9fafb]">
                            Ya calificaste este servicio
                        </p>
                        <p className="mt-1 text-xs text-[#9ba3af]">
                            Solo se permite una reseña por servicio completado.
                        </p>
                    </div>
                ) : (
                    <form
                        onSubmit={handleSubmit}
                        className="space-y-5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6"
                    >
                        <div>
                            <p className="font-mono text-[11px] text-[#f59e0b] uppercase">
                                Reseña en un toque
                            </p>
                            <h1 className="mt-1 font-display text-xl font-bold text-[#f9fafb]">
                                ¿Cómo te fue con {serviceName}?
                            </h1>
                            <p className="text-xs text-[#9ba3af]">
                                Atendido por {barberName}
                            </p>
                        </div>

                        <div className="flex items-center justify-center gap-2 py-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    type="button"
                                    onClick={() => setRating(star)}
                                    className="rounded-[4px] p-1.5 transition-transform hover:scale-110"
                                    aria-label={`${star} estrellas`}
                                >
                                    <Star
                                        className={`h-9 w-9 ${
                                            star <= rating
                                                ? 'fill-[#f59e0b] text-[#f59e0b]'
                                                : 'text-[#3d4452]'
                                        }`}
                                    />
                                </button>
                            ))}
                        </div>

                        <div>
                            <label className="mb-1 block text-xs text-[#e2e4e9]">
                                Comentario (opcional)
                            </label>
                            <textarea
                                rows={3}
                                value={comment}
                                onChange={(e) => setComment(e.target.value)}
                                placeholder="Cuéntanos qué tal te pareció la atención..."
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full rounded-[2px] bg-[#f59e0b] px-4 py-2.5 text-sm font-bold text-[#0e1013] hover:bg-[#d97706] disabled:opacity-60"
                        >
                            {submitting ? 'Enviando...' : 'Enviar calificación'}
                        </button>
                    </form>
                )}
            </div>
        </>
    );
}
