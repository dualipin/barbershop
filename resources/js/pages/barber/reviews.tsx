import { Head } from '@inertiajs/react';
import { Star } from 'lucide-react';

type ReviewItem = {
    id: number;
    client_name: string;
    service_name: string;
    rating: number;
    comment: string | null;
    admin_reply: string | null;
    created_at: string | null;
};

type Props = {
    reviews: ReviewItem[];
    averageRating: number | null;
    totalReviews: number;
};

export default function BarberReviews({
    reviews,
    averageRating,
    totalReviews,
}: Props) {
    return (
        <>
            <Head title="Mis reseñas — Barbero" />

            <div className="space-y-5">
                <div className="flex items-center justify-between rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                    <div>
                        <h1 className="font-display text-lg font-bold text-[#f9fafb]">
                            Mis reseñas
                        </h1>
                        <p className="text-xs text-[#9ba3af]">
                            Consulta de calificaciones y comentarios de tus
                            clientes.
                        </p>
                    </div>
                    <div className="text-right">
                        <p className="flex items-center justify-end gap-1 font-mono text-xl font-bold text-[#f59e0b]">
                            <Star className="h-5 w-5 fill-[#f59e0b]" />
                            {averageRating ?? '-'}
                        </p>
                        <p className="font-mono text-[10px] text-[#717b8f]">
                            {totalReviews} reseña(s)
                        </p>
                    </div>
                </div>

                {reviews.length === 0 ? (
                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-6 text-center text-xs text-[#9ba3af]">
                        Aún no tienes reseñas registradas.
                    </div>
                ) : (
                    <div className="space-y-3">
                        {reviews.map((rev) => (
                            <div
                                key={rev.id}
                                className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                            >
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-semibold text-[#f9fafb]">
                                        {rev.client_name} · {rev.service_name}
                                    </span>
                                    <span className="font-mono text-[#717b8f]">
                                        {rev.created_at}
                                    </span>
                                </div>
                                <div className="flex items-center gap-0.5 text-[#f59e0b]">
                                    {Array.from({ length: rev.rating }).map(
                                        (_, idx) => (
                                            <Star
                                                key={idx}
                                                className="h-3.5 w-3.5 fill-[#f59e0b]"
                                            />
                                        ),
                                    )}
                                </div>
                                {rev.comment && (
                                    <p className="text-xs text-[#e2e4e9]">
                                        {rev.comment}
                                    </p>
                                )}
                                {rev.admin_reply && (
                                    <div className="border-l-2 border-[#f59e0b] pl-3 text-xs text-[#9ba3af]">
                                        <span className="font-semibold text-[#f59e0b]">
                                            Respuesta del local:{' '}
                                        </span>
                                        {rev.admin_reply}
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
