import { Head, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

export default function ResetPassword({
    token,
    email,
}: {
    token: string;
    email: string;
}) {
    const form = useForm({
        token,
        email: email || '',
        password: '',
        password_confirmation: '',
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/reset-password');
    };

    return (
        <>
            <Head title="Restablecer contraseña" />

            <div className="space-y-4">
                <div className="space-y-1">
                    <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                        Restablecer contraseña
                    </h2>
                    <p className="text-xs text-[#9ba3af]">
                        Define una nueva contraseña de al menos 8 caracteres.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label
                            htmlFor="email"
                            className="text-xs text-[#e2e4e9]"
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
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                        <InputError message={form.errors.email} />
                    </div>

                    <div className="space-y-1.5">
                        <Label
                            htmlFor="password"
                            className="text-xs text-[#e2e4e9]"
                        >
                            Nueva contraseña
                        </Label>
                        <PasswordInput
                            id="password"
                            value={form.data.password}
                            onChange={(e) =>
                                form.setData('password', e.target.value)
                            }
                            required
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                        <InputError message={form.errors.password} />
                    </div>

                    <div className="space-y-1.5">
                        <Label
                            htmlFor="password_confirmation"
                            className="text-xs text-[#e2e4e9]"
                        >
                            Confirmar contraseña
                        </Label>
                        <PasswordInput
                            id="password_confirmation"
                            value={form.data.password_confirmation}
                            onChange={(e) =>
                                form.setData(
                                    'password_confirmation',
                                    e.target.value,
                                )
                            }
                            required
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                        <InputError
                            message={form.errors.password_confirmation}
                        />
                    </div>

                    <Button
                        type="submit"
                        disabled={form.processing}
                        className="w-full rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        {form.processing && <Spinner />}
                        Guardar nueva contraseña
                    </Button>
                </form>
            </div>
        </>
    );
}
