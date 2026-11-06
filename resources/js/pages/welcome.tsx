import { useState, useId } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { dashboard, login, register } from '@/routes';
import {
    Scissors,
    Clock,
    MapPin,
    Phone,
    ShieldCheck,
    ChevronRight,
    User,
    ArrowRight,
    Check,
    CalendarCheck,
    Menu,
    X,
} from 'lucide-react';

interface Service {
    id: string;
    name: string;
    category: 'corte' | 'barba' | 'completo';
    duration: string;
    price: number;
    spec: string;
    description: string;
    includes: string[];
}

interface Barber {
    id: string;
    name: string;
    role: string;
    experience: string;
    specialty: string;
    status: 'disponible' | 'en_servicio';
    quote: string;
}

const SERVICES: Service[] = [
    {
        id: 'corte-industrial',
        name: 'Corte Taller & Precisión',
        category: 'corte',
        duration: '45 min',
        price: 26,
        spec: 'Acero al carbono 440C • Pulido de cuello',
        description: 'Diagnóstico morfológico craneal, degradado milimétrico con máquina calibrada y acabado artesanal con tijera japonesa.',
        includes: [
            'Lavado con champú exfoliante de carbón activado',
            'Corte estructurado y perfilado con navaja',
            'Peinado térmico con cera mate de arcilla',
        ],
    },
    {
        id: 'afeitado-ritual',
        name: 'Afeitado Clásico a Navaja Libre',
        category: 'barba',
        duration: '40 min',
        price: 22,
        spec: 'Navaja de filo barbero • Vapor a 65°C',
        description: 'La experiencia tradicional del afeitado al vapor. Doble toalla caliente, espuma batida a brocha de tejón y afeitado en dos pasadas.',
        includes: [
            'Aceite preshave protector con notas de cedro',
            'Espuma densa en caliente y navaja esterilizada',
            'Compresa fría de mentol y piedra de alumbre mineral',
        ],
    },
    {
        id: 'esculpido-barba',
        name: 'Esculpido y Alineación de Barba',
        category: 'barba',
        duration: '35 min',
        price: 20,
        spec: 'Geometría facial • Perfilado de pómulos',
        description: 'Diseño arquitectónico de barba acorde a la mandíbula. Rebaje de volumen con máquina y definición quirúrgica de líneas con navaja.',
        includes: [
            'Marcación precisa de mejillas y cuello',
            'Tratamiento térmico con bálsamo de karité',
            'Cepillado con cerdas de jabalí y aceite nutritivo',
        ],
    },
    {
        id: 'experiencia-maestra',
        name: 'La Forja Completa (Corte + Barba + Vapor)',
        category: 'completo',
        duration: '80 min',
        price: 42,
        spec: 'Tratamiento insignia • Ritual integral',
        description: 'El servicio insuperable del taller. Sesión completa de corte meticuloso seguido del ritual de afeitado con masaje capilar.',
        includes: [
            'Corte y desvanecido completo de precisión',
            'Ritual de toallas calientes y afeitado o perfilado',
            'Masaje de cuello y cuero cabelludo con tónico revitalizante',
            'Bebida artesanal de cortesía (café expreso o bourbon)',
        ],
    },
];

const BARBERS: Barber[] = [
    {
        id: 'mateo-hierro',
        name: 'Mateo Roldán',
        role: 'Maestro Barbero & Fundador',
        experience: '14 años de oficio',
        specialty: 'Fades clásicos y navaja libre tradicional',
        status: 'disponible',
        quote: 'Un corte no es moda pasajera; es la arquitectura que sostiene tu presencia.',
    },
    {
        id: 'lucas-acero',
        name: 'Lucas Varga',
        role: 'Especialista en Geometría Facial',
        experience: '9 años de oficio',
        specialty: 'Esculpido de barbas densas y degradados razor-fade',
        status: 'disponible',
        quote: 'El filo de la navaja no perdona la duda: cada trazo debe ser certero y calibrado.',
    },
    {
        id: 'diego-yunke',
        name: 'Diego Morales',
        role: 'Técnico de Estilo & Textura',
        experience: '8 años de oficio',
        specialty: 'Cortes texturizados, crop industrial y peinados de tijera',
        status: 'en_servicio',
        quote: 'Entender la caída natural del cabello es la clave del corte que mantiene su forma.',
    },
];

const HOURS = [
    { days: 'Lunes a Viernes', hours: '09:00 - 20:30', note: 'Jornada continua' },
    { days: 'Sábados de Taller', hours: '08:30 - 18:30', note: 'Reserva previa recomendada' },
    { days: 'Domingos', hours: 'Cerrado', note: 'Afilado y mantenimiento de instrumental' },
];

export default function Welcome() {
    const { auth } = usePage().props as { auth?: { user?: { name: string; email: string } } };

    const [activeServiceId, setActiveServiceId] = useState<string>('experiencia-maestra');
    const [selectedBarberId, setSelectedBarberId] = useState<string>('mateo-hierro');
    const [bookingDate, setBookingDate] = useState<string>('2026-11-06');
    const [bookingTime, setBookingTime] = useState<string>('11:00');
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const bookingInputId = useId();

    const activeService = SERVICES.find((s) => s.id === activeServiceId) ?? SERVICES[3];
    const activeBarber = BARBERS.find((b) => b.id === selectedBarberId) ?? BARBERS[0];

    return (
        <div className="min-h-screen bg-[#0e1013] text-[#e2e4e9] antialiased selection:bg-[#d97706] selection:text-[#0e1013]">
            <Head title="HIERRO & NAVAJA — Taller de Barbería Industrial" />

            {/* Top Operational Status Bar */}
            <div className="border-b border-[#242831] bg-[#14171d] px-4 py-2 font-mono text-xs text-[#9ba3af] tabular-nums">
                <div className="mx-auto flex max-w-7xl items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#f59e0b] opacity-75"></span>
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#f59e0b]"></span>
                        </span>
                        <span className="font-bold uppercase tracking-wider text-[#f59e0b]">Taller Operativo</span>
                        <span className="text-[#4a5263]">•</span>
                        <span className="hidden sm:inline text-[#cbd5e1]">Atención con turno exclusivo</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                        <span className="text-[#848d9d]">Hoy:</span>
                        <span className="font-bold text-[#f59e0b]">4 cupos disponibles</span>
                    </div>
                </div>
            </div>

            {/* Main Navigation Header */}
            <header className="sticky top-0 z-40 border-b border-[#262a34] bg-[#111317]/95 backdrop-blur-md">
                <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
                    {/* Brand Identifier */}
                    <a href="#inicio" className="group flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xs border border-[#3d4452] bg-[#1a1e26] text-[#f59e0b] transition-colors group-hover:border-[#f59e0b]">
                            <Scissors className="h-5 w-5 transform transition-transform group-hover:rotate-45" />
                        </div>
                        <div className="flex flex-col">
                            <span className="font-display text-base font-bold tracking-wider text-[#f3f4f6]">
                                HIERRO &amp; NAVAJA
                            </span>
                            <span className="font-mono text-[10px] tracking-widest text-[#848d9d]">
                                ATELIER DE CORTE • BARCELONA
                            </span>
                        </div>
                    </a>

                    {/* Navigation Links */}
                    <nav className="hidden md:flex items-center gap-8 font-mono text-xs font-bold uppercase tracking-wider text-[#9ba3af]">
                        <a href="#servicios" className="transition-colors hover:text-[#f59e0b]">
                            Servicios
                        </a>
                        <a href="#ritual" className="transition-colors hover:text-[#f59e0b]">
                            El Ritual
                        </a>
                        <a href="#maestros" className="transition-colors hover:text-[#f59e0b]">
                            Maestros
                        </a>
                        <a href="#reservar" className="transition-colors hover:text-[#f59e0b]">
                            Reservar
                        </a>
                        <a href="#taller" className="transition-colors hover:text-[#f59e0b]">
                            Taller
                        </a>
                    </nav>

                    {/* Auth & Actions */}
                    <div className="hidden sm:flex items-center gap-3">
                        {auth?.user ? (
                            <Link
                                href={dashboard()}
                                className="inline-flex items-center gap-2 rounded-xs border border-[#f59e0b] bg-[#f59e0b]/10 px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#f59e0b] transition-all hover:bg-[#f59e0b] hover:text-[#0e1013]"
                            >
                                <User className="h-3.5 w-3.5" />
                                Panel de {auth.user.name.split(' ')[0]}
                            </Link>
                        ) : (
                            <>
                                <Link
                                    href={login()}
                                    className="rounded-xs border border-[#323846] bg-[#161a22] px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#d1d5db] transition-all hover:border-[#4b5568] hover:bg-[#202531] hover:text-white"
                                >
                                    Acceder
                                </Link>
                                <Link
                                    href={register()}
                                    className="inline-flex items-center gap-1.5 rounded-xs border border-[#d97706] bg-[#d97706] px-4 py-2 font-mono text-xs font-black uppercase tracking-wider text-[#0e1013] transition-all hover:bg-[#f59e0b]"
                                >
                                    Registrarse
                                    <ChevronRight className="h-3.5 w-3.5" />
                                </Link>
                            </>
                        )}
                    </div>

                    {/* Mobile Hamburger Button */}
                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        className="flex md:hidden h-10 w-10 items-center justify-center rounded-xs border border-[#323846] bg-[#181c24] text-[#d1d5db]"
                        aria-label="Abrir menú"
                    >
                        {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </button>
                </div>

                {/* Mobile Dropdown Nav */}
                {mobileMenuOpen && (
                    <div className="md:hidden border-t border-[#262a34] bg-[#14171d] px-4 py-5 font-mono text-xs uppercase tracking-wider">
                        <div className="flex flex-col gap-4">
                            <a
                                href="#servicios"
                                onClick={() => setMobileMenuOpen(false)}
                                className="py-2 text-[#d1d5db] hover:text-[#f59e0b]"
                            >
                                Servicios &amp; Tarifas
                            </a>
                            <a
                                href="#ritual"
                                onClick={() => setMobileMenuOpen(false)}
                                className="py-2 text-[#d1d5db] hover:text-[#f59e0b]"
                            >
                                El Ritual de Navaja
                            </a>
                            <a
                                href="#maestros"
                                onClick={() => setMobileMenuOpen(false)}
                                className="py-2 text-[#d1d5db] hover:text-[#f59e0b]"
                            >
                                Maestros del Taller
                            </a>
                            <a
                                href="#reservar"
                                onClick={() => setMobileMenuOpen(false)}
                                className="py-2 text-[#d1d5db] hover:text-[#f59e0b]"
                            >
                                Agendar Turno Online
                            </a>
                            <a
                                href="#taller"
                                onClick={() => setMobileMenuOpen(false)}
                                className="py-2 text-[#d1d5db] hover:text-[#f59e0b]"
                            >
                                Horarios &amp; Ubicación
                            </a>

                            <div className="mt-3 flex flex-col gap-2 border-t border-[#2a2f3b] pt-4">
                                {auth?.user ? (
                                    <Link
                                        href={dashboard()}
                                        className="w-full rounded-xs border border-[#f59e0b] bg-[#f59e0b] py-2.5 text-center font-bold uppercase tracking-wider text-[#0e1013]"
                                    >
                                        Ir al Panel de Control
                                    </Link>
                                ) : (
                                    <>
                                        <Link
                                            href={login()}
                                            className="w-full rounded-xs border border-[#323846] bg-[#1c212b] py-2.5 text-center font-bold uppercase text-[#e2e4e9]"
                                        >
                                            Iniciar Sesión
                                        </Link>
                                        <Link
                                            href={register()}
                                            className="w-full rounded-xs border border-[#d97706] bg-[#d97706] py-2.5 text-center font-bold uppercase text-[#0e1013]"
                                        >
                                            Crear Cuenta de Cliente
                                        </Link>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </header>

            {/* HERO SECTION */}
            <section id="inicio" className="border-b border-[#242831] bg-[#0f1116] py-20 sm:py-28">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="max-w-3xl">
                        <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold uppercase tracking-tight leading-[1.08] text-[#f9fafb] text-balance">
                            Cortes de precisión y afeitado tradicional a navaja
                        </h1>

                        <p className="mt-6 font-sans text-base sm:text-lg leading-relaxed text-[#9ca3af] text-pretty">
                            Donde el acero templado, el vapor a 65°C y la destreza manual convergen. Forjamos el perfil de cada cliente con navaja libre, tijera japonesa al carbono y tratamientos botánicos diseñados para un estilo duradero.
                        </p>

                        <div className="mt-8 flex flex-wrap items-center gap-4">
                            <a
                                href="#reservar"
                                className="inline-flex items-center gap-2.5 rounded-xs border border-[#f59e0b] bg-[#f59e0b] px-6 py-3.5 font-mono text-xs sm:text-sm font-black uppercase tracking-wider text-[#0e1013] transition-all hover:bg-[#d97706]"
                            >
                                <CalendarCheck className="h-4 w-4" />
                                Agendar Turno Online
                            </a>

                            <a
                                href="#servicios"
                                className="inline-flex items-center gap-2 rounded-xs border border-[#333a48] bg-[#181c25] px-6 py-3.5 font-mono text-xs sm:text-sm font-bold uppercase tracking-wider text-[#e2e4e9] transition-all hover:border-[#4b5568] hover:bg-[#202532] hover:text-white"
                            >
                                Ver Servicios &amp; Tarifas
                                <ArrowRight className="h-4 w-4 text-[#f59e0b]" />
                            </a>
                        </div>

                        {/* Distilled Workshop Credentials Line */}
                        <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[#232731] pt-6 font-mono text-xs text-[#848d9d]">
                            <div className="flex items-center gap-2">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#f59e0b]" />
                                <span>Navaja Libre Tradicional</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#f59e0b]" />
                                <span>Vapor Botánico a 65°C</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#f59e0b]" />
                                <span>Instrumental Calibrado 440C</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#f59e0b]" />
                                <span>Garantía de Ajuste de 4 Días</span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* SERVICES & MANIFEST SECTION */}
            <section id="servicios" className="border-b border-[#242831] bg-[#111319] py-16 sm:py-24">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="max-w-2xl">
                        <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight leading-tight text-[#f9fafb] text-balance">
                            Carta de Servicios &amp; Tarifas
                        </h2>
                        <p className="mt-3 font-sans text-base leading-relaxed text-[#9ba3af] text-pretty">
                            Tarifas honestas con todo incluido: toalla térmica, lavado y peinado. Selecciona un servicio para preparar tu cita.
                        </p>
                    </div>

                    {/* Services Manifest Grid */}
                    <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
                        {SERVICES.map((service) => {
                            const isSelected = activeServiceId === service.id;
                            return (
                                <div
                                    key={service.id}
                                    onClick={() => setActiveServiceId(service.id)}
                                    className={`cursor-pointer rounded-xs border p-6 transition-all duration-200 ${
                                        isSelected
                                            ? 'border-[#f59e0b] bg-[#181c25]'
                                            : 'border-[#262b37] bg-[#14171f] hover:border-[#384052] hover:bg-[#161a23]'
                                    }`}
                                >
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <div className="flex items-center gap-3">
                                                <h3 className="font-display text-lg font-bold uppercase tracking-tight text-[#f3f4f6] text-balance">
                                                    {service.name}
                                                </h3>
                                                {isSelected && (
                                                    <span className="rounded-xs bg-[#f59e0b] px-1.5 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-[#0e1013]">
                                                        Seleccionado
                                                    </span>
                                                )}
                                            </div>
                                            <div className="mt-1.5 flex items-center gap-2 font-mono text-xs font-medium tabular-nums text-[#848ea0]">
                                                <Clock className="h-3.5 w-3.5 text-[#f59e0b]" />
                                                <span>{service.duration}</span>
                                                <span className="text-[#4b5563]">•</span>
                                                <span>{service.spec}</span>
                                            </div>
                                        </div>

                                        <div className="text-right">
                                            <span className="font-mono text-2xl sm:text-3xl font-black tabular-nums text-[#f59e0b]">
                                                €{service.price}
                                            </span>
                                            <span className="block font-mono text-[10px] uppercase tracking-wider text-[#717b8f]">
                                                IVA incluido
                                            </span>
                                        </div>
                                    </div>

                                    <p className="mt-4 font-sans text-sm leading-relaxed text-[#9ca3af] text-pretty">
                                        {service.description}
                                    </p>

                                    {/* Protocol items */}
                                    <div className="mt-5 space-y-2 border-t border-[#252a36] pt-4">
                                        {service.includes.map((item, idx) => (
                                            <div key={idx} className="flex items-start gap-2.5 font-sans text-xs sm:text-[13px] leading-relaxed text-[#cbd5e1] text-pretty">
                                                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#f59e0b]" />
                                                <span>{item}</span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Direct action */}
                                    <div className="mt-6 flex items-center justify-between border-t border-[#232733] pt-4">
                                        <a
                                            href="#reservar"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setActiveServiceId(service.id);
                                            }}
                                            className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#f59e0b] transition-colors hover:text-[#d97706]"
                                        >
                                            Configurar en Turno
                                            <ChevronRight className="h-3.5 w-3.5" />
                                        </a>
                                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#616a7c]">
                                            Sillón individual
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* THE RITUAL SECTION */}
            <section id="ritual" className="border-b border-[#242831] bg-[#0d0f14] py-16 sm:py-24">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="max-w-2xl">
                        <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight leading-tight text-[#f9fafb] text-balance">
                            El Ritual de Navaja Libre
                        </h2>
                        <p className="mt-3 font-sans text-base leading-relaxed text-[#9ba3af] text-pretty">
                            Cuatro etapas metódicas que preparan la piel, suavizan el folículo y garantizan un rasurado al ras sin irritación.
                        </p>
                    </div>

                    {/* Sequential Process Steps */}
                    <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                        {[
                            {
                                step: 'ETAPA I',
                                title: 'Preparación Térmica',
                                spec: 'Toalla a 65°C',
                                desc: 'Toalla caliente con aceites esenciales de eucalipto para abrir los poros y relajar la musculatura facial.',
                            },
                            {
                                step: 'ETAPA II',
                                title: 'Emulsión al Tejo',
                                spec: 'Espuma Caliente',
                                desc: 'Espuma densa batida a mano con jabón vegetal saponificado y brocha de pelo natural de tejón.',
                            },
                            {
                                step: 'ETAPA III',
                                title: 'Pase de Acero',
                                spec: 'Ángulo a 30°',
                                desc: 'Doble pasada con navaja desinfectada en autoclave: primero a favor del pelo, luego a contrapelo con tensión manual.',
                            },
                            {
                                step: 'ETAPA IV',
                                title: 'Cierre Mineral',
                                spec: 'Toalla Fría',
                                desc: 'Compresa fría para sellar poros, bloque de alumbre hemostático y tónico sin alcohol para reparar la barrera cutánea.',
                            },
                        ].map((item, idx) => (
                            <div
                                key={idx}
                                className="rounded-xs border border-[#262c37] bg-[#13161d] p-6"
                            >
                                <div className="flex items-center justify-between font-mono text-xs">
                                    <span className="font-bold uppercase tracking-wider text-[#f59e0b]">{item.step}</span>
                                    <span className="rounded-xs bg-[#1f242e] px-2 py-0.5 text-xs font-medium tabular-nums text-[#8b95a7]">
                                        {item.spec}
                                    </span>
                                </div>
                                <h3 className="mt-4 font-display text-base font-bold uppercase tracking-tight text-[#f3f4f6] text-balance">
                                    {item.title}
                                </h3>
                                <p className="mt-2 font-sans text-xs sm:text-sm leading-relaxed text-[#9aa3b2] text-pretty">
                                    {item.desc}
                                </p>
                            </div>
                        ))}
                    </div>

                    {/* Technical Standards Bar */}
                    <div className="mt-12 rounded-xs border border-[#262b36] bg-[#12151c] p-6 sm:p-8">
                        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3 font-mono text-xs text-[#cbd5e1]">
                            <div className="border-l border-[#f59e0b] pl-4">
                                <span className="block text-[11px] uppercase tracking-wider text-[#848ea1]">Dureza del Acero</span>
                                <span className="mt-1 block font-bold text-base text-white">Rockwell HRC 61-63</span>
                                <span className="mt-0.5 block font-sans text-xs text-[#9aa3b3]">Afilado en piedra al agua grano 8000</span>
                            </div>
                            <div className="border-l border-[#f59e0b] pl-4">
                                <span className="block text-[11px] uppercase tracking-wider text-[#848ea1]">Esterilización</span>
                                <span className="mt-1 block font-bold text-base text-white">Autoclave Clase B (134°C)</span>
                                <span className="mt-0.5 block font-sans text-xs text-[#9aa3b3]">Desinfección de grado quirúrgico</span>
                            </div>
                            <div className="border-l border-[#f59e0b] pl-4">
                                <span className="block text-[11px] uppercase tracking-wider text-[#848ea1]">Atención</span>
                                <span className="mt-1 block font-bold text-base text-white">Sillón Exclusivo</span>
                                <span className="mt-0.5 block font-sans text-xs text-[#9aa3b3]">Sin doblar turnos ni esperas</span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* MASTER BARBERS ROSTER */}
            <section id="maestros" className="border-b border-[#242831] bg-[#101217] py-16 sm:py-24">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="max-w-2xl">
                        <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight leading-tight text-[#f9fafb] text-balance">
                            Los Maestros del Taller
                        </h2>
                        <p className="mt-3 font-sans text-base leading-relaxed text-[#9ba3af] text-pretty">
                            Profesionales formados en técnicas tradicionales de corte y afeitado. Haz clic en un maestro para asignarlo a tu cita.
                        </p>
                    </div>

                    <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
                        {BARBERS.map((barber) => {
                            const isSelected = selectedBarberId === barber.id;
                            return (
                                <div
                                    key={barber.id}
                                    onClick={() => setSelectedBarberId(barber.id)}
                                    className={`cursor-pointer rounded-xs border p-6 transition-all duration-200 ${
                                        isSelected
                                            ? 'border-[#f59e0b] bg-[#161a23]'
                                            : 'border-[#262c37] bg-[#13151c] hover:border-[#384052] hover:bg-[#151821]'
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-mono text-xs font-bold uppercase tracking-wider tabular-nums text-[#f59e0b]">
                                            {barber.experience}
                                        </span>
                                        <span
                                            className={`rounded-xs px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                                                barber.status === 'disponible'
                                                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                                    : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                            }`}
                                        >
                                            {barber.status === 'disponible' ? 'Sillón Libre' : 'En Servicio'}
                                        </span>
                                    </div>

                                    <div className="mt-5 flex items-center gap-4">
                                        <div className="flex h-12 w-12 items-center justify-center rounded-xs border border-[#3b4353] bg-[#1f2430] font-mono text-base font-black text-[#f59e0b]">
                                            {barber.name.split(' ').map((n) => n[0]).join('')}
                                        </div>
                                        <div>
                                            <h3 className="font-display text-base font-bold uppercase tracking-tight text-white">
                                                {barber.name}
                                            </h3>
                                            <div className="font-mono text-xs text-[#828c9e]">{barber.role}</div>
                                        </div>
                                    </div>

                                    <div className="mt-5 border-t border-[#232834] pt-4">
                                        <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#7d8799]">
                                            Especialidad:
                                        </div>
                                        <p className="mt-1 font-sans text-xs leading-relaxed text-[#cbd5e1] text-pretty">
                                            {barber.specialty}
                                        </p>
                                    </div>

                                    <blockquote className="mt-4 border-l border-[#f59e0b] pl-3.5 font-sans text-xs italic leading-relaxed text-[#cbd5e1] text-pretty">
                                        "{barber.quote}"
                                    </blockquote>

                                    <div className="mt-6">
                                        <div className="flex items-center justify-between border-t border-[#232834] pt-4">
                                            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#f59e0b]">
                                                {isSelected ? '✓ Maestro Asignado' : 'Asignar a Cita'}
                                            </span>
                                            <ChevronRight className="h-4 w-4 text-[#f59e0b]" />
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* INTERACTIVE APPOINTMENT SCHEDULER WIDGET */}
            <section id="reservar" className="border-b border-[#242831] bg-[#0c0e12] py-16 sm:py-24">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="rounded-xs border border-[#2c3240] bg-[#141720] p-6 sm:p-10">
                        <div className="max-w-2xl">
                            <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight leading-tight text-white text-balance">
                                Agenda tu Turno en el Taller
                            </h2>
                            <p className="mt-2 font-sans text-sm sm:text-base leading-relaxed text-[#9ba3af] text-pretty">
                                Configuración directa: servicio, maestro y fecha. Sin costes ocultos.
                            </p>
                        </div>

                        {/* Interactive Configurator */}
                        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
                            {/* Inputs column (7 cols) */}
                            <div className="space-y-6 lg:col-span-7">
                                {/* Step 1: Service */}
                                <div>
                                    <label htmlFor={`${bookingInputId}-service`} className="block font-mono text-xs font-bold uppercase tracking-wider text-[#d1d5db]">
                                        1. Servicio Requerido
                                    </label>
                                    <select
                                        id={`${bookingInputId}-service`}
                                        value={activeServiceId}
                                        onChange={(e) => setActiveServiceId(e.target.value)}
                                        className="mt-2 w-full rounded-xs border border-[#2f3544] bg-[#191d27] px-4 py-3 font-mono text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                                    >
                                        {SERVICES.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.name} — €{s.price} ({s.duration})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Step 2: Barber */}
                                <div>
                                    <label htmlFor={`${bookingInputId}-barber`} className="block font-mono text-xs font-bold uppercase tracking-wider text-[#d1d5db]">
                                        2. Maestro Barbero
                                    </label>
                                    <select
                                        id={`${bookingInputId}-barber`}
                                        value={selectedBarberId}
                                        onChange={(e) => setSelectedBarberId(e.target.value)}
                                        className="mt-2 w-full rounded-xs border border-[#2f3544] bg-[#191d27] px-4 py-3 font-mono text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                                    >
                                        {BARBERS.map((b) => (
                                            <option key={b.id} value={b.id}>
                                                {b.name} ({b.role})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Step 3: Date and Time */}
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label htmlFor={`${bookingInputId}-date`} className="block font-mono text-xs font-bold uppercase tracking-wider text-[#d1d5db]">
                                            3. Fecha
                                        </label>
                                        <input
                                            id={`${bookingInputId}-date`}
                                            type="date"
                                            value={bookingDate}
                                            onChange={(e) => setBookingDate(e.target.value)}
                                            min="2026-11-06"
                                            max="2026-11-30"
                                            className="mt-2 w-full rounded-xs border border-[#2f3544] bg-[#191d27] px-4 py-3 font-mono text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                                        />
                                    </div>

                                    <div>
                                        <label htmlFor={`${bookingInputId}-time`} className="block font-mono text-xs font-bold uppercase tracking-wider text-[#d1d5db]">
                                            4. Hora Sugerida
                                        </label>
                                        <select
                                            id={`${bookingInputId}-time`}
                                            value={bookingTime}
                                            onChange={(e) => setBookingTime(e.target.value)}
                                            className="mt-2 w-full rounded-xs border border-[#2f3544] bg-[#191d27] px-4 py-3 font-mono text-sm text-white focus:border-[#f59e0b] focus:outline-none"
                                        >
                                            <option value="09:30">09:30 AM</option>
                                            <option value="11:00">11:00 AM</option>
                                            <option value="12:30">12:30 PM</option>
                                            <option value="14:00">14:00 PM</option>
                                            <option value="15:30">15:30 PM</option>
                                            <option value="17:00">17:00 PM</option>
                                            <option value="18:30">18:30 PM</option>
                                            <option value="19:45">19:45 PM</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Summary & Confirmation Plate (5 cols) */}
                            <div className="lg:col-span-5">
                                <div className="rounded-xs border border-[#2a303e] bg-[#181c26] p-6 text-sm">
                                    <div className="flex items-center justify-between border-b border-[#252a36] pb-3 font-mono text-xs font-bold uppercase tracking-wider text-[#f59e0b]">
                                        <span>Resumen del Turno</span>
                                        <span>Confirmación Inmediata</span>
                                    </div>

                                    <div className="mt-4 space-y-3 font-mono text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-[#848ea1]">Servicio:</span>
                                            <span className="font-bold text-white text-right">{activeService.name}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#848ea1]">Maestro:</span>
                                            <span className="font-bold text-white">{activeBarber.name}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#848ea1]">Fecha:</span>
                                            <span className="font-bold tabular-nums text-white">{bookingDate}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-[#848ea1]">Horario:</span>
                                            <span className="font-bold tabular-nums text-white">{bookingTime} ({activeService.duration})</span>
                                        </div>
                                        <div className="flex justify-between border-t border-[#252a36] pt-3 text-sm">
                                            <span className="font-sans font-semibold text-[#d1d5db]">Total a pagar en taller:</span>
                                            <span className="font-mono text-xl sm:text-2xl font-black tabular-nums text-[#f59e0b]">€{activeService.price}</span>
                                        </div>
                                    </div>

                                    <div className="mt-6 border-t border-[#252a36] pt-4">
                                        {auth?.user ? (
                                            <Link
                                                href={dashboard()}
                                                className="block w-full rounded-xs border border-[#f59e0b] bg-[#f59e0b] py-3.5 text-center font-mono text-xs sm:text-sm font-black uppercase tracking-wider text-[#0e1013] transition-all hover:bg-[#d97706]"
                                            >
                                                Confirmar Reserva en mi Panel
                                            </Link>
                                        ) : (
                                            <div className="space-y-3">
                                                <Link
                                                    href={register()}
                                                    className="block w-full rounded-xs border border-[#f59e0b] bg-[#f59e0b] py-3.5 text-center font-mono text-xs sm:text-sm font-black uppercase tracking-wider text-[#0e1013] transition-all hover:bg-[#d97706]"
                                                >
                                                    Registrarse &amp; Confirmar Turno
                                                </Link>
                                                <div className="text-center font-sans text-xs text-[#848ea1] text-pretty">
                                                    ¿Ya eres cliente del taller?{' '}
                                                    <Link href={login()} className="font-mono font-bold uppercase tracking-wider text-[#f59e0b] underline hover:text-white">
                                                        Inicia sesión aquí
                                                    </Link>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="mt-4 flex items-center justify-center gap-2 font-mono text-[11px] text-[#848ea1]">
                                        <ShieldCheck className="h-3.5 w-3.5 text-[#f59e0b]" />
                                        <span>Garantía de ajuste sin costo durante 4 días</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* WORKSHOP DETAILS & LOCATION */}
            <section id="taller" className="border-b border-[#242831] bg-[#101217] py-16 sm:py-24">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
                        {/* Hours & Address (7 cols) */}
                        <div className="lg:col-span-7">
                            <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight leading-tight text-white text-balance">
                                Horarios &amp; Ubicación del Taller
                            </h2>
                            <p className="mt-3 font-sans text-sm sm:text-base leading-relaxed text-[#9ba3af] text-pretty">
                                Ubicados en la nave industrial histórica rehabilitada. Estacionamiento privado disponible para clientes del taller.
                            </p>

                            <div className="mt-8 space-y-4">
                                {HOURS.map((h, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center justify-between rounded-xs border border-[#252b37] bg-[#14171f] p-4 font-mono text-xs"
                                    >
                                        <div>
                                            <div className="font-bold text-white">{h.days}</div>
                                            <div className="mt-0.5 font-sans text-[11px] leading-relaxed text-[#737d8f]">{h.note}</div>
                                        </div>
                                        <div className="font-bold tabular-nums text-[#f59e0b]">{h.hours}</div>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-8 flex flex-col gap-3 font-mono text-xs sm:flex-row sm:items-center sm:gap-6 text-[#cbd5e1]">
                                <div className="flex items-center gap-2">
                                    <MapPin className="h-4 w-4 text-[#f59e0b]" />
                                    <span>Calle del Hierro 42, Nave 3, Barcelona</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Phone className="h-4 w-4 text-[#f59e0b]" />
                                    <span className="tabular-nums">+34 932 884 102</span>
                                </div>
                            </div>
                        </div>

                        {/* Workshop Standards (5 cols) */}
                        <div className="lg:col-span-5">
                            <div className="rounded-xs border border-[#282e3c] bg-[#141720] p-6 sm:p-8">
                                <h3 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-tight text-white text-balance">
                                    Compromiso del Taller
                                </h3>

                                <div className="mt-6 space-y-4 font-sans text-xs sm:text-sm text-[#9aa3b3]">
                                    <div className="border-l border-[#f59e0b] pl-3.5">
                                        <strong className="block font-mono text-xs font-bold uppercase tracking-wider text-white">
                                            Tiempo sin prisas
                                        </strong>
                                        <span className="mt-1 block leading-relaxed text-pretty">
                                            No doblamos turnos. Tu cita te otorga el sillón y la atención absoluta del maestro barbero durante todo el bloque reservado.
                                        </span>
                                    </div>

                                    <div className="border-l border-[#3b4353] pl-3.5">
                                        <strong className="block font-mono text-xs font-bold uppercase tracking-wider text-white">
                                            Esterilización en autoclave
                                        </strong>
                                        <span className="mt-1 block leading-relaxed text-pretty">
                                            Cada navaja, peine y tijera pasa por desinfección química y esterilización por calor a 134°C antes de tocar a un nuevo cliente.
                                        </span>
                                    </div>

                                    <div className="border-l border-[#3b4353] pl-3.5">
                                        <strong className="block font-mono text-xs font-bold uppercase tracking-wider text-white">
                                            Fidelidad de corte
                                        </strong>
                                        <span className="mt-1 block leading-relaxed text-pretty">
                                            Diseñamos cortes estructurados que tú mismo puedas peinar con facilidad en tu día a día.
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* INDUSTRIAL FOOTER */}
            <footer className="border-t border-[#262a34] bg-[#0c0d11] py-12 text-[#8b94a3]">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-col items-center justify-between gap-6 border-b border-[#1d212a] pb-8 md:flex-row">
                        <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xs border border-[#373e4d] bg-[#161a22] text-[#f59e0b]">
                                <Scissors className="h-4 w-4" />
                            </div>
                            <span className="font-display text-sm font-bold tracking-wider text-[#f3f4f6]">
                                HIERRO &amp; NAVAJA • ATELIER
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-6 font-mono text-xs font-bold uppercase tracking-wider">
                            <a href="#servicios" className="hover:text-[#f59e0b] transition-colors">Servicios</a>
                            <a href="#ritual" className="hover:text-[#f59e0b] transition-colors">Ritual</a>
                            <a href="#maestros" className="hover:text-[#f59e0b] transition-colors">Maestros</a>
                            <a href="#reservar" className="hover:text-[#f59e0b] transition-colors">Reservar</a>
                            <a href="#taller" className="hover:text-[#f59e0b] transition-colors">Ubicación</a>
                        </div>

                        <div className="flex items-center gap-3">
                            {auth?.user ? (
                                <Link
                                    href={dashboard()}
                                    className="rounded-xs border border-[#3b4352] bg-[#161a22] px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#f59e0b] hover:border-[#f59e0b]"
                                >
                                    Mi Cuenta
                                </Link>
                            ) : (
                                <>
                                    <Link
                                        href={login()}
                                        className="rounded-xs border border-[#333a49] bg-[#151922] px-3.5 py-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#d1d5db] hover:border-[#4b5568]"
                                    >
                                        Acceso Clientes
                                    </Link>
                                    <Link
                                        href={register()}
                                        className="rounded-xs border border-[#d97706] bg-[#d97706] px-3.5 py-1.5 font-mono text-xs font-black uppercase tracking-wider text-[#0e1013] hover:bg-[#f59e0b]"
                                    >
                                        Registrarse
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="mt-8 flex flex-col items-center justify-between gap-4 font-mono text-xs sm:flex-row">
                        <div className="tabular-nums">
                            &copy; {new Date().getFullYear()} HIERRO &amp; NAVAJA BARBERSHOP. Todos los derechos reservados.
                        </div>
                        <div className="text-[11px] uppercase tracking-wider text-[#636c7c]">
                            FORJADO EN ACERO • ARTESANÍA Y PRECISIÓN
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
}
