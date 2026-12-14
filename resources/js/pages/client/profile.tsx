import { Head, useForm } from '@inertiajs/react';
import { Bell, Star, User } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

type Props = {
    profile: {
        name: string;
        email: string;
        phone: string;
        avatar_path: string | null;
        notification_preferences: {
            appointment_reminder: boolean;
            return_reminder: boolean;
            order_updates: boolean;
        };
    };
    reviews?: Array<{
        id: number;
        barber_name: string;
        service_name: string;
        rating: number;
        comment: string | null;
        admin_reply: string | null;
        created_at: string | null;
    }>;
};

export default function ClientProfile({ profile, reviews = [] }: Props) {
    const form = useForm({
        name: profile.name,
        phone: profile.phone,
        notification_preferences: {
            appointment_reminder:
                profile.notification_preferences?.appointment_reminder ?? true,
            return_reminder:
                profile.notification_preferences?.return_reminder ?? true,
            order_updates:
                profile.notification_preferences?.order_updates ?? true,
        },
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.patch('/cliente/perfil');
    };

    return (
        <>
            <Head title="Mi perfil" />

            <div className="mx-auto max-w-xl space-y-6">
                <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                    Mi perfil
                </h1>

                <form
                    onSubmit={handleSubmit}
                    className="space-y-5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6"
                >
                    <div className="flex items-center gap-3 border-b border-[#262a34] pb-4">
                        {profile.avatar_path ? (
                            <img
                                src={profile.avatar_path}
                                alt={profile.name}
                                className="h-12 w-12 rounded-[2px] border border-[#3d4452] object-cover"
                            />
                        ) : (
                            <div className="flex h-12 w-12 items-center justify-center rounded-[2px] bg-[#f59e0b]/15 text-[#f59e0b]">
                                <User className="h-6 w-6" />
                            </div>
                        )}
                        <div>
                            <p className="font-display text-base font-bold text-[#f9fafb]">
                                {profile.name}
                            </p>
                            <p className="font-mono text-xs text-[#9ba3af]">
                                {profile.email}
                            </p>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label className="text-xs text-[#e2e4e9]">
                            Nombre completo
                        </Label>
                        <Input
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                            required
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                        <InputError message={form.errors.name} />
                    </div>

                    <div className="space-y-1.5">
                        <Label className="text-xs text-[#e2e4e9]">
                            Teléfono / WhatsApp
                        </Label>
                        <Input
                            value={form.data.phone}
                            onChange={(e) =>
                                form.setData('phone', e.target.value)
                            }
                            required
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                        <InputError message={form.errors.phone} />
                    </div>

                    <div className="space-y-3 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-4">
                        <p className="flex items-center gap-2 text-xs font-semibold text-[#f9fafb]">
                            <Bell className="h-3.5 w-3.5 text-[#f59e0b]" />
                            Preferencias de notificaciones por correo
                        </p>

                        <label className="flex items-center gap-2.5 text-xs text-[#e2e4e9]">
                            <Checkbox
                                checked={
                                    form.data.notification_preferences
                                        .appointment_reminder
                                }
                                onCheckedChange={(checked) =>
                                    form.setData('notification_preferences', {
                                        ...form.data.notification_preferences,
                                        appointment_reminder: Boolean(checked),
                                    })
                                }
                            />
                            Recordatorio un día antes de mi cita
                        </label>

                        <label className="flex items-center gap-2.5 text-xs text-[#e2e4e9]">
                            <Checkbox
                                checked={
                                    form.data.notification_preferences
                                        .return_reminder
                                }
                                onCheckedChange={(checked) =>
                                    form.setData('notification_preferences', {
                                        ...form.data.notification_preferences,
                                        return_reminder: Boolean(checked),
                                    })
                                }
                            />
                            Recordatorio cuando se cumpla el tiempo sugerido de
                            regreso
                        </label>

                        <label className="flex items-center gap-2.5 text-xs text-[#e2e4e9]">
                            <Checkbox
                                checked={
                                    form.data.notification_preferences
                                        .order_updates
                                }
                                onCheckedChange={(checked) =>
                                    form.setData('notification_preferences', {
                                        ...form.data.notification_preferences,
                                        order_updates: Boolean(checked),
                                    })
                                }
                            />
                            Actualizaciones sobre mis pedidos de tienda
                        </label>
                    </div>

                    <Button
                        type="submit"
                        disabled={form.processing}
                        className="w-full rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        {form.processing && <Spinner />}
                        Guardar cambios
                    </Button>
                </form>

                {reviews.length > 0 && (
                    <section className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6">
                        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                            <Star className="h-4 w-4 text-[#f59e0b]" />
                            Mis reseñas escritas
                        </h2>
                        <div className="space-y-3">
                            {reviews.map((rev) => (
                                <div
                                    key={rev.id}
                                    className="space-y-1.5 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-3.5"
                                >
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-[#f9fafb]">
                                            {rev.service_name} ·{' '}
                                            {rev.barber_name}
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
                    </section>
                )}
            </div>
        </>
    );
}
