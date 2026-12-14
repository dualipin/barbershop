import { Head, useForm } from '@inertiajs/react';
import { Clock, KeyRound, Scissors, User } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

type Props = {
    profile: {
        name: string;
        username: string;
        email: string;
        phone: string;
        avatar_path: string | null;
        specialty: string;
        bio: string;
        commission_rate: string;
        can_operate_cash_register: boolean;
        service_ids: number[];
        services: string[];
        schedules: Array<{
            day_of_week: number;
            is_working: boolean;
            start_time: string | null;
            end_time: string | null;
        }>;
    };
    availableServices: Array<{
        id: number;
        name: string;
    }>;
};

const DAY_NAMES = [
    'Domingo',
    'Lunes',
    'Martes',
    'Miércoles',
    'Jueves',
    'Viernes',
    'Sábado',
];

export default function BarberProfile({
    profile,
    availableServices = [],
}: Props) {
    const profileForm = useForm<{
        _method: string;
        name: string;
        email: string;
        phone: string;
        specialty: string;
        bio: string;
        service_ids: number[];
        avatar: File | null;
    }>({
        _method: 'PATCH',
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        specialty: profile.specialty,
        bio: profile.bio,
        service_ids: profile.service_ids ?? [],
        avatar: null,
    });

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const toggleService = (serviceId: number) => {
        const current = profileForm.data.service_ids;
        profileForm.setData(
            'service_ids',
            current.includes(serviceId)
                ? current.filter((id) => id !== serviceId)
                : [...current, serviceId],
        );
    };

    return (
        <>
            <Head title="Mi perfil y horario" />

            <div className="space-y-5">
                <h1 className="font-display text-xl font-bold text-[#f9fafb]">
                    Mi perfil y horario
                </h1>

                <form
                    onSubmit={(e: FormEvent) => {
                        e.preventDefault();
                        profileForm.post('/barbero/perfil', {
                            forceFormData: true,
                        });
                    }}
                    className="space-y-3.5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                >
                    <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#f9fafb]">
                        <User className="h-4 w-4 text-[#f59e0b]" />
                        Datos personales (@{profile.username})
                    </h2>

                    <div className="space-y-1">
                        <Label className="text-xs text-[#e2e4e9]">
                            Fotografía
                        </Label>
                        <input
                            type="file"
                            accept="image/*"
                            onChange={(e) =>
                                profileForm.setData(
                                    'avatar',
                                    e.target.files?.[0] ?? null,
                                )
                            }
                            className="block w-full text-xs text-[#9ba3af] file:mr-3 file:rounded-[2px] file:border-0 file:bg-[#1a1e26] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#f9fafb]"
                        />
                    </div>

                    <div className="space-y-1">
                        <Label className="text-xs text-[#e2e4e9]">Nombre</Label>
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

                    <div className="space-y-1">
                        <Label className="text-xs text-[#e2e4e9]">
                            Correo electrónico
                        </Label>
                        <Input
                            type="email"
                            value={profileForm.data.email}
                            onChange={(e) =>
                                profileForm.setData('email', e.target.value)
                            }
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                        <InputError message={profileForm.errors.email} />
                    </div>

                    <div className="space-y-1">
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

                    <div className="space-y-1">
                        <Label className="text-xs text-[#e2e4e9]">
                            Especialidad
                        </Label>
                        <Input
                            value={profileForm.data.specialty}
                            onChange={(e) =>
                                profileForm.setData('specialty', e.target.value)
                            }
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                    </div>

                    <div className="space-y-1">
                        <Label className="text-xs text-[#e2e4e9]">
                            Biografía breve
                        </Label>
                        <textarea
                            rows={2}
                            value={profileForm.data.bio}
                            onChange={(e) =>
                                profileForm.setData('bio', e.target.value)
                            }
                            className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] p-2.5 text-xs text-[#f9fafb]"
                        />
                    </div>

                    {availableServices.length > 0 && (
                        <div className="space-y-2 pt-1">
                            <Label className="flex items-center gap-1.5 text-xs text-[#e2e4e9]">
                                <Scissors className="h-3.5 w-3.5 text-[#f59e0b]" />
                                Servicios que realizo
                            </Label>
                            <div className="flex flex-wrap gap-2">
                                {availableServices.map((svc) => {
                                    const active =
                                        profileForm.data.service_ids.includes(
                                            svc.id,
                                        );
                                    return (
                                        <button
                                            key={svc.id}
                                            type="button"
                                            onClick={() =>
                                                toggleService(svc.id)
                                            }
                                            className={`rounded-[2px] border px-2.5 py-1 text-xs font-medium transition-colors ${
                                                active
                                                    ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f59e0b]'
                                                    : 'border-[#262a34] bg-[#0e1013] text-[#9ba3af]'
                                            }`}
                                        >
                                            {svc.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <Button
                        type="submit"
                        disabled={profileForm.processing}
                        className="w-full rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        {profileForm.processing && <Spinner />}
                        Guardar perfil
                    </Button>
                </form>

                {/* Assigned Schedule */}
                <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                    <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#f9fafb]">
                        <Clock className="h-4 w-4 text-[#f59e0b]" />
                        Mi horario asignado
                    </h2>
                    <div className="divide-y divide-[#262a34] text-xs">
                        {profile.schedules.map((s) => (
                            <div
                                key={s.day_of_week}
                                className="flex items-center justify-between py-2"
                            >
                                <span className="text-[#e2e4e9]">
                                    {DAY_NAMES[s.day_of_week]}
                                </span>
                                <span className="font-mono text-[#9ba3af]">
                                    {s.is_working
                                        ? `${s.start_time} – ${s.end_time}`
                                        : 'Descanso'}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Change Password */}
                <form
                    onSubmit={(e: FormEvent) => {
                        e.preventDefault();
                        passwordForm.put('/barbero/perfil/contrasena', {
                            onSuccess: () => passwordForm.reset(),
                        });
                    }}
                    className="space-y-3.5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4"
                >
                    <h2 className="flex items-center gap-2 font-display text-sm font-bold text-[#f9fafb]">
                        <KeyRound className="h-4 w-4 text-[#f59e0b]" />
                        Cambiar contraseña
                    </h2>

                    <div className="space-y-1">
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

                    <div className="space-y-1">
                        <Label className="text-xs text-[#e2e4e9]">
                            Nueva contraseña (mínimo 8 caracteres)
                        </Label>
                        <PasswordInput
                            value={passwordForm.data.password}
                            onChange={(e) =>
                                passwordForm.setData('password', e.target.value)
                            }
                            required
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                        <InputError message={passwordForm.errors.password} />
                    </div>

                    <div className="space-y-1">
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
                            message={passwordForm.errors.password_confirmation}
                        />
                    </div>

                    <Button
                        type="submit"
                        disabled={passwordForm.processing}
                        className="w-full rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        {passwordForm.processing && <Spinner />}
                        Actualizar contraseña
                    </Button>
                </form>
            </div>
        </>
    );
}
