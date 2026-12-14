import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from '@/components/ui/input-otp';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import type { SharedPageProps } from '@/types/auth';

type AuthStep =
    | {
          mode: 'staff';
          identifier: string;
          displayName?: string;
      }
    | {
          mode: 'otp';
          identifier: string;
      }
    | null;

type LoginProps = {
    googleEnabled: boolean;
    authStep?: AuthStep;
    status?: string | null;
};

export default function Login({
    googleEnabled,
    authStep = null,
    status,
}: LoginProps) {
    const { flash } = usePage<SharedPageProps>().props;
    const [step, setStep] = useState<AuthStep>(authStep ?? null);
    const [resendCooldown, setResendCooldown] = useState(0);

    useEffect(() => {
        if (authStep) {
            setStep(authStep);
        }
    }, [authStep]);

    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = window.setTimeout(
            () => setResendCooldown((c) => c - 1),
            1000,
        );
        return () => window.clearTimeout(timer);
    }, [resendCooldown]);

    const identifyForm = useForm({
        identifier: '',
    });

    const staffForm = useForm({
        identifier: step?.mode === 'staff' ? step.identifier : '',
        password: '',
    });

    const otpForm = useForm({
        email: step?.mode === 'otp' ? step.identifier : '',
        code: '',
    });

    useEffect(() => {
        if (step?.mode === 'staff') {
            staffForm.setData('identifier', step.identifier);
        } else if (step?.mode === 'otp') {
            otpForm.setData('email', step.identifier);
            setResendCooldown(30);
        }
    }, [step]);

    const handleIdentifySubmit = (e: FormEvent) => {
        e.preventDefault();
        identifyForm.post('/login/identify', {
            preserveScroll: true,
        });
    };

    const handleStaffSubmit = (e: FormEvent) => {
        e.preventDefault();
        staffForm.post('/login/staff', {
            preserveScroll: true,
            onFinish: () => staffForm.reset('password'),
        });
    };

    const handleOtpSubmit = (e: FormEvent) => {
        e.preventDefault();
        otpForm.post('/login/otp', {
            preserveScroll: true,
        });
    };

    const handleResendOtp = () => {
        if (step?.mode !== 'otp' || resendCooldown > 0) return;
        router.post(
            '/login/otp/resend',
            { email: step.identifier },
            {
                preserveScroll: true,
                onSuccess: () => setResendCooldown(30),
            },
        );
    };

    const resetToIdentify = () => {
        setStep(null);
        identifyForm.clearErrors();
        staffForm.reset('password');
        staffForm.clearErrors();
        otpForm.reset('code');
        otpForm.clearErrors();
    };

    return (
        <>
            <Head title="Acceder" />

            {(status || flash?.status) && (
                <div className="mb-4 rounded-[2px] border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                    {status || flash?.status}
                </div>
            )}

            {flash?.error && (
                <div className="mb-4 rounded-[2px] border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    {flash.error}
                </div>
            )}

            {!step && (
                <div className="space-y-5">
                    <div className="space-y-1">
                        <h2 className="font-display text-lg font-bold text-[#f9fafb]">
                            Ingresa o crea tu cuenta
                        </h2>
                        <p className="text-xs text-[#9ba3af]">
                            Sin contraseñas para clientes. Si eres parte del
                            equipo, ingresa tu usuario o correo.
                        </p>
                    </div>

                    <a
                        href="/auth/google"
                        className="flex w-full items-center justify-center gap-2.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-4 py-2.5 text-sm font-semibold text-[#f9fafb] transition-colors hover:border-[#f59e0b] hover:bg-[#1f242e]"
                    >
                        <svg
                            className="h-4 w-4"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path
                                fill="#EA4335"
                                d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.09 14.97 0 12 0 7.39 0 3.44 2.69 1.52 6.6l3.66 2.84C6.06 6.86 8.79 5 12 5z"
                            />
                            <path
                                fill="#4285F4"
                                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.71 2.88c2.17-2 3.71-4.94 3.71-8.7z"
                            />
                            <path
                                fill="#FBBC05"
                                d="M5.18 14.56c-.22-.66-.35-1.36-.35-2.06s.13-1.4.35-2.06L1.52 7.6C.55 9.53 0 11.7 0 14s.55 4.47 1.52 6.4l3.66-2.84z"
                            />
                            <path
                                fill="#34A853"
                                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.71-2.88c-1.08.72-2.45 1.16-4.22 1.16-3.21 0-5.94-1.86-6.82-4.44l-3.66 2.84C3.44 21.31 7.39 24 12 24z"
                            />
                        </svg>
                        <span>Continuar con Google</span>
                    </a>

                    {!googleEnabled && (
                        <p className="text-center text-[11px] text-[#717b8f]">
                            Google OAuth pendiente de configurar en variables de
                            entorno.
                        </p>
                    )}

                    <div className="relative flex items-center py-1">
                        <div className="flex-grow border-t border-[#262a34]" />
                        <span className="mx-3 shrink-0 font-mono text-[11px] tracking-wider text-[#717b8f] uppercase">
                            o con tu correo / usuario
                        </span>
                        <div className="flex-grow border-t border-[#262a34]" />
                    </div>

                    <form onSubmit={handleIdentifySubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="identifier"
                                className="text-xs font-medium text-[#e2e4e9]"
                            >
                                Correo electrónico o usuario del equipo
                            </Label>
                            <Input
                                id="identifier"
                                type="text"
                                name="identifier"
                                value={identifyForm.data.identifier}
                                onChange={(e) =>
                                    identifyForm.setData(
                                        'identifier',
                                        e.target.value,
                                    )
                                }
                                placeholder="tucorreo@ejemplo.com o ADMIN"
                                autoFocus
                                autoComplete="username"
                                required
                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb] placeholder:text-[#717b8f] focus-visible:border-[#f59e0b]"
                            />
                            <InputError
                                message={identifyForm.errors.identifier}
                            />
                        </div>

                        <Button
                            type="submit"
                            disabled={identifyForm.processing}
                            data-test="identify-button"
                            className="w-full rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                        >
                            {identifyForm.processing && <Spinner />}
                            Continuar
                        </Button>
                    </form>
                </div>
            )}

            {step?.mode === 'staff' && (
                <form onSubmit={handleStaffSubmit} className="space-y-5">
                    <button
                        type="button"
                        onClick={resetToIdentify}
                        className="inline-flex items-center gap-1.5 text-xs text-[#9ba3af] hover:text-[#f59e0b]"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Usar otra cuenta
                    </button>

                    <div className="flex items-center gap-3 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-[#f59e0b]/15 text-[#f59e0b]">
                            <KeyRound className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-[#9ba3af]">
                                Acceso de equipo
                            </p>
                            <p className="truncate font-mono text-sm font-semibold text-[#f9fafb]">
                                {step.displayName || step.identifier}
                            </p>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <Label
                                htmlFor="password"
                                className="text-xs font-medium text-[#e2e4e9]"
                            >
                                Contraseña
                            </Label>
                            <Link
                                href="/forgot-password"
                                className="text-xs text-[#f59e0b] hover:underline"
                            >
                                ¿Olvidaste tu contraseña?
                            </Link>
                        </div>
                        <PasswordInput
                            id="password"
                            name="password"
                            value={staffForm.data.password}
                            onChange={(e) =>
                                staffForm.setData('password', e.target.value)
                            }
                            autoFocus
                            autoComplete="current-password"
                            required
                            placeholder="Ingresa tu contraseña"
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                        />
                        <InputError
                            message={
                                staffForm.errors.password ||
                                staffForm.errors.identifier
                            }
                        />
                    </div>

                    <Button
                        type="submit"
                        disabled={staffForm.processing}
                        data-test="staff-login-button"
                        className="w-full rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        {staffForm.processing && <Spinner />}
                        Ingresar
                    </Button>
                </form>
            )}

            {step?.mode === 'otp' && (
                <form onSubmit={handleOtpSubmit} className="space-y-5">
                    <button
                        type="button"
                        onClick={resetToIdentify}
                        className="inline-flex items-center gap-1.5 text-xs text-[#9ba3af] hover:text-[#f59e0b]"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Cambiar correo
                    </button>

                    <div className="flex items-center gap-3 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-[#f59e0b]/15 text-[#f59e0b]">
                            <Mail className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-[#9ba3af]">
                                Código enviado a
                            </p>
                            <p className="truncate font-mono text-sm font-semibold text-[#f9fafb]">
                                {step.identifier}
                            </p>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label className="text-xs font-medium text-[#e2e4e9]">
                            Ingresa el código de 6 dígitos
                        </Label>
                        <div className="flex justify-center py-1">
                            <InputOTP
                                maxLength={6}
                                value={otpForm.data.code}
                                onChange={(val) => otpForm.setData('code', val)}
                                autoFocus
                            >
                                <InputOTPGroup>
                                    <InputOTPSlot
                                        index={0}
                                        className="border-[#3d4452] bg-[#0e1013] text-[#f9fafb]"
                                    />
                                    <InputOTPSlot
                                        index={1}
                                        className="border-[#3d4452] bg-[#0e1013] text-[#f9fafb]"
                                    />
                                    <InputOTPSlot
                                        index={2}
                                        className="border-[#3d4452] bg-[#0e1013] text-[#f9fafb]"
                                    />
                                    <InputOTPSlot
                                        index={3}
                                        className="border-[#3d4452] bg-[#0e1013] text-[#f9fafb]"
                                    />
                                    <InputOTPSlot
                                        index={4}
                                        className="border-[#3d4452] bg-[#0e1013] text-[#f9fafb]"
                                    />
                                    <InputOTPSlot
                                        index={5}
                                        className="border-[#3d4452] bg-[#0e1013] text-[#f9fafb]"
                                    />
                                </InputOTPGroup>
                            </InputOTP>
                        </div>
                        <InputError
                            message={
                                otpForm.errors.code || otpForm.errors.email
                            }
                        />
                    </div>

                    <Button
                        type="submit"
                        disabled={
                            otpForm.processing || otpForm.data.code.length < 6
                        }
                        data-test="verify-otp-button"
                        className="w-full rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        {otpForm.processing ? (
                            <Spinner />
                        ) : (
                            <ShieldCheck className="h-4 w-4" />
                        )}
                        Verificar código
                    </Button>

                    <div className="text-center">
                        <button
                            type="button"
                            onClick={handleResendOtp}
                            disabled={resendCooldown > 0}
                            className="text-xs text-[#9ba3af] hover:text-[#f59e0b] disabled:opacity-50"
                        >
                            {resendCooldown > 0
                                ? `Reenviar código en ${resendCooldown}s`
                                : 'Reenviar código'}
                        </button>
                    </div>
                </form>
            )}
        </>
    );
}
