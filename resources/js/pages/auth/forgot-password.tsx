import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

export default function ForgotPassword({ status }: { status?: string }) {
    const form = useForm({
        email: '',
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/forgot-password');
    };

    return (
        <>
            <Head title="Recuperar contraseña" />

            <div className="space-y-4">
                <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 text-xs text-[#9ba3af] hover:text-[#f59e0b]"
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Volver al acceso
                </Link>

                <div className="space-y-1">
                    <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                        Recuperar contraseña del equipo
                    </h2>
                    <p className="text-xs text-[#9ba3af]">
                        Exclusivo para administrador y barberos. Te enviaremos
                        un enlace a tu correo registrado.
                    </p>
                </div>

                {status && (
                    <div className="rounded-[2px] border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                        {status}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label
                            htmlFor="email"
                            className="text-xs font-medium text-[#e2e4e9]"
                        >
                            Correo electrónico
                        </Label>
                        <Input
                            id="email"
                            type="email"
                            value={form.data.email}
                            onChange={(e) =>
                                form.setData('email', e.target.value)
                            }
                            required
                            autoFocus
                            placeholder="equipo@barberiajadhi.com"
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                        <InputError message={form.errors.email} />
                    </div>

                    <Button
                        type="submit"
                        disabled={form.processing}
                        className="w-full rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        {form.processing && <Spinner />}
                        Enviar enlace de recuperación
                    </Button>
                </form>
            </div>
        </>
    );
}
