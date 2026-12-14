import { Head, useForm } from '@inertiajs/react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

type Props = {
    prefilledName: string;
    prefilledPhone: string;
    email: string;
};

export default function CompleteProfile({
    prefilledName,
    prefilledPhone,
    email,
}: Props) {
    const form = useForm({
        name: prefilledName || '',
        phone: prefilledPhone || '',
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/completar-perfil');
    };

    return (
        <>
            <Head title="Completa tus datos" />

            <div className="mb-5 space-y-1">
                <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                    Solo un paso más
                </h2>
                <p className="text-xs text-[#9ba3af]">
                    Confirma tus datos para tu cuenta ({email}).
                </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                    <Label
                        htmlFor="name"
                        className="text-xs font-medium text-[#e2e4e9]"
                    >
                        Nombre completo
                    </Label>
                    <Input
                        id="name"
                        name="name"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                        autoFocus={!prefilledName}
                        required
                        placeholder="Ej. Juan Pérez"
                        className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                    />
                    <p className="text-[11px] text-[#9ba3af]">
                        Para que el barbero sepa cómo te llamas.
                    </p>
                    <InputError message={form.errors.name} />
                </div>

                <div className="space-y-1.5">
                    <Label
                        htmlFor="phone"
                        className="text-xs font-medium text-[#e2e4e9]"
                    >
                        Teléfono / WhatsApp
                    </Label>
                    <Input
                        id="phone"
                        name="phone"
                        type="tel"
                        value={form.data.phone}
                        onChange={(e) => form.setData('phone', e.target.value)}
                        autoFocus={Boolean(prefilledName)}
                        required
                        placeholder="Ej. 9361033091"
                        className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                    />
                    <p className="text-[11px] text-[#9ba3af]">
                        Para contactarte ante cualquier cambio en tu cita o
                        pedido.
                    </p>
                    <InputError message={form.errors.phone} />
                </div>

                <Button
                    type="submit"
                    disabled={form.processing}
                    data-test="complete-profile-submit"
                    className="w-full rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                >
                    {form.processing && <Spinner />}
                    Guardar y continuar
                </Button>
            </form>
        </>
    );
}
