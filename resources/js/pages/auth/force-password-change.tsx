import { Head, useForm } from '@inertiajs/react';
import { ShieldAlert } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

export default function ForcePasswordChange() {
    const form = useForm({
        password: '',
        password_confirmation: '',
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.put('/cambiar-contrasena');
    };

    return (
        <>
            <Head title="Cambiar contraseña inicial" />

            <div className="mb-5 flex items-start gap-3 rounded-[2px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 p-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#f59e0b]" />
                <div className="text-xs leading-relaxed text-[#e2e4e9]">
                    <p className="font-semibold text-[#f9fafb]">
                        Cambio obligatorio de contraseña
                    </p>
                    <p className="mt-0.5 text-[#9ba3af]">
                        Por seguridad, debes reemplazar la contraseña de fábrica
                        antes de acceder al panel. Usa al menos 8 caracteres.
                    </p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                    <Label
                        htmlFor="password"
                        className="text-xs font-medium text-[#e2e4e9]"
                    >
                        Nueva contraseña (mínimo 8 caracteres)
                    </Label>
                    <PasswordInput
                        id="password"
                        name="password"
                        value={form.data.password}
                        onChange={(e) =>
                            form.setData('password', e.target.value)
                        }
                        autoFocus
                        required
                        placeholder="Mínimo 8 caracteres"
                        className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                    />
                    <InputError message={form.errors.password} />
                </div>

                <div className="space-y-1.5">
                    <Label
                        htmlFor="password_confirmation"
                        className="text-xs font-medium text-[#e2e4e9]"
                    >
                        Confirmar nueva contraseña
                    </Label>
                    <PasswordInput
                        id="password_confirmation"
                        name="password_confirmation"
                        value={form.data.password_confirmation}
                        onChange={(e) =>
                            form.setData(
                                'password_confirmation',
                                e.target.value,
                            )
                        }
                        required
                        placeholder="Repite tu nueva contraseña"
                        className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                    />
                    <InputError message={form.errors.password_confirmation} />
                </div>

                <Button
                    type="submit"
                    disabled={form.processing}
                    data-test="force-password-submit"
                    className="w-full rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                >
                    {form.processing && <Spinner />}
                    Guardar nueva contraseña
                </Button>
            </form>
        </>
    );
}
