import { Head, router, useForm } from '@inertiajs/react';
import {
    Calendar,
    Check,
    CreditCard,
    Mail,
    Package,
    Plus,
    Scissors,
    Send,
    SkipForward,
    Sparkles,
    Store,
    Trash2,
    Users,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';

type ScheduleRow = {
    day_of_week: number;
    day_type: 'closed' | 'walk_in_only' | 'appointments';
    open_time: string;
    close_time: string;
};

type ServiceItem = {
    id: number;
    name: string;
    duration_minutes: number;
    appointment_price: string;
    walk_in_price: string;
    suggested_return_days: number | null;
    photo_path: string | null;
};

type BarberItem = {
    id: number;
    name: string | null;
    username: string | null;
    specialty: string | null;
    commission_rate: string;
    can_operate_cash_register: boolean;
    avatar_path: string | null;
    service_ids: number[];
};

type ProductItem = {
    id: number;
    name: string;
    type: 'retail' | 'internal_supply';
    price: string | null;
    stock: number;
    min_stock: number;
    unit: string;
    supplier_name: string | null;
};

type ZoneItem = {
    id?: number;
    name: string;
    cost: string | number;
};

type Props = {
    initialStep: number;
    completedSteps: number[];
    skippedSteps: number[];
    onboardingCompleted: boolean;
    identity: {
        name: string;
        slogan: string;
        welcome_text: string;
        address: string;
        phone: string;
        hours_summary: string;
        map_lat: string;
        map_lng: string;
        logo_path: string;
    };
    schedules: ScheduleRow[];
    bookingRules: {
        min_advance_hours: number;
        open_days_ahead: number;
        cancel_min_hours: number;
        tolerance_minutes: number;
        no_show_suspension_limit: number;
        no_show_window_days: number;
    };
    services: ServiceItem[];
    barbers: BarberItem[];
    products: ProductItem[];
    storeRules: {
        shipping_mode: 'pickup_only' | 'flat_rate' | 'zones';
        flat_shipping_rate: number;
        unpaid_order_expiry_hours: number;
        bank_clabe: string;
        bank_qr_path: string;
        zones: ZoneItem[];
    };
    mailSettings: {
        gmail_address: string;
        has_app_password: boolean;
        from_name: string;
    };
    commercial: {
        monthly_revenue_goal: number;
        promotions: Array<{
            id: number;
            name: string;
            type: string;
            value: string;
            coupon_code: string | null;
        }>;
        portfolio_photos: Array<{
            id: number;
            title: string | null;
            photo_path: string;
            barber_name: string | null;
            service_name: string | null;
        }>;
    };
};

const STEPS = [
    { number: 1, title: 'Identidad', icon: Store },
    { number: 2, title: 'Calendario', icon: Calendar },
    { number: 3, title: 'Servicios', icon: Scissors },
    { number: 4, title: 'Barberos', icon: Users },
    { number: 5, title: 'Tienda e insumos', icon: Package },
    { number: 6, title: 'Reglas de tienda', icon: CreditCard },
    { number: 7, title: 'Correo Gmail', icon: Mail },
    { number: 8, title: 'Comercial', icon: Sparkles },
];

const DAY_NAMES = [
    'Domingo',
    'Lunes',
    'Martes',
    'Miércoles',
    'Jueves',
    'Viernes',
    'Sábado',
];

export default function AdminOnboarding(props: Props) {
    const [step, setStep] = useState<number>(props.initialStep || 1);
    const progressPercent = Math.round(
        (props.completedSteps.length / STEPS.length) * 100,
    );

    // Step 1 form
    const step1Form = useForm({
        name: props.identity.name,
        slogan: props.identity.slogan,
        welcome_text: props.identity.welcome_text,
        address: props.identity.address,
        phone: props.identity.phone,
        hours_summary: props.identity.hours_summary,
        map_lat: props.identity.map_lat,
        map_lng: props.identity.map_lng,
        logo: null as File | null,
    });

    // Step 2 form
    const step2Form = useForm({
        schedules: props.schedules,
        ...props.bookingRules,
    });

    // Step 3 form
    const serviceForm = useForm({
        name: '',
        description: '',
        category: '',
        duration_minutes: 30,
        appointment_price: '150',
        walk_in_price: '180',
        suggested_return_days: '21',
        photo: null as File | null,
    });

    // Step 4 form
    const barberForm = useForm({
        name: '',
        username: '',
        email: '',
        phone: '',
        password: '',
        specialty: '',
        bio: '',
        commission_rate: '50',
        can_operate_cash_register: false,
        service_ids: [] as number[],
        avatar: null as File | null,
    });

    // Step 5 form
    const productForm = useForm({
        name: '',
        type: 'retail' as 'retail' | 'internal_supply',
        description: '',
        category: '',
        price: '180',
        stock: 10,
        min_stock: 3,
        unit: 'pz',
        supplier_name: '',
        photo: null as File | null,
    });

    // Step 6 form
    const storeForm = useForm({
        shipping_mode: props.storeRules.shipping_mode,
        flat_shipping_rate: String(props.storeRules.flat_shipping_rate ?? 0),
        unpaid_order_expiry_hours:
            props.storeRules.unpaid_order_expiry_hours ?? 48,
        bank_clabe: props.storeRules.bank_clabe,
        bank_qr: null as File | null,
        zones:
            props.storeRules.zones.length > 0
                ? props.storeRules.zones
                : [{ name: '', cost: '35' }],
    });

    // Step 7 forms
    const mailForm = useForm({
        gmail_address: props.mailSettings.gmail_address,
        gmail_app_password: '',
        from_name: props.mailSettings.from_name,
    });

    const testMailForm = useForm({
        test_email: props.mailSettings.gmail_address || '',
    });

    // Step 8 form
    const commercialForm = useForm({
        monthly_revenue_goal: String(
            props.commercial.monthly_revenue_goal ?? 0,
        ),
        promotion_name: '',
        promotion_type: 'percentage',
        promotion_value: '',
        promotion_coupon_code: '',
        promotion_starts_at: '',
        promotion_ends_at: '',
        portfolio_barber_id: props.barbers[0]?.id
            ? String(props.barbers[0].id)
            : '',
        portfolio_service_id: props.services[0]?.id
            ? String(props.services[0].id)
            : '',
        portfolio_title: '',
        portfolio_photo: null as File | null,
    });

    const goToStep = (target: number) => {
        setStep(target);
        router.get(
            '/admin/asistente',
            { paso: target },
            { preserveState: true, replace: true },
        );
    };

    const handleSkip = () => {
        router.post(
            '/admin/asistente/omitir',
            { step },
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (step < 8) setStep(step + 1);
                },
            },
        );
    };

    const handleFinishEarly = () => {
        router.post('/admin/asistente/finalizar');
    };

    return (
        <>
            <Head title="Asistente de configuración inicial" />

            <div className="mx-auto max-w-5xl space-y-6">
                {/* Header + Progress */}
                <div className="space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <p className="font-mono text-xs tracking-widest text-[#f59e0b] uppercase">
                                Puesta en marcha · Paso {step} de {STEPS.length}
                            </p>
                            <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                                Asistente de configuración inicial
                            </h1>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleFinishEarly}
                                className="rounded-[2px] border-[#3d4452] bg-[#1a1e26] text-xs text-[#e2e4e9] hover:border-[#f59e0b]"
                            >
                                Ir al panel y continuar después
                            </Button>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <div className="flex justify-between font-mono text-xs text-[#9ba3af]">
                            <span>Progreso general</span>
                            <span>{progressPercent}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-[2px] border border-[#262a34] bg-[#0e1013]">
                            <div
                                className="h-full bg-[#f59e0b] transition-all"
                                style={{ width: `${progressPercent}%` }}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
                        {STEPS.map((s) => {
                            const Icon = s.icon;
                            const isCompleted = props.completedSteps.includes(
                                s.number,
                            );
                            const isCurrent = step === s.number;
                            return (
                                <button
                                    key={s.number}
                                    type="button"
                                    onClick={() => goToStep(s.number)}
                                    className={`flex flex-col items-center gap-1 rounded-[2px] border p-2 text-center transition-colors ${
                                        isCurrent
                                            ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f59e0b]'
                                            : isCompleted
                                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                                              : 'border-[#262a34] bg-[#0e1013] text-[#9ba3af] hover:border-[#3d4452]'
                                    }`}
                                >
                                    <div className="flex items-center gap-1">
                                        {isCompleted ? (
                                            <Check className="h-3.5 w-3.5" />
                                        ) : (
                                            <Icon className="h-3.5 w-3.5" />
                                        )}
                                        <span className="font-mono text-[11px] font-bold">
                                            {s.number}
                                        </span>
                                    </div>
                                    <span className="line-clamp-1 text-[11px] leading-tight">
                                        {s.title}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Step 1: Business Identity */}
                {step === 1 && (
                    <form
                        onSubmit={(e: FormEvent) => {
                            e.preventDefault();
                            step1Form.post('/admin/asistente/paso/1', {
                                forceFormData: true,
                                onSuccess: () => setStep(2),
                            });
                        }}
                        className="space-y-5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6"
                    >
                        <h2 className="font-display text-xl font-bold text-[#f9fafb]">
                            1. Identidad del negocio
                        </h2>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Nombre comercial
                                </Label>
                                <Input
                                    value={step1Form.data.name}
                                    onChange={(e) =>
                                        step1Form.setData(
                                            'name',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                                <InputError message={step1Form.errors.name} />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Teléfono de contacto
                                </Label>
                                <Input
                                    value={step1Form.data.phone}
                                    onChange={(e) =>
                                        step1Form.setData(
                                            'phone',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                                <InputError message={step1Form.errors.phone} />
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Dirección escrita
                                </Label>
                                <Input
                                    value={step1Form.data.address}
                                    onChange={(e) =>
                                        step1Form.setData(
                                            'address',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                                <InputError
                                    message={step1Form.errors.address}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Horario visible
                                </Label>
                                <Input
                                    value={step1Form.data.hours_summary}
                                    onChange={(e) =>
                                        step1Form.setData(
                                            'hours_summary',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Logotipo (opcional)
                                </Label>
                                <Input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) =>
                                        step1Form.setData(
                                            'logo',
                                            e.target.files?.[0] ?? null,
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Latitud del mapa (opcional)
                                </Label>
                                <Input
                                    value={step1Form.data.map_lat}
                                    onChange={(e) =>
                                        step1Form.setData(
                                            'map_lat',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="17.8789"
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Longitud del mapa (opcional)
                                </Label>
                                <Input
                                    value={step1Form.data.map_lng}
                                    onChange={(e) =>
                                        step1Form.setData(
                                            'map_lng',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="-92.4292"
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Lema de portada
                                </Label>
                                <Input
                                    value={step1Form.data.slogan}
                                    onChange={(e) =>
                                        step1Form.setData(
                                            'slogan',
                                            e.target.value,
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Texto de bienvenida
                                </Label>
                                <textarea
                                    rows={3}
                                    value={step1Form.data.welcome_text}
                                    onChange={(e) =>
                                        step1Form.setData(
                                            'welcome_text',
                                            e.target.value,
                                        )
                                    }
                                    className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] p-2.5 text-sm text-[#f9fafb]"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between pt-2">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={handleSkip}
                                className="text-xs text-[#9ba3af]"
                            >
                                <SkipForward className="h-4 w-4" />
                                Omitir paso
                            </Button>
                            <Button
                                type="submit"
                                disabled={step1Form.processing}
                                className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                {step1Form.processing && <Spinner />}
                                Guardar y continuar
                            </Button>
                        </div>
                    </form>
                )}

                {/* Step 2: Operational Calendar */}
                {step === 2 && (
                    <form
                        onSubmit={(e: FormEvent) => {
                            e.preventDefault();
                            step2Form.post('/admin/asistente/paso/2', {
                                onSuccess: () => setStep(3),
                            });
                        }}
                        className="space-y-5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6"
                    >
                        <h2 className="font-display text-xl font-bold text-[#f9fafb]">
                            2. Calendario operativo y reglas de reserva
                        </h2>

                        <div className="space-y-2.5">
                            {step2Form.data.schedules.map((row, idx) => (
                                <div
                                    key={row.day_of_week}
                                    className="grid items-center gap-3 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-3 sm:grid-cols-4"
                                >
                                    <span className="text-sm font-semibold text-[#f9fafb]">
                                        {DAY_NAMES[row.day_of_week]}
                                    </span>
                                    <select
                                        value={row.day_type}
                                        onChange={(e) => {
                                            const updated = [
                                                ...step2Form.data.schedules,
                                            ];
                                            updated[idx] = {
                                                ...row,
                                                day_type: e.target
                                                    .value as ScheduleRow['day_type'],
                                            };
                                            step2Form.setData(
                                                'schedules',
                                                updated,
                                            );
                                        }}
                                        className="h-9 rounded-[2px] border border-[#262a34] bg-[#14171d] px-2.5 text-xs text-[#f9fafb]"
                                    >
                                        <option value="appointments">
                                            Con citas
                                        </option>
                                        <option value="walk_in_only">
                                            Solo sin cita
                                        </option>
                                        <option value="closed">
                                            No laborable
                                        </option>
                                    </select>
                                    <Input
                                        type="time"
                                        disabled={row.day_type === 'closed'}
                                        value={row.open_time}
                                        onChange={(e) => {
                                            const updated = [
                                                ...step2Form.data.schedules,
                                            ];
                                            updated[idx] = {
                                                ...row,
                                                open_time: e.target.value,
                                            };
                                            step2Form.setData(
                                                'schedules',
                                                updated,
                                            );
                                        }}
                                        className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                    />
                                    <Input
                                        type="time"
                                        disabled={row.day_type === 'closed'}
                                        value={row.close_time}
                                        onChange={(e) => {
                                            const updated = [
                                                ...step2Form.data.schedules,
                                            ];
                                            updated[idx] = {
                                                ...row,
                                                close_time: e.target.value,
                                            };
                                            step2Form.setData(
                                                'schedules',
                                                updated,
                                            );
                                        }}
                                        className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                    />
                                </div>
                            ))}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Anticipación mínima (horas)
                                </Label>
                                <Input
                                    type="number"
                                    value={step2Form.data.min_advance_hours}
                                    onChange={(e) =>
                                        step2Form.setData(
                                            'min_advance_hours',
                                            Number(e.target.value),
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Días abiertos hacia adelante
                                </Label>
                                <Input
                                    type="number"
                                    value={step2Form.data.open_days_ahead}
                                    onChange={(e) =>
                                        step2Form.setData(
                                            'open_days_ahead',
                                            Number(e.target.value),
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Límite cancelación (horas antes)
                                </Label>
                                <Input
                                    type="number"
                                    value={step2Form.data.cancel_min_hours}
                                    onChange={(e) =>
                                        step2Form.setData(
                                            'cancel_min_hours',
                                            Number(e.target.value),
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Tolerancia de llegada (min)
                                </Label>
                                <Input
                                    type="number"
                                    value={step2Form.data.tolerance_minutes}
                                    onChange={(e) =>
                                        step2Form.setData(
                                            'tolerance_minutes',
                                            Number(e.target.value),
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Faltas para suspensión
                                </Label>
                                <Input
                                    type="number"
                                    value={
                                        step2Form.data.no_show_suspension_limit
                                    }
                                    onChange={(e) =>
                                        step2Form.setData(
                                            'no_show_suspension_limit',
                                            Number(e.target.value),
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Ventana de faltas (días)
                                </Label>
                                <Input
                                    type="number"
                                    value={step2Form.data.no_show_window_days}
                                    onChange={(e) =>
                                        step2Form.setData(
                                            'no_show_window_days',
                                            Number(e.target.value),
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between pt-2">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={handleSkip}
                                className="text-xs text-[#9ba3af]"
                            >
                                <SkipForward className="h-4 w-4" />
                                Omitir paso
                            </Button>
                            <Button
                                type="submit"
                                disabled={step2Form.processing}
                                className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                {step2Form.processing && <Spinner />}
                                Guardar y continuar
                            </Button>
                        </div>
                    </form>
                )}

                {/* Step 3: Services */}
                {step === 3 && (
                    <div className="space-y-6 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6">
                        <h2 className="font-display text-xl font-bold text-[#f9fafb]">
                            3. Catálogo de servicios
                        </h2>

                        <form
                            onSubmit={(e: FormEvent) => {
                                e.preventDefault();
                                serviceForm.post(
                                    '/admin/asistente/paso/3/servicios',
                                    {
                                        forceFormData: true,
                                        onSuccess: () =>
                                            serviceForm.reset(
                                                'name',
                                                'description',
                                                'photo',
                                            ),
                                    },
                                );
                            }}
                            className="grid gap-4 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-4 sm:grid-cols-3"
                        >
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Nombre del servicio
                                </Label>
                                <Input
                                    value={serviceForm.data.name}
                                    onChange={(e) =>
                                        serviceForm.setData(
                                            'name',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    placeholder="Corte clásico"
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                                <InputError message={serviceForm.errors.name} />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Duración (min)
                                </Label>
                                <Input
                                    type="number"
                                    value={serviceForm.data.duration_minutes}
                                    onChange={(e) =>
                                        serviceForm.setData(
                                            'duration_minutes',
                                            Number(e.target.value),
                                        )
                                    }
                                    required
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Días sugeridos de regreso
                                </Label>
                                <Input
                                    type="number"
                                    value={
                                        serviceForm.data.suggested_return_days
                                    }
                                    onChange={(e) =>
                                        serviceForm.setData(
                                            'suggested_return_days',
                                            e.target.value,
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Precio con cita ($)
                                </Label>
                                <Input
                                    type="number"
                                    step="0.01"
                                    value={serviceForm.data.appointment_price}
                                    onChange={(e) =>
                                        serviceForm.setData(
                                            'appointment_price',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Precio sin cita ($)
                                </Label>
                                <Input
                                    type="number"
                                    step="0.01"
                                    value={serviceForm.data.walk_in_price}
                                    onChange={(e) =>
                                        serviceForm.setData(
                                            'walk_in_price',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Foto (opcional)
                                </Label>
                                <Input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) =>
                                        serviceForm.setData(
                                            'photo',
                                            e.target.files?.[0] ?? null,
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                            </div>
                            <div className="sm:col-span-3">
                                <Button
                                    type="submit"
                                    disabled={serviceForm.processing}
                                    className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                                >
                                    <Plus className="h-4 w-4" />
                                    Agregar servicio
                                </Button>
                            </div>
                        </form>

                        {props.services.length > 0 && (
                            <div className="space-y-2">
                                {props.services.map((srv) => (
                                    <div
                                        key={srv.id}
                                        className="flex items-center justify-between rounded-[2px] border border-[#262a34] bg-[#0e1013] px-4 py-3 text-sm"
                                    >
                                        <div>
                                            <p className="font-semibold text-[#f9fafb]">
                                                {srv.name}
                                            </p>
                                            <p className="font-mono text-xs text-[#9ba3af]">
                                                {srv.duration_minutes} min · Con
                                                cita ${srv.appointment_price} ·
                                                Sin cita ${srv.walk_in_price}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.delete(
                                                    `/admin/asistente/paso/3/servicios/${srv.id}`,
                                                )
                                            }
                                            className="p-1.5 text-[#9ba3af] hover:text-red-400"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="flex items-center justify-between pt-2">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={handleSkip}
                                className="text-xs text-[#9ba3af]"
                            >
                                <SkipForward className="h-4 w-4" />
                                Omitir paso
                            </Button>
                            <Button
                                type="button"
                                onClick={() =>
                                    router.post(
                                        '/admin/asistente/paso/3/completar',
                                        {},
                                        { onSuccess: () => setStep(4) },
                                    )
                                }
                                className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                Continuar
                            </Button>
                        </div>
                    </div>
                )}

                {/* Step 4: Barbers */}
                {step === 4 && (
                    <div className="space-y-6 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6">
                        <h2 className="font-display text-xl font-bold text-[#f9fafb]">
                            4. Equipo de barberos
                        </h2>

                        <form
                            onSubmit={(e: FormEvent) => {
                                e.preventDefault();
                                barberForm.post(
                                    '/admin/asistente/paso/4/barberos',
                                    {
                                        forceFormData: true,
                                        onSuccess: () =>
                                            barberForm.reset(
                                                'name',
                                                'username',
                                                'email',
                                                'phone',
                                                'password',
                                                'specialty',
                                                'bio',
                                                'avatar',
                                            ),
                                    },
                                );
                            }}
                            className="grid gap-4 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-4 sm:grid-cols-2"
                        >
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Nombre completo
                                </Label>
                                <Input
                                    value={barberForm.data.name}
                                    onChange={(e) =>
                                        barberForm.setData(
                                            'name',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                                <InputError message={barberForm.errors.name} />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Usuario de acceso
                                </Label>
                                <Input
                                    value={barberForm.data.username}
                                    onChange={(e) =>
                                        barberForm.setData(
                                            'username',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    placeholder="carlos"
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                                <InputError
                                    message={barberForm.errors.username}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Contraseña inicial (mín. 8 caracteres)
                                </Label>
                                <PasswordInput
                                    value={barberForm.data.password}
                                    onChange={(e) =>
                                        barberForm.setData(
                                            'password',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                                <InputError
                                    message={barberForm.errors.password}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Comisión (%)
                                </Label>
                                <Input
                                    type="number"
                                    step="0.01"
                                    value={barberForm.data.commission_rate}
                                    onChange={(e) =>
                                        barberForm.setData(
                                            'commission_rate',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Correo (opcional, para recuperación)
                                </Label>
                                <Input
                                    type="email"
                                    value={barberForm.data.email}
                                    onChange={(e) =>
                                        barberForm.setData(
                                            'email',
                                            e.target.value,
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                                <InputError message={barberForm.errors.email} />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Especialidad
                                </Label>
                                <Input
                                    value={barberForm.data.specialty}
                                    onChange={(e) =>
                                        barberForm.setData(
                                            'specialty',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Fade, barba y navaja"
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                            </div>
                            <div className="flex items-center gap-2 sm:col-span-2">
                                <Checkbox
                                    id="can_operate_cash"
                                    checked={
                                        barberForm.data
                                            .can_operate_cash_register
                                    }
                                    onCheckedChange={(checked) =>
                                        barberForm.setData(
                                            'can_operate_cash_register',
                                            Boolean(checked),
                                        )
                                    }
                                />
                                <Label
                                    htmlFor="can_operate_cash"
                                    className="text-xs text-[#e2e4e9]"
                                >
                                    Puede operar caja (apertura, gastos y corte
                                    de caja)
                                </Label>
                            </div>
                            {props.services.length > 0 && (
                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label className="text-xs text-[#e2e4e9]">
                                        Servicios que realiza
                                    </Label>
                                    <div className="flex flex-wrap gap-2">
                                        {props.services.map((srv) => {
                                            const checked =
                                                barberForm.data.service_ids.includes(
                                                    srv.id,
                                                );
                                            return (
                                                <button
                                                    key={srv.id}
                                                    type="button"
                                                    onClick={() => {
                                                        const next = checked
                                                            ? barberForm.data.service_ids.filter(
                                                                  (id) =>
                                                                      id !==
                                                                      srv.id,
                                                              )
                                                            : [
                                                                  ...barberForm
                                                                      .data
                                                                      .service_ids,
                                                                  srv.id,
                                                              ];
                                                        barberForm.setData(
                                                            'service_ids',
                                                            next,
                                                        );
                                                    }}
                                                    className={`rounded-[2px] border px-2.5 py-1 text-xs ${
                                                        checked
                                                            ? 'border-[#f59e0b] bg-[#f59e0b]/20 text-[#f59e0b]'
                                                            : 'border-[#262a34] bg-[#14171d] text-[#9ba3af]'
                                                    }`}
                                                >
                                                    {srv.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            <div className="sm:col-span-2">
                                <Button
                                    type="submit"
                                    disabled={barberForm.processing}
                                    className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                                >
                                    <Plus className="h-4 w-4" />
                                    Registrar barbero
                                </Button>
                            </div>
                        </form>

                        {props.barbers.length > 0 && (
                            <div className="space-y-2">
                                {props.barbers.map((b) => (
                                    <div
                                        key={b.id}
                                        className="flex items-center justify-between rounded-[2px] border border-[#262a34] bg-[#0e1013] px-4 py-3 text-sm"
                                    >
                                        <div>
                                            <p className="font-semibold text-[#f9fafb]">
                                                {b.name}{' '}
                                                <span className="font-mono text-xs text-[#9ba3af]">
                                                    (@{b.username})
                                                </span>
                                            </p>
                                            <p className="font-mono text-xs text-[#9ba3af]">
                                                Comisión {b.commission_rate}%{' '}
                                                {b.can_operate_cash_register &&
                                                    '· Opera caja'}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.delete(
                                                    `/admin/asistente/paso/4/barberos/${b.id}`,
                                                )
                                            }
                                            className="p-1.5 text-[#9ba3af] hover:text-red-400"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="flex items-center justify-between pt-2">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={handleSkip}
                                className="text-xs text-[#9ba3af]"
                            >
                                <SkipForward className="h-4 w-4" />
                                Omitir paso
                            </Button>
                            <Button
                                type="button"
                                onClick={() =>
                                    router.post(
                                        '/admin/asistente/paso/4/completar',
                                        {},
                                        { onSuccess: () => setStep(5) },
                                    )
                                }
                                className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                Continuar
                            </Button>
                        </div>
                    </div>
                )}

                {/* Step 5: Products & Supplies */}
                {step === 5 && (
                    <div className="space-y-6 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6">
                        <h2 className="font-display text-xl font-bold text-[#f9fafb]">
                            5. Tienda e insumos internos
                        </h2>

                        <form
                            onSubmit={(e: FormEvent) => {
                                e.preventDefault();
                                productForm.post(
                                    '/admin/asistente/paso/5/productos',
                                    {
                                        forceFormData: true,
                                        onSuccess: () =>
                                            productForm.reset(
                                                'name',
                                                'description',
                                                'photo',
                                            ),
                                    },
                                );
                            }}
                            className="grid gap-4 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-4 sm:grid-cols-3"
                        >
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Tipo
                                </Label>
                                <select
                                    value={productForm.data.type}
                                    onChange={(e) =>
                                        productForm.setData(
                                            'type',
                                            e.target.value as
                                                | 'retail'
                                                | 'internal_supply',
                                        )
                                    }
                                    className="h-9 w-full rounded-[2px] border border-[#262a34] bg-[#14171d] px-2.5 text-xs text-[#f9fafb]"
                                >
                                    <option value="retail">
                                        Producto a la venta
                                    </option>
                                    <option value="internal_supply">
                                        Insumo interno
                                    </option>
                                </select>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Nombre
                                </Label>
                                <Input
                                    value={productForm.data.name}
                                    onChange={(e) =>
                                        productForm.setData(
                                            'name',
                                            e.target.value,
                                        )
                                    }
                                    required
                                    placeholder="Cera mate"
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    {productForm.data.type === 'retail'
                                        ? 'Precio venta ($)'
                                        : 'Unidad (pz, ml, etc.)'}
                                </Label>
                                {productForm.data.type === 'retail' ? (
                                    <Input
                                        type="number"
                                        step="0.01"
                                        value={productForm.data.price}
                                        onChange={(e) =>
                                            productForm.setData(
                                                'price',
                                                e.target.value,
                                            )
                                        }
                                        className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                    />
                                ) : (
                                    <Input
                                        value={productForm.data.unit}
                                        onChange={(e) =>
                                            productForm.setData(
                                                'unit',
                                                e.target.value,
                                            )
                                        }
                                        className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                    />
                                )}
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Existencia inicial
                                </Label>
                                <Input
                                    type="number"
                                    value={productForm.data.stock}
                                    onChange={(e) =>
                                        productForm.setData(
                                            'stock',
                                            Number(e.target.value),
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Stock mínimo (alerta)
                                </Label>
                                <Input
                                    type="number"
                                    value={productForm.data.min_stock}
                                    onChange={(e) =>
                                        productForm.setData(
                                            'min_stock',
                                            Number(e.target.value),
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Proveedor (opcional)
                                </Label>
                                <Input
                                    value={productForm.data.supplier_name}
                                    onChange={(e) =>
                                        productForm.setData(
                                            'supplier_name',
                                            e.target.value,
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                            </div>
                            <div className="sm:col-span-3">
                                <Button
                                    type="submit"
                                    disabled={productForm.processing}
                                    className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                                >
                                    <Plus className="h-4 w-4" />
                                    Agregar artículo
                                </Button>
                            </div>
                        </form>

                        {props.products.length > 0 && (
                            <div className="space-y-2">
                                {props.products.map((p) => (
                                    <div
                                        key={p.id}
                                        className="flex items-center justify-between rounded-[2px] border border-[#262a34] bg-[#0e1013] px-4 py-3 text-sm"
                                    >
                                        <div>
                                            <p className="font-semibold text-[#f9fafb]">
                                                {p.name}{' '}
                                                <span className="font-mono text-[11px] text-[#f59e0b]">
                                                    (
                                                    {p.type === 'retail'
                                                        ? 'Venta'
                                                        : 'Insumo'}
                                                    )
                                                </span>
                                            </p>
                                            <p className="font-mono text-xs text-[#9ba3af]">
                                                Stock: {p.stock} {p.unit} ·
                                                Mínimo: {p.min_stock}
                                                {p.price
                                                    ? ` · $${p.price}`
                                                    : ''}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.delete(
                                                    `/admin/asistente/paso/5/productos/${p.id}`,
                                                )
                                            }
                                            className="p-1.5 text-[#9ba3af] hover:text-red-400"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="flex items-center justify-between pt-2">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={handleSkip}
                                className="text-xs text-[#9ba3af]"
                            >
                                <SkipForward className="h-4 w-4" />
                                Omitir paso
                            </Button>
                            <Button
                                type="button"
                                onClick={() =>
                                    router.post(
                                        '/admin/asistente/paso/5/completar',
                                        {},
                                        { onSuccess: () => setStep(6) },
                                    )
                                }
                                className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                Continuar
                            </Button>
                        </div>
                    </div>
                )}

                {/* Step 6: Store Rules */}
                {step === 6 && (
                    <form
                        onSubmit={(e: FormEvent) => {
                            e.preventDefault();
                            storeForm.post('/admin/asistente/paso/6', {
                                forceFormData: true,
                                onSuccess: () => setStep(7),
                            });
                        }}
                        className="space-y-5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6"
                    >
                        <h2 className="font-display text-xl font-bold text-[#f9fafb]">
                            6. Reglas de tienda, envíos y transferencia
                        </h2>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Modalidad de entrega
                                </Label>
                                <select
                                    value={storeForm.data.shipping_mode}
                                    onChange={(e) =>
                                        storeForm.setData(
                                            'shipping_mode',
                                            e.target
                                                .value as Props['storeRules']['shipping_mode'],
                                        )
                                    }
                                    className="h-9 w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] px-2.5 text-sm text-[#f9fafb]"
                                >
                                    <option value="pickup_only">
                                        Solo recolección en barbería
                                    </option>
                                    <option value="flat_rate">
                                        Tarifa única a domicilio
                                    </option>
                                    <option value="zones">
                                        Por zonas / colonias
                                    </option>
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Vigencia pedidos sin pagar (horas)
                                </Label>
                                <Input
                                    type="number"
                                    value={
                                        storeForm.data.unpaid_order_expiry_hours
                                    }
                                    onChange={(e) =>
                                        storeForm.setData(
                                            'unpaid_order_expiry_hours',
                                            Number(e.target.value),
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>

                            {storeForm.data.shipping_mode === 'flat_rate' && (
                                <div className="space-y-1.5">
                                    <Label className="text-xs text-[#e2e4e9]">
                                        Tarifa fija de envío ($)
                                    </Label>
                                    <Input
                                        type="number"
                                        step="0.01"
                                        value={
                                            storeForm.data.flat_shipping_rate
                                        }
                                        onChange={(e) =>
                                            storeForm.setData(
                                                'flat_shipping_rate',
                                                e.target.value,
                                            )
                                        }
                                        className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                    />
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    CLABE interbancaria
                                </Label>
                                <Input
                                    value={storeForm.data.bank_clabe}
                                    onChange={(e) =>
                                        storeForm.setData(
                                            'bank_clabe',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="18 dígitos"
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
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
                                        storeForm.setData(
                                            'bank_qr',
                                            e.target.files?.[0] ?? null,
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                        </div>

                        {storeForm.data.shipping_mode === 'zones' && (
                            <div className="space-y-2 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-4">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs text-[#e2e4e9]">
                                        Zonas / colonias de envío
                                    </Label>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            storeForm.setData('zones', [
                                                ...storeForm.data.zones,
                                                { name: '', cost: '35' },
                                            ])
                                        }
                                        className="text-xs"
                                    >
                                        + Agregar zona
                                    </Button>
                                </div>
                                {storeForm.data.zones.map((z, idx) => (
                                    <div
                                        key={idx}
                                        className="grid grid-cols-2 gap-2"
                                    >
                                        <Input
                                            placeholder="Colonia o zona"
                                            value={z.name}
                                            onChange={(e) => {
                                                const next = [
                                                    ...storeForm.data.zones,
                                                ];
                                                next[idx] = {
                                                    ...z,
                                                    name: e.target.value,
                                                };
                                                storeForm.setData(
                                                    'zones',
                                                    next,
                                                );
                                            }}
                                            className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                        />
                                        <Input
                                            type="number"
                                            step="0.01"
                                            placeholder="Costo $"
                                            value={z.cost}
                                            onChange={(e) => {
                                                const next = [
                                                    ...storeForm.data.zones,
                                                ];
                                                next[idx] = {
                                                    ...z,
                                                    cost: e.target.value,
                                                };
                                                storeForm.setData(
                                                    'zones',
                                                    next,
                                                );
                                            }}
                                            className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                        />
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="flex items-center justify-between pt-2">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={handleSkip}
                                className="text-xs text-[#9ba3af]"
                            >
                                <SkipForward className="h-4 w-4" />
                                Omitir paso
                            </Button>
                            <Button
                                type="submit"
                                disabled={storeForm.processing}
                                className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                {storeForm.processing && <Spinner />}
                                Guardar y continuar
                            </Button>
                        </div>
                    </form>
                )}

                {/* Step 7: Gmail SMTP */}
                {step === 7 && (
                    <div className="space-y-6 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6">
                        <h2 className="font-display text-xl font-bold text-[#f9fafb]">
                            7. Correo de notificaciones (Gmail SMTP)
                        </h2>

                        <div className="grid gap-6 lg:grid-cols-2">
                            <form
                                onSubmit={(e: FormEvent) => {
                                    e.preventDefault();
                                    mailForm.post('/admin/asistente/paso/7', {
                                        onSuccess: () => setStep(8),
                                    });
                                }}
                                className="space-y-4"
                            >
                                <div className="space-y-1.5">
                                    <Label className="text-xs text-[#e2e4e9]">
                                        Cuenta Gmail del negocio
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
                                        {props.mailSettings.has_app_password &&
                                            '(configurada)'}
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
                                </div>
                                <div className="space-y-1.5">
                                    <Label className="text-xs text-[#e2e4e9]">
                                        Nombre visible del remitente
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
                                </div>

                                <div className="flex items-center justify-between pt-2">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={handleSkip}
                                        className="text-xs text-[#9ba3af]"
                                    >
                                        <SkipForward className="h-4 w-4" />
                                        Omitir paso
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={mailForm.processing}
                                        className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                                    >
                                        {mailForm.processing && <Spinner />}
                                        Guardar y continuar
                                    </Button>
                                </div>
                            </form>

                            <form
                                onSubmit={(e: FormEvent) => {
                                    e.preventDefault();
                                    testMailForm.post(
                                        '/admin/asistente/test-mail',
                                    );
                                }}
                                className="h-fit space-y-4 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-4"
                            >
                                <h3 className="text-sm font-semibold text-[#f9fafb]">
                                    Enviar correo de prueba
                                </h3>
                                <p className="text-xs text-[#9ba3af]">
                                    Guarda primero tu cuenta Gmail y luego envía
                                    un correo de prueba para verificar el envío
                                    SMTP.
                                </p>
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
                                    placeholder="tucorreo@ejemplo.com"
                                    className="rounded-[2px] border-[#262a34] bg-[#14171d] text-[#f9fafb]"
                                />
                                <Button
                                    type="submit"
                                    variant="outline"
                                    disabled={testMailForm.processing}
                                    data-test="send-test-smtp-button"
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
                )}

                {/* Step 8: Commercial Content */}
                {step === 8 && (
                    <form
                        onSubmit={(e: FormEvent) => {
                            e.preventDefault();
                            commercialForm.post('/admin/asistente/paso/8', {
                                forceFormData: true,
                            });
                        }}
                        className="space-y-5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-6"
                    >
                        <h2 className="font-display text-xl font-bold text-[#f9fafb]">
                            8. Contenido comercial opcional
                        </h2>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Meta mensual de ingresos ($)
                                </Label>
                                <Input
                                    type="number"
                                    step="0.01"
                                    value={
                                        commercialForm.data.monthly_revenue_goal
                                    }
                                    onChange={(e) =>
                                        commercialForm.setData(
                                            'monthly_revenue_goal',
                                            e.target.value,
                                        )
                                    }
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Promoción inicial (opcional)
                                </Label>
                                <Input
                                    value={commercialForm.data.promotion_name}
                                    onChange={(e) =>
                                        commercialForm.setData(
                                            'promotion_name',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Apertura 10%"
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs text-[#e2e4e9]">
                                    Descuento (% o monto)
                                </Label>
                                <Input
                                    type="number"
                                    value={commercialForm.data.promotion_value}
                                    onChange={(e) =>
                                        commercialForm.setData(
                                            'promotion_value',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="10"
                                    className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                />
                            </div>

                            {props.barbers.length > 0 &&
                                props.services.length > 0 && (
                                    <>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs text-[#e2e4e9]">
                                                Foto inicial de galería
                                                (opcional)
                                            </Label>
                                            <Input
                                                type="file"
                                                accept="image/*"
                                                onChange={(e) =>
                                                    commercialForm.setData(
                                                        'portfolio_photo',
                                                        e.target.files?.[0] ??
                                                            null,
                                                    )
                                                }
                                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs text-[#e2e4e9]">
                                                Título de la foto
                                            </Label>
                                            <Input
                                                value={
                                                    commercialForm.data
                                                        .portfolio_title
                                                }
                                                onChange={(e) =>
                                                    commercialForm.setData(
                                                        'portfolio_title',
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Mid Fade"
                                                className="rounded-[2px] border-[#262a34] bg-[#0e1013] text-[#f9fafb]"
                                            />
                                        </div>
                                    </>
                                )}
                        </div>

                        <div className="flex items-center justify-between pt-2">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={handleSkip}
                                className="text-xs text-[#9ba3af]"
                            >
                                <SkipForward className="h-4 w-4" />
                                Omitir y finalizar
                            </Button>
                            <Button
                                type="submit"
                                disabled={commercialForm.processing}
                                className="rounded-[2px] bg-[#f59e0b] font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                {commercialForm.processing && <Spinner />}
                                Finalizar asistente
                            </Button>
                        </div>
                    </form>
                )}
            </div>
        </>
    );
}
