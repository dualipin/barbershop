import { Head, Link, useForm } from '@inertiajs/react';
import { KeyRound, Mail, Send, Sparkles, User } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

type Props = {
    adminProfile: {
        name: string;
        username: string;
        email: string;
        phone: string;
    };
    mailSettings: {
        gmail_address: string;
        has_app_password: boolean;
        from_name: string;
    };
    businessSettings: {
        name: string;
        address: string;
        phone: string;
        hours_summary: string;
    };
    onboarding: {
        completed: boolean;
        completedSteps: number[];
        skippedSteps: number[];
    };
};

export default function AdminSettings({
    adminProfile,
    mailSettings,
    businessSettings,
    onboarding,
}: Props) {
    const profileForm = useForm({
        name: adminProfile.name,
        email: adminProfile.email,
        phone: adminProfile.phone,
    });

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const mailForm = useForm({
        gmail_address: mailSettings.gmail_address,
        gmail_app_password: '',
        from_name: mailSettings.from_name,
    });

    const testMailForm = useForm({
        test_email: adminProfile.email || mailSettings.gmail_address || '',
    });

    const handleProfileSubmit = (e: FormEvent) => {
        e.preventDefault();
        profileForm.patch('/admin/configuracion/perfil');
    };

    const handlePasswordSubmit = (e: FormEvent) => {
        e.preventDefault();
        passwordForm.put('/admin/configuracion/contrasena', {
            onSuccess: () => passwordForm.reset(),
        });
    };

    const handleMailSubmit = (e: FormEvent) => {
        e.preventDefault();
        mailForm.post('/admin/configuracion/correo', {
            onSuccess: () => mailForm.reset('gmail_app_password'),
        });
    };

    const handleTestMail = (e: FormEvent) => {
        e.preventDefault();
        testMailForm.post('/admin/asistente/test-mail');
    };

    return (
        <>
            <Head title="Configuración" />

            <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                            Configuración
                        </h1>
                        <p className="text-sm text-[#9ba3af]">
                            {businessSettings.name} · {businessSettings.address}{' '}
                            · {businessSettings.hours_summary}
                        </p>
                    </div>

                    <Link
                        href="/admin/asistente"
                        className="inline-flex items-center gap-2 rounded-[2px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-4 py-2 text-xs font-bold text-[#f59e0b] hover:bg-[#f59e0b]/20"
                    >
                        <Sparkles className="h-4 w-4" />
                        {onboarding.completed
                            ? 'Abrir asistente de configuración'
                            : 'Continuar asistente inicial'}
                    </Link>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                    {/* Admin profile */}
                    <form
                        onSubmit={handleProfileSubmit}
                        className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5"
                    >
                        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                            <User className="h-4 w-4 text-[#f59e0b]" />
                            Cuenta del administrador ({adminProfile.username})
                        </h2>

                        <div className="space-y-1.5">
                            <Label className="text-xs text-[#e2e4e9]">
                                Nombre
                            </Label>
                            <Input
                                value={profileForm.data.name}
                                onChange={(e) =>
                                    profileForm.setData('name', e.target.value)
                                }
                                required
                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                            />
                            <InputError message={profileForm.errors.name} />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs text-[#e2e4e9]">
                                Correo electrónico (para recuperación)
                            </Label>
                            <Input
                                type="email"
                                value={profileForm.data.email}
                                onChange={(e) =>
                                    profileForm.setData('email', e.target.value)
                                }
                                placeholder="admin@barberiajadhi.com"
                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                            />
                            <InputError message={profileForm.errors.email} />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs text-[#e2e4e9]">
                                Teléfono
                            </Label>
                            <Input
                                value={profileForm.data.phone}
                                onChange={(e) =>
                                    profileForm.setData('phone', e.target.value)
                                }
                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                            />
                            <InputError message={profileForm.errors.phone} />
                        </div>

                        <Button
                            type="submit"
                            disabled={profileForm.processing}
                            className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                        >
                            {profileForm.processing && <Spinner />}
                            Guardar perfil
                        </Button>
                    </form>

                    {/* Password change */}
                    <form
                        onSubmit={handlePasswordSubmit}
                        className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5"
                    >
                        <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                            <KeyRound className="h-4 w-4 text-[#f59e0b]" />
                            Cambiar contraseña
                        </h2>

                        <div className="space-y-1.5">
                            <Label className="text-xs text-[#e2e4e9]">
                                Contraseña actual
                            </Label>
                            <PasswordInput
                                value={passwordForm.data.current_password}
                                onChange={(e) =>
                                    passwordForm.setData(
                                        'current_password',
                                        e.target.value,
                                    )
                                }
                                required
                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                            />
                            <InputError
                                message={passwordForm.errors.current_password}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs text-[#e2e4e9]">
                                Nueva contraseña (mínimo 8 caracteres)
                            </Label>
                            <PasswordInput
                                value={passwordForm.data.password}
                                onChange={(e) =>
                                    passwordForm.setData(
                                        'password',
                                        e.target.value,
                                    )
                                }
                                required
                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                            />
                            <InputError
                                message={passwordForm.errors.password}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs text-[#e2e4e9]">
                                Confirmar nueva contraseña
                            </Label>
                            <PasswordInput
                                value={passwordForm.data.password_confirmation}
                                onChange={(e) =>
                                    passwordForm.setData(
                                        'password_confirmation',
                                        e.target.value,
                                    )
                                }
                                required
                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                            />
                            <InputError
                                message={
                                    passwordForm.errors.password_confirmation
                                }
                            />
                        </div>

                        <Button
                            type="submit"
                            disabled={passwordForm.processing}
                            className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                        >
                            {passwordForm.processing && <Spinner />}
                            Actualizar contraseña
                        </Button>
                    </form>
                </div>

                {/* Gmail SMTP */}
                <div className="space-y-5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                    <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                        <Mail className="h-4 w-4 text-[#f59e0b]" />
                        Correo de notificaciones (Gmail SMTP)
                    </h2>

                    <div className="grid gap-6 lg:grid-cols-2">
                        <form onSubmit={handleMailSubmit} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Cuenta Gmail
                                </Label>
                                <Input
                                    type="email"
                                    value={mailForm.data.gmail_address}
                                    onChange={(e) =>
                                        mailForm.setData(
                                            'gmail_address',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    placeholder="barberia@gmail.com"
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                                <InputError
                                    message={mailForm.errors.gmail_address}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Contraseña de aplicación Google{' '}
                                    {mailSettings.has_app_password &&
                                        '(ya configurada — deja vacío para conservar)'}
                                </Label>
                                <PasswordInput
                                    value={mailForm.data.gmail_app_password}
                                    onChange={(e) =>
                                        mailForm.setData(
                                            'gmail_app_password',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="xxxx xxxx xxxx xxxx"
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                                <InputError
                                    message={mailForm.errors.gmail_app_password}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Nombre del remitente
                                </Label>
                                <Input
                                    value={mailForm.data.from_name}
                                    onChange={(e) =>
                                        mailForm.setData(
                                            'from_name',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                                <InputError
                                    message={mailForm.errors.from_name}
                                />
                            </div>

                            <Button
                                type="submit"
                                disabled={mailForm.processing}
                                className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                {mailForm.processing && <Spinner />}
                                Guardar correo SMTP
                            </Button>
                        </form>

                        <form
                            onSubmit={handleTestMail}
                            className="space-y-4 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-4"
                        >
                            <h3 className="text-sm font-semibold text-[#f9fafb]">
                                Enviar correo de prueba
                            </h3>
                            <p className="text-xs text-[#9ba3af]">
                                Verifica que tu cuenta Gmail SMTP pueda entregar
                                códigos OTP y avisos.
                            </p>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Correo de destino
                                </Label>
                                <Input
                                    type="email"
                                    value={testMailForm.data.test_email}
                                    onChange={(e) =>
                                        testMailForm.setData(
                                            'test_email',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    placeholder="destino@ejemplo.com"
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                                <InputError
                                    message={testMailForm.errors.test_email}
                                />
                            </div>
                            <Button
                                type="submit"
                                disabled={testMailForm.processing}
                                variant="outline"
                                className="rounded-[2px] border-[#3d4452] bg-[#1a1e26] text-[#f9fafb] hover:border-[#f59e0b]"
                            >
                                {testMailForm.processing ? (
                                    <Spinner />
                                ) : (
                                    <Send className="h-4 w-4" />
                                )}
                                Enviar correo de prueba
                            </Button>
                        </form>
                    </div>
                </div>
            </div>
        </>
    );
}
