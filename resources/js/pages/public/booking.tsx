import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Calendar,
    Check,
    Clock,
    Edit2,
    MapPin,
    MessageCircle,
    Scissors,
    ShieldAlert,
    User,
    UserPlus,
    Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { SharedPageProps } from '@/types/auth';

type ServiceOption = {
    id: number;
    name: string;
    description: string | null;
    category: string | null;
    photo_path: string | null;
    duration_minutes: number;
    appointment_price: string;
    walk_in_price: string;
    is_package: boolean;
    is_favorite: boolean;
};

type BarberOption = {
    id: number;
    name: string;
    avatar_path: string | null;
    specialty: string | null;
    status: string;
    is_habitual: boolean;
    service_ids: number[];
    absence_info: {
        is_absent: boolean;
        message: string;
        returns_at: string | null;
        suggested_barbers: Array<{ id: number; name: string }>;
    } | null;
};

type CalendarDay = {
    date: string;
    status: string;
    slots_count: number;
    message: string | null;
};

type SlotItem = {
    time: string;
    starts_at: string;
    ends_at: string;
    barber_ids: number[];
};

type NearestSlot = {
    date: string;
    time: string;
    starts_at: string;
    ends_at: string;
    barber_id: number;
    barber_name: string;
    is_same_barber: boolean;
};

type SuspensionSummary = {
    is_suspended: boolean;
    reason: string;
    suspended_at: string | null;
    no_show_dates: Array<{
        id: number;
        date: string;
        formatted: string;
        service: string;
    }>;
    whatsapp_url: string;
    business_phone: string;
};

type Props = {
    services: ServiceOption[];
    barbers: BarberOption[];
    savedGuests: string[];
    suspension: SuspensionSummary | null;
    bookingRules: {
        min_advance_hours: number;
        open_days_ahead: number;
        cancel_min_hours: number;
        tolerance_minutes: number;
    };
    business: {
        name: string;
        address: string;
        phone: string;
    };
    initial: {
        service_id: number | null;
        barber_id: number | 'any' | null;
        date: string | null;
        time: string | null;
        step: number;
    };
};

const DRAFT_STORAGE_KEY = 'jadhi_booking_draft_v2';

function getXsrfToken(): string {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

export default function BookingPage({
    services,
    barbers,
    savedGuests,
    suspension,
    bookingRules,
    business,
    initial,
}: Props) {
    const { auth } = usePage<SharedPageProps>().props;
    const isAuthenticated = Boolean(auth?.user);

    const [step, setStep] = useState<number>(() => {
        if (initial.step === 5 && isAuthenticated) return 5;
        if (initial.service_id && initial.barber_id)
            return Math.max(3, initial.step);
        if (initial.service_id) return 2;
        return 1;
    });

    const [selectedServiceId, setSelectedServiceId] = useState<number | null>(
        initial.service_id,
    );
    const [selectedBarber, setSelectedBarber] = useState<number | 'any' | null>(
        initial.barber_id,
    );
    const [selectedDate, setSelectedDate] = useState<string>(
        initial.date || '',
    );
    const [selectedSlot, setSelectedSlot] = useState<SlotItem | null>(null);
    const [notes, setNotes] = useState<string>('');

    // Guest / beneficiary selection
    const [changingRecipient, setChangingRecipient] = useState(false);
    const [guestName, setGuestName] = useState<string | null>(null);
    const [customGuestInput, setCustomGuestInput] = useState('');
    const [showCustomGuestField, setShowCustomGuestField] = useState(false);

    // Calendar & slots state
    const [calendarDays, setCalendarDays] = useState<CalendarDay[]>([]);
    const [loadingCalendar, setLoadingCalendar] = useState(false);
    const [daySlots, setDaySlots] = useState<SlotItem[]>([]);
    const [dayStatus, setDayStatus] = useState<string>('available');
    const [dayMessage, setDayMessage] = useState<string | null>(null);
    const [absenceInfo, setAbsenceInfo] =
        useState<BarberOption['absence_info']>(null);
    const [loadingSlots, setLoadingSlots] = useState(false);

    // Confirm / Conflict / Duplicate state
    const [submitting, setSubmitting] = useState(false);
    const [conflictMessage, setConflictMessage] = useState<string | null>(null);
    const [nearestSlots, setNearestSlots] = useState<NearestSlot[]>([]);
    const [duplicateInfo, setDuplicateInfo] = useState<{
        message: string;
        existing?: { time: string; barber_name: string; service_name: string };
    } | null>(null);

    const selectedService = useMemo(
        () => services.find((s) => s.id === selectedServiceId) ?? null,
        [services, selectedServiceId],
    );

    const eligibleBarbers = useMemo(() => {
        if (!selectedServiceId) return barbers;
        return barbers.filter((b) => b.service_ids.includes(selectedServiceId));
    }, [barbers, selectedServiceId]);

    const selectedBarberObj = useMemo(() => {
        if (selectedBarber === null || selectedBarber === 'any') return null;
        return barbers.find((b) => b.id === selectedBarber) ?? null;
    }, [barbers, selectedBarber]);

    // Restore draft from sessionStorage when returning from Step 4 login
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
        if (!raw) return;

        try {
            const draft = JSON.parse(raw) as {
                serviceId?: number;
                barber?: number | 'any';
                date?: string;
                slot?: SlotItem;
                guestName?: string | null;
                notes?: string;
            };
            if (!selectedServiceId && draft.serviceId)
                setSelectedServiceId(draft.serviceId);
            if (!selectedBarber && draft.barber)
                setSelectedBarber(draft.barber);
            if (!selectedDate && draft.date) setSelectedDate(draft.date);
            if (!selectedSlot && draft.slot) setSelectedSlot(draft.slot);
            if (draft.guestName !== undefined) setGuestName(draft.guestName);
            if (draft.notes) setNotes(draft.notes);

            if (
                isAuthenticated &&
                draft.serviceId &&
                draft.barber &&
                draft.slot
            ) {
                setStep(5);
                window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
            }
        } catch {
            // ignore malformed draft
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthenticated]);

    // Load calendar overview whenever entering step 3
    useEffect(() => {
        if (step !== 3 || !selectedServiceId || !selectedBarber) return;

        let cancelled = false;
        const loadCalendar = async () => {
            setLoadingCalendar(true);
            try {
                const params = new URLSearchParams({
                    service_id: String(selectedServiceId),
                    barber_id: String(selectedBarber),
                });
                const res = await fetch(
                    `/reservar/calendario?${params.toString()}`,
                    {
                        headers: { Accept: 'application/json' },
                    },
                );
                if (!res.ok || cancelled) return;
                const data = await res.json();
                const days = (data.days ?? []) as CalendarDay[];
                setCalendarDays(days);

                if (!selectedDate) {
                    const firstOpen = days.find(
                        (d) => d.status === 'available' && d.slots_count > 0,
                    );
                    if (firstOpen) {
                        setSelectedDate(firstOpen.date);
                    } else if (days.length > 0) {
                        const firstNonPast = days.find(
                            (d) => d.status !== 'past',
                        );
                        if (firstNonPast) setSelectedDate(firstNonPast.date);
                    }
                }
            } finally {
                if (!cancelled) setLoadingCalendar(false);
            }
        };

        void loadCalendar();
        return () => {
            cancelled = true;
        };
    }, [step, selectedServiceId, selectedBarber, selectedDate]);

    // Load slots for selected date
    useEffect(() => {
        if (!selectedServiceId || !selectedBarber || !selectedDate) return;

        let cancelled = false;
        const loadSlots = async () => {
            setLoadingSlots(true);
            try {
                const params = new URLSearchParams({
                    service_id: String(selectedServiceId),
                    barber_id: String(selectedBarber),
                    date: selectedDate,
                });
                const res = await fetch(
                    `/reservar/disponibilidad?${params.toString()}`,
                    {
                        headers: { Accept: 'application/json' },
                    },
                );
                if (!res.ok || cancelled) return;
                const data = await res.json();
                setDayStatus(data.status ?? 'available');
                setDayMessage(data.message ?? null);
                setDaySlots(data.slots ?? []);
                setAbsenceInfo(data.absence_info ?? null);

                if (initial.time && !selectedSlot) {
                    const matched = (data.slots ?? []).find(
                        (s: SlotItem) => s.time === initial.time,
                    );
                    if (matched) setSelectedSlot(matched);
                }
            } finally {
                if (!cancelled) setLoadingSlots(false);
            }
        };

        void loadSlots();
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedServiceId, selectedBarber, selectedDate]);

    const goToStep4Or5 = (slot: SlotItem) => {
        setSelectedSlot(slot);
        setConflictMessage(null);
        setDuplicateInfo(null);

        if (isAuthenticated) {
            setStep(5);
            return;
        }

        // Persist draft and send to unified login (Step 4)
        if (typeof window !== 'undefined') {
            window.sessionStorage.setItem(
                DRAFT_STORAGE_KEY,
                JSON.stringify({
                    serviceId: selectedServiceId,
                    barber: selectedBarber,
                    date: selectedDate,
                    slot,
                    guestName,
                    notes,
                }),
            );
        }

        const returnParams = new URLSearchParams({
            paso: '5',
            servicio: String(selectedServiceId ?? ''),
            barbero: String(selectedBarber ?? 'any'),
            fecha: selectedDate,
            hora: slot.time,
        });
        const returnTo = `/reservar?${returnParams.toString()}`;
        router.visit(
            `/login?context=booking&returnTo=${encodeURIComponent(returnTo)}`,
        );
    };

    const handleConfirm = async (override?: {
        barberId?: number | 'any';
        startsAt?: string;
    }) => {
        const finalServiceId = selectedServiceId;
        const finalBarber = override?.barberId ?? selectedBarber;
        const finalStartsAt = override?.startsAt ?? selectedSlot?.starts_at;

        if (!finalServiceId || !finalStartsAt) return;

        setSubmitting(true);
        setConflictMessage(null);
        setDuplicateInfo(null);

        try {
            const res = await fetch('/reservar/confirmar', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': getXsrfToken(),
                },
                credentials: 'same-origin',
                body: JSON.stringify({
                    service_id: finalServiceId,
                    barber_id:
                        finalBarber === null ? 'any' : String(finalBarber),
                    starts_at: finalStartsAt,
                    guest_name: guestName,
                    notes,
                }),
            });

            const data = await res.json();

            if (res.ok && data.confirmed) {
                if (typeof window !== 'undefined') {
                    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
                }
                toast.success('Tu cita quedó confirmada.');
                router.visit(data.redirect_url || '/cliente/citas');
                return;
            }

            if (res.status === 409 && data.conflict) {
                setConflictMessage(
                    data.message ||
                        'Otro cliente confirmó ese horario instantes antes. Elige uno cercano:',
                );
                setNearestSlots(data.nearest_slots ?? []);
                if (data.refreshed_availability) {
                    setDaySlots(data.refreshed_availability.slots ?? []);
                    setDayStatus(
                        data.refreshed_availability.status ?? 'available',
                    );
                    setDayMessage(data.refreshed_availability.message ?? null);
                }
                setSelectedSlot(null);
                return;
            }

            if (res.status === 422 && data.duplicate) {
                setDuplicateInfo({
                    message:
                        data.message || 'Ya tienes un corte reservado este día',
                    existing: data.existing_appointment,
                });
                return;
            }

            toast.error(
                data.message ||
                    'No se pudo confirmar tu cita. Intenta de nuevo.',
            );
        } finally {
            setSubmitting(false);
        }
    };

    const cancelDeadlineLabel = useMemo(() => {
        if (!selectedSlot) return '';
        const starts = new Date(selectedSlot.starts_at);
        const deadline = new Date(
            starts.getTime() - bookingRules.cancel_min_hours * 60 * 60 * 1000,
        );
        return deadline.toLocaleString('es-MX', {
            weekday: 'short',
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
        });
    }, [selectedSlot, bookingRules.cancel_min_hours]);

    if (suspension?.is_suspended) {
        return (
            <div className="min-h-screen bg-[#0e1013] px-4 py-10 text-[#e2e4e9]">
                <Head title="Reservar cita — Barbería Jadhi" />
                <div className="mx-auto max-w-xl space-y-6">
                    <Link
                        href={isAuthenticated ? '/cliente' : '/'}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9ba3af] hover:text-[#f59e0b]"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Volver
                    </Link>

                    <div className="space-y-4 rounded-[4px] border border-red-500/40 bg-[#14171d] p-6">
                        <div className="flex items-start gap-3">
                            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-red-400" />
                            <div className="space-y-1.5">
                                <h1 className="font-display text-xl font-bold text-[#f9fafb]">
                                    Reservas en línea pausadas temporalmente
                                </h1>
                                <p className="text-sm text-[#e2e4e9]">
                                    {suspension.reason}
                                </p>
                            </div>
                        </div>

                        {suspension.no_show_dates.length > 0 && (
                            <div className="space-y-2 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-4">
                                <p className="font-mono text-[11px] tracking-wider text-[#9ba3af] uppercase">
                                    Faltas registradas:
                                </p>
                                <ul className="space-y-1.5 text-xs text-[#e2e4e9]">
                                    {suspension.no_show_dates.map((item) => (
                                        <li
                                            key={item.id}
                                            className="flex items-center justify-between"
                                        >
                                            <span>{item.service}</span>
                                            <span className="font-mono text-[#f59e0b]">
                                                {item.formatted}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <p className="text-xs leading-relaxed text-[#9ba3af]">
                            Sigues siendo bienvenido directamente en la barbería
                            por orden de llegada (sin cita) en{' '}
                            <span className="font-semibold text-[#f9fafb]">
                                {business.address}
                            </span>
                            .
                        </p>

                        <a
                            href={suspension.whatsapp_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-[2px] bg-[#f59e0b] px-4 py-2.5 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                        >
                            <MessageCircle className="h-4 w-4" />
                            Solicitar reactivación por WhatsApp
                        </a>
                    </div>
                </div>
            </div>
        );
    }

    const stepsMeta = [
        { num: 1, label: 'Corte' },
        { num: 2, label: 'Barbero' },
        { num: 3, label: 'Fecha y hora' },
        { num: 4, label: 'Acceso' },
        { num: 5, label: 'Confirmar' },
    ];

    return (
        <div className="min-h-screen bg-[#0e1013] px-4 py-6 text-[#e2e4e9] sm:py-10">
            <Head title="Reservar cita — Barbería Jadhi" />

            <div className="mx-auto max-w-3xl space-y-6">
                {/* Top Bar */}
                <div className="flex items-center justify-between">
                    <Link
                        href={isAuthenticated ? '/cliente' : '/'}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9ba3af] hover:text-[#f59e0b]"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        {isAuthenticated
                            ? 'Volver a mi panel'
                            : 'Volver al inicio'}
                    </Link>
                    <span className="font-mono text-xs text-[#717b8f]">
                        {business.name}
                    </span>
                </div>

                {/* 5-Step Progress */}
                <div className="grid grid-cols-5 gap-1.5 rounded-[4px] border border-[#262a34] bg-[#14171d] p-2">
                    {stepsMeta.map((item) => {
                        const isDone =
                            step > item.num ||
                            (item.num === 4 && isAuthenticated);
                        const isCurrent = step === item.num;
                        return (
                            <button
                                key={item.num}
                                type="button"
                                disabled={!isDone}
                                onClick={() => isDone && setStep(item.num)}
                                className={`rounded-[2px] px-2 py-2 text-center transition-colors ${
                                    isCurrent
                                        ? 'bg-[#f59e0b] font-bold text-[#0e1013]'
                                        : isDone
                                          ? 'bg-[#1a1e26] text-[#e2e4e9] hover:border-[#f59e0b]'
                                          : 'cursor-default text-[#717b8f] opacity-60'
                                }`}
                            >
                                <span className="block font-mono text-[10px]">
                                    Paso {item.num}
                                </span>
                                <span className="block truncate text-[11px]">
                                    {item.label}
                                </span>
                            </button>
                        );
                    })}
                </div>

                {/* STEP 1: Service */}
                {step === 1 && (
                    <div className="space-y-4">
                        <div>
                            <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                                1. Elige tu corte o paquete
                            </h1>
                            <p className="text-xs text-[#9ba3af]">
                                El precio con cita se congela al confirmar tu
                                reserva.
                            </p>
                        </div>

                        {services.length === 0 ? (
                            <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-6 text-center text-sm text-[#9ba3af]">
                                Aún no hay servicios activos disponibles para
                                reservar.
                            </div>
                        ) : (
                            <div className="grid gap-3 sm:grid-cols-2">
                                {services.map((service) => (
                                    <button
                                        key={service.id}
                                        type="button"
                                        onClick={() => {
                                            setSelectedServiceId(service.id);
                                            setSelectedSlot(null);
                                            setStep(2);
                                        }}
                                        className={`rounded-[4px] border p-4 text-left transition-colors ${
                                            selectedServiceId === service.id
                                                ? 'border-[#f59e0b] bg-[#f59e0b]/10'
                                                : 'border-[#262a34] bg-[#14171d] hover:border-[#f59e0b]/60'
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-display text-base font-bold text-[#f9fafb]">
                                                        {service.name}
                                                    </span>
                                                    {service.is_favorite && (
                                                        <span className="rounded-[2px] bg-[#f59e0b]/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#f59e0b]">
                                                            Tu favorito
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="mt-0.5 font-mono text-[11px] text-[#9ba3af]">
                                                    {service.duration_minutes}{' '}
                                                    min
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="font-mono text-lg font-bold text-[#f59e0b]">
                                                    $
                                                    {Number(
                                                        service.appointment_price,
                                                    ).toFixed(0)}
                                                </p>
                                                <p className="font-mono text-[10px] text-[#717b8f]">
                                                    Sin cita: $
                                                    {Number(
                                                        service.walk_in_price,
                                                    ).toFixed(0)}
                                                </p>
                                            </div>
                                        </div>
                                        {service.description && (
                                            <p className="mt-2 line-clamp-2 text-xs text-[#9ba3af]">
                                                {service.description}
                                            </p>
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* STEP 2: Barber */}
                {step === 2 && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                                    2. Elige tu barbero
                                </h1>
                                <p className="text-xs text-[#9ba3af]">
                                    Para:{' '}
                                    <span className="font-semibold text-[#f59e0b]">
                                        {selectedService?.name}
                                    </span>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setStep(1)}
                                className="text-xs font-semibold text-[#9ba3af] hover:text-[#f59e0b]"
                            >
                                Cambiar corte
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setSelectedBarber('any');
                                setSelectedSlot(null);
                                setStep(3);
                            }}
                            className={`flex w-full items-center justify-between rounded-[4px] border p-4 text-left transition-colors ${
                                selectedBarber === 'any'
                                    ? 'border-[#f59e0b] bg-[#f59e0b]/10'
                                    : 'border-[#3d4452] bg-[#14171d] hover:border-[#f59e0b]'
                            }`}
                        >
                            <div className="flex items-center gap-3">
                                <div className="flex h-11 w-11 items-center justify-center rounded-[4px] bg-[#f59e0b] text-[#0e1013]">
                                    <Users className="h-5 w-5" />
                                </div>
                                <div>
                                    <p className="font-display text-base font-bold text-[#f9fafb]">
                                        Cualquier barbero disponible
                                    </p>
                                    <p className="text-xs text-[#9ba3af]">
                                        Muestra todos los horarios libres del
                                        equipo para este servicio.
                                    </p>
                                </div>
                            </div>
                        </button>

                        <div className="grid gap-3 sm:grid-cols-2">
                            {eligibleBarbers.map((barber) => (
                                <button
                                    key={barber.id}
                                    type="button"
                                    onClick={() => {
                                        setSelectedBarber(barber.id);
                                        setSelectedSlot(null);
                                        setStep(3);
                                    }}
                                    className={`space-y-2 rounded-[4px] border p-4 text-left transition-colors ${
                                        selectedBarber === barber.id
                                            ? 'border-[#f59e0b] bg-[#f59e0b]/10'
                                            : 'border-[#262a34] bg-[#14171d] hover:border-[#f59e0b]/60'
                                    }`}
                                >
                                    <div className="flex items-center gap-3">
                                        {barber.avatar_path ? (
                                            <img
                                                src={barber.avatar_path}
                                                alt={barber.name}
                                                className="h-11 w-11 rounded-[4px] border border-[#3d4452] object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-11 w-11 items-center justify-center rounded-[4px] bg-[#1a1e26] text-[#f59e0b]">
                                                <User className="h-5 w-5" />
                                            </div>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                                <p className="truncate font-display text-sm font-bold text-[#f9fafb]">
                                                    {barber.name}
                                                </p>
                                                {barber.is_habitual && (
                                                    <span className="rounded-[2px] bg-[#f59e0b]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#f59e0b]">
                                                        Habitual
                                                    </span>
                                                )}
                                            </div>
                                            <p className="truncate text-xs text-[#9ba3af]">
                                                {barber.specialty || 'Barbero'}
                                            </p>
                                        </div>
                                    </div>

                                    {barber.absence_info?.is_absent && (
                                        <p className="rounded-[2px] bg-[#f59e0b]/10 px-2.5 py-1.5 text-[11px] text-[#f59e0b]">
                                            {barber.absence_info.message}
                                        </p>
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* STEP 3: Date & Time */}
                {step === 3 && (
                    <div className="space-y-5">
                        <div className="flex items-center justify-between">
                            <div>
                                <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                                    3. Elige fecha y hora
                                </h1>
                                <p className="text-xs text-[#9ba3af]">
                                    {selectedService?.name} ·{' '}
                                    {selectedBarber === 'any'
                                        ? 'Cualquier barbero disponible'
                                        : selectedBarberObj?.name}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setStep(2)}
                                className="text-xs font-semibold text-[#9ba3af] hover:text-[#f59e0b]"
                            >
                                Cambiar barbero
                            </button>
                        </div>

                        {/* Horizontal Date Picker */}
                        <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                            <p className="font-mono text-[11px] tracking-wider text-[#9ba3af] uppercase">
                                Días disponibles (próximos{' '}
                                {bookingRules.open_days_ahead} días)
                            </p>

                            {loadingCalendar ? (
                                <p className="text-xs text-[#9ba3af]">
                                    Calculando disponibilidad real...
                                </p>
                            ) : (
                                <div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-7">
                                    {calendarDays
                                        .filter(
                                            (d) =>
                                                d.status !== 'past' &&
                                                d.status !== 'out_of_window',
                                        )
                                        .map((day) => {
                                            const dObj = new Date(
                                                `${day.date}T12:00:00`,
                                            );
                                            const isSelected =
                                                selectedDate === day.date;
                                            const isWalkIn =
                                                day.status === 'walk_in_only';
                                            const isClosed =
                                                day.status === 'closed';
                                            const isDisabled = isClosed;

                                            return (
                                                <button
                                                    key={day.date}
                                                    type="button"
                                                    disabled={isDisabled}
                                                    onClick={() => {
                                                        setSelectedDate(
                                                            day.date,
                                                        );
                                                        setSelectedSlot(null);
                                                    }}
                                                    title={
                                                        day.message ?? undefined
                                                    }
                                                    className={`rounded-[2px] border p-2 text-center transition-colors ${
                                                        isSelected
                                                            ? 'border-[#f59e0b] bg-[#f59e0b] font-bold text-[#0e1013]'
                                                            : isWalkIn
                                                              ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                                                              : isDisabled
                                                                ? 'cursor-not-allowed border-[#262a34] bg-[#0e1013] text-[#717b8f] opacity-40'
                                                                : 'border-[#262a34] bg-[#1a1e26] text-[#e2e4e9] hover:border-[#f59e0b]'
                                                    }`}
                                                >
                                                    <span className="block font-mono text-[10px] uppercase">
                                                        {dObj.toLocaleDateString(
                                                            'es-MX',
                                                            {
                                                                weekday:
                                                                    'short',
                                                            },
                                                        )}
                                                    </span>
                                                    <span className="block text-sm font-bold">
                                                        {dObj.getDate()}
                                                    </span>
                                                    <span className="block font-mono text-[9px]">
                                                        {isWalkIn
                                                            ? 'Sin cita'
                                                            : isClosed
                                                              ? 'Cerrado'
                                                              : `${day.slots_count} lib.`}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                </div>
                            )}
                        </div>

                        {/* Day Slots / Walk-in-only / Barber absent */}
                        <div className="space-y-3 rounded-[4px] border border-[#262a34] bg-[#14171d] p-4">
                            <p className="font-mono text-[11px] tracking-wider text-[#9ba3af] uppercase">
                                Horarios libres{' '}
                                {selectedDate ? `para ${selectedDate}` : ''}
                            </p>

                            {loadingSlots ? (
                                <p className="text-xs text-[#9ba3af]">
                                    Cargando horarios...
                                </p>
                            ) : dayStatus === 'walk_in_only' ? (
                                <div className="rounded-[2px] border border-amber-500/40 bg-amber-500/10 p-4 text-sm font-medium text-amber-300">
                                    {dayMessage ||
                                        'Este día solo atendemos sin cita, ven directo'}
                                </div>
                            ) : dayStatus === 'barber_absent' && absenceInfo ? (
                                <div className="space-y-3 rounded-[2px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 p-4">
                                    <p className="text-sm font-semibold text-[#f59e0b]">
                                        {absenceInfo.message}
                                    </p>
                                    {absenceInfo.suggested_barbers.length >
                                        0 && (
                                        <div className="space-y-2">
                                            <p className="text-xs text-[#e2e4e9]">
                                                Puedes elegir otro barbero que
                                                realiza este servicio:
                                            </p>
                                            <div className="flex flex-wrap gap-2">
                                                {absenceInfo.suggested_barbers.map(
                                                    (alt) => (
                                                        <button
                                                            key={alt.id}
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedBarber(
                                                                    alt.id,
                                                                );
                                                                setSelectedSlot(
                                                                    null,
                                                                );
                                                            }}
                                                            className="rounded-[2px] border border-[#3d4452] bg-[#14171d] px-3 py-1.5 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                                                        >
                                                            Ver horarios con{' '}
                                                            {alt.name}
                                                        </button>
                                                    ),
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : daySlots.length === 0 ? (
                                <p className="text-xs text-[#9ba3af]">
                                    {dayMessage ||
                                        'No hay horarios libres en esta fecha. Prueba con otro día.'}
                                </p>
                            ) : (
                                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                                    {daySlots.map((slot) => (
                                        <button
                                            key={slot.time}
                                            type="button"
                                            onClick={() => goToStep4Or5(slot)}
                                            className={`rounded-[2px] border py-2.5 font-mono text-xs font-bold transition-colors ${
                                                selectedSlot?.time === slot.time
                                                    ? 'border-[#f59e0b] bg-[#f59e0b] text-[#0e1013]'
                                                    : 'border-[#3d4452] bg-[#1a1e26] text-[#f9fafb] hover:border-[#f59e0b] hover:text-[#f59e0b]'
                                            }`}
                                        >
                                            {slot.time}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* STEP 5: Summary & Confirm */}
                {step === 5 && selectedService && selectedSlot && (
                    <div className="space-y-5">
                        <div>
                            <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                                5. Confirma tu cita
                            </h1>
                            <p className="text-xs text-[#9ba3af]">
                                Revisa los detalles. Tu cita quedará confirmada
                                al instante.
                            </p>
                        </div>

                        {/* Concurrency conflict alert with 1-tap nearest slots */}
                        {conflictMessage && (
                            <div className="space-y-3 rounded-[4px] border border-red-500/40 bg-red-500/10 p-4">
                                <div className="flex items-start gap-2.5">
                                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                                    <p className="text-sm font-semibold text-[#f9fafb]">
                                        {conflictMessage}
                                    </p>
                                </div>

                                {nearestSlots.length > 0 && (
                                    <div className="space-y-2">
                                        <p className="text-xs text-[#e2e4e9]">
                                            Horarios libres más cercanos:
                                        </p>
                                        <div className="grid gap-2 sm:grid-cols-2">
                                            {nearestSlots.map((ns) => (
                                                <button
                                                    key={`${ns.starts_at}-${ns.barber_id}`}
                                                    type="button"
                                                    disabled={submitting}
                                                    onClick={() => {
                                                        setSelectedBarber(
                                                            ns.barber_id,
                                                        );
                                                        setSelectedDate(
                                                            ns.date,
                                                        );
                                                        setSelectedSlot({
                                                            time: ns.time,
                                                            starts_at:
                                                                ns.starts_at,
                                                            ends_at: ns.ends_at,
                                                            barber_ids: [
                                                                ns.barber_id,
                                                            ],
                                                        });
                                                        void handleConfirm({
                                                            barberId:
                                                                ns.barber_id,
                                                            startsAt:
                                                                ns.starts_at,
                                                        });
                                                    }}
                                                    className="flex items-center justify-between rounded-[2px] border border-[#f59e0b]/60 bg-[#14171d] px-3 py-2 text-left text-xs hover:bg-[#f59e0b]/15"
                                                >
                                                    <span className="font-semibold text-[#f9fafb]">
                                                        {ns.date} · {ns.time}
                                                    </span>
                                                    <span className="text-[#f59e0b]">
                                                        {ns.barber_name}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Same-day duplicate service rule alert */}
                        {duplicateInfo && (
                            <div className="space-y-3 rounded-[4px] border border-amber-500/40 bg-amber-500/10 p-4">
                                <p className="text-sm font-semibold text-amber-300">
                                    {duplicateInfo.message}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                    <Link
                                        href="/cliente/citas"
                                        className="rounded-[2px] border border-[#3d4452] bg-[#14171d] px-3 py-1.5 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                                    >
                                        Ver mi cita activa
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setDuplicateInfo(null);
                                            setChangingRecipient(true);
                                            setShowCustomGuestField(true);
                                        }}
                                        className="rounded-[2px] bg-[#f59e0b] px-3 py-1.5 text-xs font-bold text-[#0e1013]"
                                    >
                                        Reservar para otra persona
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Summary Card */}
                        <div className="divide-y divide-[#262a34] rounded-[4px] border border-[#262a34] bg-[#14171d]">
                            <div className="flex items-center justify-between p-4">
                                <div className="flex items-center gap-3">
                                    <Scissors className="h-4 w-4 text-[#f59e0b]" />
                                    <div>
                                        <p className="text-xs text-[#9ba3af]">
                                            Servicio
                                        </p>
                                        <p className="text-sm font-bold text-[#f9fafb]">
                                            {selectedService.name}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="font-mono text-base font-bold text-[#f59e0b]">
                                        $
                                        {Number(
                                            selectedService.appointment_price,
                                        ).toFixed(2)}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setStep(1)}
                                        className="text-xs text-[#9ba3af] hover:text-[#f59e0b]"
                                        title="Editar corte"
                                    >
                                        <Edit2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center justify-between p-4">
                                <div className="flex items-center gap-3">
                                    <User className="h-4 w-4 text-[#f59e0b]" />
                                    <div>
                                        <p className="text-xs text-[#9ba3af]">
                                            Barbero
                                        </p>
                                        <p className="text-sm font-bold text-[#f9fafb]">
                                            {selectedBarber === 'any'
                                                ? 'Cualquier barbero disponible'
                                                : selectedBarberObj?.name}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setStep(2)}
                                    className="text-xs text-[#9ba3af] hover:text-[#f59e0b]"
                                    title="Editar barbero"
                                >
                                    <Edit2 className="h-3.5 w-3.5" />
                                </button>
                            </div>

                            <div className="flex items-center justify-between p-4">
                                <div className="flex items-center gap-3">
                                    <Calendar className="h-4 w-4 text-[#f59e0b]" />
                                    <div>
                                        <p className="text-xs text-[#9ba3af]">
                                            Fecha y hora
                                        </p>
                                        <p className="font-mono text-sm font-bold text-[#f9fafb]">
                                            {selectedDate} · {selectedSlot.time}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setStep(3)}
                                    className="text-xs text-[#9ba3af] hover:text-[#f59e0b]"
                                    title="Editar fecha y hora"
                                >
                                    <Edit2 className="h-3.5 w-3.5" />
                                </button>
                            </div>

                            {/* ¿Para quién es la cita? */}
                            <div className="space-y-3 p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-[#9ba3af]">
                                            ¿Para quién es la cita?
                                        </p>
                                        <p className="text-sm font-bold text-[#f9fafb]">
                                            Para:{' '}
                                            {guestName
                                                ? guestName
                                                : `${auth.user?.name || 'Tú'} (tú)`}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setChangingRecipient(
                                                (prev) => !prev,
                                            )
                                        }
                                        className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                                    >
                                        Cambiar
                                    </button>
                                </div>

                                {changingRecipient && (
                                    <div className="space-y-2.5 rounded-[2px] border border-[#262a34] bg-[#0e1013] p-3">
                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setGuestName(null);
                                                    setShowCustomGuestField(
                                                        false,
                                                    );
                                                    setChangingRecipient(false);
                                                }}
                                                className={`rounded-[2px] border px-3 py-1 text-xs font-semibold ${
                                                    guestName === null
                                                        ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f59e0b]'
                                                        : 'border-[#3d4452] bg-[#1a1e26] text-[#e2e4e9]'
                                                }`}
                                            >
                                                {auth.user?.name || 'Yo'} (tú)
                                            </button>

                                            {savedGuests.map((name) => (
                                                <button
                                                    key={name}
                                                    type="button"
                                                    onClick={() => {
                                                        setGuestName(name);
                                                        setShowCustomGuestField(
                                                            false,
                                                        );
                                                        setChangingRecipient(
                                                            false,
                                                        );
                                                    }}
                                                    className={`rounded-[2px] border px-3 py-1 text-xs font-semibold ${
                                                        guestName === name
                                                            ? 'border-[#f59e0b] bg-[#f59e0b]/15 text-[#f59e0b]'
                                                            : 'border-[#3d4452] bg-[#1a1e26] text-[#e2e4e9]'
                                                    }`}
                                                >
                                                    {name}
                                                </button>
                                            ))}

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setShowCustomGuestField(
                                                        true,
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1 text-xs font-semibold text-[#f59e0b]"
                                            >
                                                <UserPlus className="h-3.5 w-3.5" />
                                                Otra persona
                                            </button>
                                        </div>

                                        {showCustomGuestField && (
                                            <div className="flex gap-2">
                                                <input
                                                    type="text"
                                                    value={customGuestInput}
                                                    onChange={(e) =>
                                                        setCustomGuestInput(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Nombre de la persona (ej. Mateo)"
                                                    className="flex-1 rounded-[2px] border border-[#262a34] bg-[#14171d] px-3 py-1.5 text-xs text-[#f9fafb]"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const clean =
                                                            customGuestInput.trim();
                                                        if (clean.length > 0) {
                                                            setGuestName(clean);
                                                            setChangingRecipient(
                                                                false,
                                                            );
                                                            setShowCustomGuestField(
                                                                false,
                                                            );
                                                        }
                                                    }}
                                                    className="rounded-[2px] bg-[#f59e0b] px-3 py-1.5 text-xs font-bold text-[#0e1013]"
                                                >
                                                    Usar
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2 p-4 text-xs text-[#9ba3af]">
                                <div className="flex items-center gap-2">
                                    <MapPin className="h-3.5 w-3.5 text-[#f59e0b]" />
                                    <span>{business.address}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Clock className="h-3.5 w-3.5 text-[#f59e0b]" />
                                    <span>
                                        Tolerancia de llegada:{' '}
                                        <strong className="text-[#f9fafb]">
                                            {bookingRules.tolerance_minutes}{' '}
                                            minutos
                                        </strong>
                                        . Puedes cancelar o reprogramar hasta{' '}
                                        <strong className="text-[#f9fafb]">
                                            {cancelDeadlineLabel}
                                        </strong>
                                        .
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label
                                className="text-xs text-[#9ba3af]"
                                htmlFor="booking-notes"
                            >
                                Nota opcional para el barbero
                            </label>
                            <textarea
                                id="booking-notes"
                                rows={2}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Ej. Patillas rectas, poco arriba..."
                                className="w-full rounded-[2px] border border-[#262a34] bg-[#14171d] px-3 py-2 text-xs text-[#f9fafb]"
                            />
                        </div>

                        <button
                            type="button"
                            disabled={submitting}
                            onClick={() => void handleConfirm()}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-[2px] bg-[#f59e0b] py-3.5 text-sm font-bold text-[#0e1013] hover:bg-[#d97706] disabled:opacity-60"
                        >
                            <Check className="h-4 w-4" />
                            {submitting ? 'Confirmando...' : 'Confirmar cita'}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
