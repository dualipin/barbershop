import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    KeyRound,
    Landmark,
    Mail,
    Percent,
    Plus,
    Send,
    Sparkles,
    Target,
    Trash2,
    Truck,
    User,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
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
    discountSettings: {
        quick_options: Array<{ label: string; type: string; value: number }>;
        barber_max_percent: number;
        daily_alert_threshold: number;
        bank_clabe: string;
        bank_qr_path: string;
    };
    storeSettings?: {
        shipping_mode: 'pickup_only' | 'flat_rate' | 'zones';
        flat_shipping_rate: number;
        unpaid_order_expiry_hours: number;
        zones: Array<{ id?: number; name: string; cost: number }>;
    };
    commercialSettings?: {
        monthly_revenue_goal: number;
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
    discountSettings,
    storeSettings,
    commercialSettings,
    onboarding,
}: Props) {
    const [shippingMode, setShippingMode] = useState<
        'pickup_only' | 'flat_rate' | 'zones'
    >(storeSettings?.shipping_mode ?? 'pickup_only');
    const [flatRate, setFlatRate] = useState(
        String(storeSettings?.flat_shipping_rate ?? 0),
    );
    const [expiryHours, setExpiryHours] = useState(
        String(storeSettings?.unpaid_order_expiry_hours ?? 48),
    );
    const [zones, setZones] = useState<Array<{ name: string; cost: string }>>(
        () =>
            (storeSettings?.zones ?? []).map((z) => ({
                name: z.name,
                cost: String(z.cost),
            })),
    );
    const [savingStore, setSavingStore] = useState(false);

    const handleStoreSubmit = (e: FormEvent) => {
        e.preventDefault();
        setSavingStore(true);
        router.post(
            '/admin/configuracion/tienda',
            {
                shipping_mode: shippingMode,
                flat_shipping_rate: Number(flatRate || 0),
                unpaid_order_expiry_hours: Number(expiryHours || 48),
                zones:
                    shippingMode === 'zones'
                        ? zones
                              .filter((z) => z.name.trim() !== '')
                              .map((z) => ({
                                  name: z.name.trim(),
                                  cost: Number(z.cost || 0),
                              }))
                        : [],
            },
            { onFinish: () => setSavingStore(false) },
        );
    };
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

    const commercialForm = useForm({
        monthly_revenue_goal: String(
            commercialSettings?.monthly_revenue_goal ?? 0,
        ),
    });

    const discountBankForm = useForm<{
        barber_max_percent: string;
        daily_alert_threshold: string;
        quick_options_json: string;
        bank_clabe: string;
        bank_qr: File | null;
    }>({
        barber_max_percent: String(discountSettings.barber_max_percent),
        daily_alert_threshold: String(discountSettings.daily_alert_threshold),
        quick_options_json: JSON.stringify(discountSettings.quick_options),
        bank_clabe: discountSettings.bank_clabe,
        bank_qr: null,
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

    const handleDiscountBankSubmit = (e: FormEvent) => {
        e.preventDefault();
        discountBankForm.post('/admin/configuracion/descuentos', {
            forceFormData: true,
        });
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

                {/* Discounts & Bank Transfer Settings */}
                <form
                    onSubmit={handleDiscountBankSubmit}
                    className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5"
                >
                    <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                        <Percent className="h-4 w-4 text-[#f59e0b]" />
                        Descuentos del barbero y datos de transferencia
                    </h2>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label className="text-xs text-[#e2e4e9]">
                                Tope máximo de descuento sin autorización (%)
                            </Label>
                            <Input
                                type="number"
                                min="0"
                                max="100"
                                step="1"
                                value={discountBankForm.data.barber_max_percent}
                                onChange={(e) =>
                                    discountBankForm.setData(
                                        'barber_max_percent',
                                        e.target.value,
                                    )
                                }
                                required
                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] font-mono text-[#f9fafb]"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs text-[#e2e4e9]">
                                Umbral de alerta de descuentos diarios por
                                barbero
                            </Label>
                            <Input
                                type="number"
                                min="1"
                                max="50"
                                value={
                                    discountBankForm.data.daily_alert_threshold
                                }
                                onChange={(e) =>
                                    discountBankForm.setData(
                                        'daily_alert_threshold',
                                        e.target.value,
                                    )
                                }
                                required
                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] font-mono text-[#f9fafb]"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label className="text-xs text-[#e2e4e9]">
                            Opciones rápidas de descuento (JSON)
                        </Label>
                        <Input
                            value={discountBankForm.data.quick_options_json}
                            onChange={(e) =>
                                discountBankForm.setData(
                                    'quick_options_json',
                                    e.target.value,
                                )
                            }
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] font-mono text-xs text-[#f9fafb]"
                        />
                    </div>

                    <div className="grid gap-4 border-t border-[#262a34] pt-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label className="flex items-center gap-1.5 text-xs text-[#e2e4e9]">
                                <Landmark className="h-3.5 w-3.5 text-[#f59e0b]" />
                                CLABE interbancaria para transferencias
                            </Label>
                            <Input
                                value={discountBankForm.data.bank_clabe}
                                onChange={(e) =>
                                    discountBankForm.setData(
                                        'bank_clabe',
                                        e.target.value,
                                    )
                                }
                                placeholder="012345678901234567"
                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] font-mono text-[#f9fafb]"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs text-[#e2e4e9]">
                                Imagen QR de transferencia (opcional)
                            </Label>
                            <Input
                                type="file"
                                accept="image/*"
                                onChange={(e) =>
                                    discountBankForm.setData(
                                        'bank_qr',
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-xs text-[#e2e4e9]"
                            />
                        </div>
                    </div>

                    <Button
                        type="submit"
                        disabled={discountBankForm.processing}
                        className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        {discountBankForm.processing && <Spinner />}
                        Guardar reglas y datos bancarios
                    </Button>
                </form>

                {/* Store Shipping & Order Expiry Settings */}
                <form
                    onSubmit={handleStoreSubmit}
                    className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5"
                >
                    <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#f9fafb]">
                        <Truck className="h-4 w-4 text-[#f59e0b]" />
                        Tienda en línea, envíos y vencimiento de pedidos
                    </h2>

                    <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5">
                            <Label className="text-xs text-[#e2e4e9]">
                                Modalidad de entrega
                            </Label>
                            <select
                                value={shippingMode}
                                onChange={(e) =>
                                    setShippingMode(
                                        e.target.value as
                                            | 'pickup_only'
                                            | 'flat_rate'
                                            | 'zones',
                                    )
                                }
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-3 py-2 text-sm text-[#f9fafb]"
                            >
                                <option value="pickup_only">
                                    Solo recoger en barbería
                                </option>
                                <option value="flat_rate">
                                    Envío con tarifa fija
                                </option>
                                <option value="zones">
                                    Envío por colonia / zona
                                </option>
                            </select>
                        </div>

                        {shippingMode === 'flat_rate' && (
                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Tarifa fija de envío ($)
                                </Label>
                                <Input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={flatRate}
                                    onChange={(e) =>
                                        setFlatRate(e.target.value)
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] font-mono text-[#f9fafb]"
                                />
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label className="text-xs text-[#e2e4e9]">
                                Vencimiento de pedidos sin pago (horas)
                            </Label>
                            <Input
                                type="number"
                                min="1"
                                max="720"
                                value={expiryHours}
                                onChange={(e) => setExpiryHours(e.target.value)}
                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] font-mono text-[#f9fafb]"
                            />
                        </div>
                    </div>

                    {shippingMode === 'zones' && (
                        <div className="space-y-2 rounded-[4px] border border-[#262a34] bg-[#0e1013] p-4">
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-semibold text-[#f59e0b]">
                                    Colonias / Zonas de envío
                                </p>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setZones((prev) => [
                                            ...prev,
                                            { name: '', cost: '30' },
                                        ])
                                    }
                                    className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#14171d] px-2.5 py-1 text-xs text-[#f9fafb]"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    Agregar zona
                                </button>
                            </div>
                            {zones.map((z, idx) => (
                                <div key={idx} className="flex gap-2">
                                    <Input
                                        placeholder="Nombre de colonia/zona"
                                        value={z.name}
                                        onChange={(e) =>
                                            setZones((prev) =>
                                                prev.map((row, i) =>
                                                    i === idx
                                                        ? {
                                                              ...row,
                                                              name: e.target
                                                                  .value,
                                                          }
                                                        : row,
                                                ),
                                            )
                                        }
                                        className="rounded-[2px] border-[#262a34] bg-[#14171d] text-xs text-[#f9fafb]"
                                    />
                                    <Input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        placeholder="Costo"
                                        value={z.cost}
                                        onChange={(e) =>
                                            setZones((prev) =>
                                                prev.map((row, i) =>
                                                    i === idx
                                                        ? {
                                                              ...row,
                                                              cost: e.target
                                                                  .value,
                                                          }
                                                        : row,
                                                ),
                                            )
                                        }
                                        className="w-28 rounded-[2px] border-[#262a34] bg-[#14171d] font-mono text-xs text-[#f9fafb]"
                                    />
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setZones((prev) =>
                                                prev.filter(
                                                    (_, i) => i !== idx,
                                                ),
                                            )
                                        }
                                        className="px-2 text-red-400"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    <Button
                        type="submit"
                        disabled={savingStore}
                        className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        {savingStore && <Spinner />}
                        Guardar configuración de tienda
                    </Button>
                </form>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        commercialForm.post('/admin/configuracion/comercial');
                    }}
                    className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5"
                >
                    <div className="flex items-center gap-2 border-b border-[#262a34] pb-3">
                        <Target className="h-4 w-4 text-[#f59e0b]" />
                        <h2 className="font-display text-base font-bold text-[#f9fafb]">
                            Meta comercial mensual
                        </h2>
                    </div>

                    <div className="max-w-sm space-y-1.5">
                        <Label className="text-xs text-[#e2e4e9]">
                            Meta mensual de ingresos ($)
                        </Label>
                        <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={commercialForm.data.monthly_revenue_goal}
                            onChange={(e) =>
                                commercialForm.setData(
                                    'monthly_revenue_goal',
                                    e.target.value,
                                )
                            }
                            className="rounded-[2px] border-[#262a34] bg-[#0e1013] font-mono text-[#f9fafb]"
                        />
                        <p className="text-[11px] text-[#717b8f]">
                            Se utiliza para mostrar la barra de avance en la
                            pestaña Rendimiento del Panel principal.
                        </p>
                        <InputError
                            message={commercialForm.errors.monthly_revenue_goal}
                        />
                    </div>

                    <Button
                        type="submit"
                        disabled={commercialForm.processing}
                        className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                    >
                        {commercialForm.processing && <Spinner />}
                        Guardar meta mensual
                    </Button>
                </form>
            </div>
        </>
    );
}
