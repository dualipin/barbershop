import { Head, Link, usePage } from '@inertiajs/react';
import { Menu, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { dashboard, login, register } from '@/routes';

interface NavLinkItem {
    label: string;
    href: string;
}

interface ServiceItem {
    id: string;
    name: string;
    price: string;
}

interface BarberItem {
    id: string;
    name: string;
    specialty: string;
    description: string;
    image: string;
    alt: string;
}

interface ContactInfoItem {
    label: string;
    value: string;
}

interface BookingFormState {
    nom: string;
    ap: string;
    am: string;
    fn: string;
    tel: string;
    email: string;
    dir: string;
    corte: string;
    bar: string;
    fecha: string;
    hr: string;
}

const NAV_LINKS: NavLinkItem[] = [
    { label: 'Inicio', href: '#welcome' },
    { label: 'Servicio', href: '#servicios' },
    { label: 'Precios', href: '#precios' },
    { label: 'Agendar Cita', href: '#cita' },
];

const SERVICES: ServiceItem[] = [
    { id: 'corte', name: 'Corte', price: '$120' },
    { id: 'tinder', name: 'Tinder', price: '$550' },
    { id: 'domicilio', name: 'A domicilio', price: '$1200' },
];

const BARBERS: BarberItem[] = [
    {
        id: 'barbero1',
        name: 'Barbero 1',
        specialty: 'Especialidad',
        description: '"Descripción del barbero."',
        image: '/images/jadhi/b1.jpg',
        alt: 'Imagen del barbero 1',
    },
    {
        id: 'barbero2',
        name: 'Barbero 2',
        specialty: 'Especialidad',
        description: '"Descripción del barbero."',
        image: '/images/jadhi/b2.jpg',
        alt: 'Imagen del barbero 2',
    },
    {
        id: 'barbero3',
        name: 'Barbero 3',
        specialty: 'Especialidad',
        description: '"Descripción del barbero."',
        image: '/images/jadhi/b3.jpg',
        alt: 'Imagen del barbero 3',
    },
];

const CONTACT_INFO: ContactInfoItem[] = [
    { label: 'Direccion', value: 'CD.PEMEX, CALLE DEL CENDI' },
    { label: 'Telefono', value: '9361033091' },
    { label: 'Horario', value: '9 a.m. A 6 p.m.' },
];

const INITIAL_FORM_STATE: BookingFormState = {
    nom: '',
    ap: '',
    am: '',
    fn: '',
    tel: '',
    email: '',
    dir: '',
    corte: '',
    bar: '',
    fecha: '',
    hr: '',
};

const INPUT_CLASS =
    'w-full border border-[#cf2d3a] bg-[#0e0e0e] px-4 py-3.5 text-sm text-white placeholder:text-[#8c8c8c] focus:ring-2 focus:ring-[#cf2d3a] focus:outline-none';

export default function Welcome() {
    const { auth } = usePage().props;
    const isAuthenticated = Boolean(auth?.user);

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [formData, setFormData] =
        useState<BookingFormState>(INITIAL_FORM_STATE);

    const handleFieldChange = (
        field: keyof BookingFormState,
        value: string,
    ) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!formData.corte) {
            toast.error('Por favor seleccione un servicio.');
            return;
        }

        if (!formData.bar) {
            toast.error('Por favor seleccione un barbero.');
            return;
        }

        const selectedService = SERVICES.find(
            (service) => service.id === formData.corte,
        );
        const selectedBarber = BARBERS.find(
            (barber) => barber.id === formData.bar,
        );

        toast.success(
            `Cita agendada para ${formData.nom} ${formData.ap} (${selectedService?.name ?? formData.corte} con ${selectedBarber?.name ?? formData.bar}) el ${formData.fecha} a las ${formData.hr}.`,
        );

        setFormData(INITIAL_FORM_STATE);
    };

    return (
        <div className="min-h-screen scroll-smooth bg-[#1f1f1f] font-poppins text-[#afafaf] antialiased">
            <Head title="Barberia Jadhi" />

            {/* Header & Hero */}
            <header className="relative flex min-h-screen flex-col justify-between overflow-hidden">
                <img
                    src="/images/jadhi/bg.jpg"
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top"
                />
                <div className="pointer-events-none absolute inset-0 bg-black/45" />

                {/* Top Navigation */}
                <div className="relative z-20 mx-auto w-full max-w-[1200px] px-6 py-4">
                    <div className="flex items-center justify-between">
                        <a
                            href="#"
                            className="text-2xl font-extrabold text-[#cf2d3a] uppercase"
                        >
                            Jadhi
                        </a>

                        {/* Desktop Nav */}
                        <nav className="hidden items-center gap-6 md:flex">
                            <ul className="flex items-center gap-2">
                                {NAV_LINKS.map((item) => (
                                    <li key={item.href}>
                                        <a
                                            href={item.href}
                                            className="block px-4 py-3 text-lg text-white transition-colors hover:text-[#cf2d3a]"
                                        >
                                            {item.label}
                                        </a>
                                    </li>
                                ))}
                            </ul>

                            <div className="flex items-center gap-3">
                                {isAuthenticated ? (
                                    <Link
                                        href={dashboard()}
                                        className="bg-[#D82E37] px-5 py-2.5 font-bebas text-lg tracking-widest text-white uppercase transition-colors hover:bg-[#b4272e]"
                                    >
                                        Panel
                                    </Link>
                                ) : (
                                    <>
                                        <Link
                                            href={login()}
                                            className="px-4 py-2 text-base text-white transition-colors hover:text-[#cf2d3a]"
                                        >
                                            Acceder
                                        </Link>
                                        <Link
                                            href={register()}
                                            className="bg-[#D82E37] px-5 py-2.5 font-bebas text-lg tracking-widest text-white uppercase transition-colors hover:bg-[#b4272e]"
                                        >
                                            Registrarse
                                        </Link>
                                    </>
                                )}
                            </div>
                        </nav>

                        {/* Mobile Menu Button */}
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen((prev) => !prev)}
                            className="flex h-10 w-10 items-center justify-center rounded border border-white/20 bg-black/50 text-white transition-colors hover:border-[#cf2d3a] hover:text-[#cf2d3a] md:hidden"
                            aria-label={
                                mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'
                            }
                        >
                            {mobileMenuOpen ? (
                                <X className="h-5 w-5" />
                            ) : (
                                <Menu className="h-5 w-5" />
                            )}
                        </button>
                    </div>

                    {/* Mobile Dropdown Menu */}
                    {mobileMenuOpen && (
                        <div className="mt-3 rounded border border-white/10 bg-[#141414]/95 p-5 backdrop-blur-sm md:hidden">
                            <ul className="flex flex-col gap-2">
                                {NAV_LINKS.map((item) => (
                                    <li key={item.href}>
                                        <a
                                            href={item.href}
                                            onClick={() =>
                                                setMobileMenuOpen(false)
                                            }
                                            className="block py-2 text-base text-white transition-colors hover:text-[#cf2d3a]"
                                        >
                                            {item.label}
                                        </a>
                                    </li>
                                ))}
                            </ul>

                            <div className="mt-4 flex flex-col gap-2 border-t border-white/10 pt-4">
                                {isAuthenticated ? (
                                    <Link
                                        href={dashboard()}
                                        className="block bg-[#D82E37] py-2.5 text-center font-bebas text-lg tracking-widest text-white uppercase transition-colors hover:bg-[#b4272e]"
                                    >
                                        Panel
                                    </Link>
                                ) : (
                                    <>
                                        <Link
                                            href={login()}
                                            className="block border border-white/20 py-2.5 text-center text-sm font-medium text-white transition-colors hover:border-[#cf2d3a] hover:text-[#cf2d3a]"
                                        >
                                            Acceder
                                        </Link>
                                        <Link
                                            href={register()}
                                            className="block bg-[#D82E37] py-2.5 text-center font-bebas text-lg tracking-widest text-white uppercase transition-colors hover:bg-[#b4272e]"
                                        >
                                            Registrarse
                                        </Link>
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Hero Center Content */}
                <div className="relative z-10 mx-auto w-full max-w-[1200px] px-6 py-12 text-center">
                    <h1 className="pt-5 font-bebas text-7xl leading-none tracking-[5px] text-[#cf2d3a] uppercase sm:text-8xl lg:text-[110px]">
                        Barberia
                    </h1>
                    <span className="mt-2 block font-bebas text-4xl tracking-[5px] text-[#cf2d3a] uppercase sm:text-[50px]">
                        JADHI
                    </span>
                    <p className="mx-auto my-6 max-w-2xl text-base text-[#afafaf] sm:text-lg">
                        Descubre tu Estilo en Barbería Jadhi: Donde la Tradición
                        se Encuentra con la Modernidad
                    </p>
                    <a
                        href="#welcome"
                        className="mt-2 inline-block bg-[#D82E37] px-7 py-3 font-bebas text-xl tracking-[2px] text-white uppercase transition-colors hover:bg-[#b4272e]"
                    >
                        Informacion
                    </a>
                </div>

                {/* Bottom Contact Info Bar */}
                <div className="relative z-10 mx-auto w-full max-w-[1200px] px-6 pb-10">
                    <div className="grid grid-cols-1 gap-6 text-center md:grid-cols-3">
                        {CONTACT_INFO.map((info) => (
                            <div key={info.label}>
                                <h3 className="font-bebas text-xl tracking-[3px] text-[#cf2d3a] uppercase">
                                    {info.label}
                                </h3>
                                <p className="mt-1 text-lg text-white uppercase sm:text-xl">
                                    {info.value}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </header>

            {/* Welcome Section */}
            <section
                id="welcome"
                className="flex flex-col lg:min-h-screen lg:flex-row"
            >
                <div className="relative min-h-[340px] overflow-hidden lg:w-1/2">
                    <img
                        src="/images/jadhi/a1.jpg"
                        alt="Barbería Jadhi"
                        className="absolute inset-0 h-full w-full object-cover object-center"
                    />
                </div>
                <div className="flex flex-col justify-center bg-[#191919] px-8 py-16 sm:px-16 lg:w-1/2 lg:px-20 xl:px-28">
                    <h2 className="font-bebas text-5xl leading-[1.05] text-white uppercase sm:text-7xl lg:text-[84px]">
                        Bienvenidos a la Barberia
                    </h2>
                    <p className="mt-6 text-base font-medium text-[#cf2d3a]">
                        &ldquo;Estilo que habla por sí mismo, solo en nuestra
                        barbería.&rdquo;
                    </p>
                    <p className="mt-4 text-base leading-relaxed text-[#afafaf]">
                        ¡Bienvenido a nuestro oasis de estilo! Donde cada corte
                        cuenta una historia. Estilo que habla por sí mismo, solo
                        en nuestra JADHI.
                    </p>
                </div>
            </section>

            {/* Services Section */}
            <main
                id="servicios"
                className="mx-auto max-w-[1200px] px-6 py-24 text-center"
            >
                <div className="flex flex-col items-center">
                    <h2 className="font-bebas text-5xl leading-none text-white uppercase sm:text-7xl lg:text-[84px]">
                        Nuestros productos y servicios
                    </h2>
                    <hr className="mx-auto my-5 w-20 border-t-2 border-[#cf2d3a]" />
                    <p className="max-w-2xl text-base leading-relaxed text-[#afafaf]">
                        Descubre la esencia de un estilo auténtico en JADHI. Más
                        que cortes de cabello, ofrecemos una experiencia única,
                        donde cada detalle cuenta.
                    </p>
                </div>

                <div className="my-12 grid grid-cols-1 gap-5 md:grid-cols-3">
                    {SERVICES.map((service) => (
                        <div
                            key={service.id}
                            className="flex items-center justify-center rounded-[15px] border border-transparent bg-[#070707] p-12 transition-colors hover:border-[#cf2d3a]/60"
                        >
                            <h3 className="font-bebas text-3xl tracking-[3px] text-white uppercase">
                                {service.name}
                            </h3>
                        </div>
                    ))}
                </div>

                <a
                    href="#cita"
                    className="inline-block bg-[#D82E37] px-7 py-3 font-bebas text-xl tracking-[2px] text-white uppercase transition-colors hover:bg-[#b4272e]"
                >
                    Informacion
                </a>
            </main>

            {/* Price List Section */}
            <section id="precios" className="flex flex-col lg:flex-row">
                <div className="flex flex-col justify-center bg-[#191919] px-8 py-16 sm:px-16 lg:w-1/2 lg:px-20 xl:px-28">
                    <h2 className="font-bebas text-5xl leading-[1.05] text-white uppercase sm:text-7xl lg:text-[84px]">
                        Lista de precios
                    </h2>
                    <p className="mt-5 text-base leading-relaxed text-[#afafaf]">
                        Descubre la calidad y la atención experta que define a
                        nuestra barbería. Precios que reflejan la excelencia,
                        porque tu imagen merece lo mejor.
                    </p>

                    <table className="my-10 w-full max-w-md border-collapse text-left">
                        <tbody>
                            {SERVICES.map((service) => (
                                <tr
                                    key={service.id}
                                    className="border-b border-[#afafaf]/60"
                                >
                                    <th className="py-4 font-semibold text-white">
                                        {service.name}
                                    </th>
                                    <td className="py-4 text-right font-semibold text-[#cf2d3a]">
                                        {service.price}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    <div>
                        <a
                            href="#cita"
                            className="inline-block bg-[#D82E37] px-7 py-3 font-bebas text-xl tracking-[2px] text-white uppercase transition-colors hover:bg-[#b4272e]"
                        >
                            Informacion
                        </a>
                    </div>
                </div>
                <div className="relative min-h-[340px] overflow-hidden lg:w-1/2">
                    <img
                        src="/images/jadhi/a2.jpg"
                        alt="Lista de precios Barbería Jadhi"
                        className="absolute inset-0 h-full w-full object-cover object-center"
                    />
                </div>
            </section>

            {/* Barbers Section */}
            <section
                id="personal"
                className="mx-auto max-w-[1200px] px-6 py-24 text-center"
            >
                <div className="flex flex-col items-center">
                    <h2 className="font-bebas text-5xl leading-none text-white uppercase sm:text-7xl lg:text-[84px]">
                        Nuestros barberos
                    </h2>
                    <hr className="mx-auto my-5 w-20 border-t-2 border-[#cf2d3a]" />
                    <p className="max-w-3xl text-base leading-relaxed text-[#afafaf]">
                        Confía en manos expertas, confía en nuestros barberos.
                        Donde la destreza se encuentra con la creatividad, cada
                        corte es una obra maestra. Descubre el arte de la
                        barbería con nuestros profesionales apasionados. Estilo,
                        precisión y atención personalizada, porque tu imagen
                        merece lo mejor.
                    </p>
                </div>

                <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
                    {BARBERS.map((barber) => (
                        <div key={barber.id} className="text-center">
                            <img
                                src={barber.image}
                                alt={barber.alt}
                                className="mx-auto mb-6 h-[250px] w-[250px] rounded-[15px] object-cover"
                            />
                            <h3 className="font-bebas text-2xl tracking-[2px] text-[#cf2d3a] uppercase">
                                {barber.name}
                            </h3>
                            <h4 className="mt-1 text-lg text-[#afafaf]">
                                {barber.specialty}
                            </h4>
                            <p className="mt-3 px-4 text-sm text-[#afafaf]">
                                {barber.description}
                            </p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Booking Form Section */}
            <section
                id="cita"
                className="relative overflow-hidden px-6 py-24 text-center"
            >
                <img
                    src="/images/jadhi/bg-2.png"
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
                />
                <div className="pointer-events-none absolute inset-0 bg-black/55" />

                <div className="relative z-10 mx-auto max-w-3xl">
                    <h2 className="font-bebas text-5xl leading-none text-white uppercase sm:text-7xl lg:text-[84px]">
                        Reserva una cita
                    </h2>

                    <form
                        onSubmit={handleSubmit}
                        className="mt-10 flex flex-col gap-4"
                    >
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <input
                                required
                                name="nom"
                                type="text"
                                placeholder="Nombre"
                                value={formData.nom}
                                onChange={(e) =>
                                    handleFieldChange('nom', e.target.value)
                                }
                                className={INPUT_CLASS}
                            />
                            <input
                                required
                                name="ap"
                                type="text"
                                placeholder="Apellido Paterno"
                                value={formData.ap}
                                onChange={(e) =>
                                    handleFieldChange('ap', e.target.value)
                                }
                                className={INPUT_CLASS}
                            />
                            <input
                                required
                                name="am"
                                type="text"
                                placeholder="Apellido Materno"
                                value={formData.am}
                                onChange={(e) =>
                                    handleFieldChange('am', e.target.value)
                                }
                                className={INPUT_CLASS}
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <div className="flex flex-col text-left">
                                <label
                                    htmlFor="fn"
                                    className="mb-1 text-xs font-medium text-[#afafaf]"
                                >
                                    Fecha de nacimiento
                                </label>
                                <input
                                    id="fn"
                                    name="fn"
                                    type="date"
                                    value={formData.fn}
                                    onChange={(e) =>
                                        handleFieldChange('fn', e.target.value)
                                    }
                                    className={INPUT_CLASS}
                                />
                            </div>
                            <div className="flex flex-col justify-end">
                                <input
                                    required
                                    name="tel"
                                    type="tel"
                                    placeholder="Telefono"
                                    value={formData.tel}
                                    onChange={(e) =>
                                        handleFieldChange('tel', e.target.value)
                                    }
                                    className={INPUT_CLASS}
                                />
                            </div>
                            <div className="flex flex-col justify-end">
                                <input
                                    required
                                    name="email"
                                    type="email"
                                    placeholder="Correo"
                                    value={formData.email}
                                    onChange={(e) =>
                                        handleFieldChange(
                                            'email',
                                            e.target.value,
                                        )
                                    }
                                    className={INPUT_CLASS}
                                />
                            </div>
                        </div>

                        <div>
                            <input
                                required
                                name="dir"
                                type="text"
                                placeholder="Dirección"
                                value={formData.dir}
                                onChange={(e) =>
                                    handleFieldChange('dir', e.target.value)
                                }
                                className={INPUT_CLASS}
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <select
                                name="corte"
                                value={formData.corte}
                                onChange={(e) =>
                                    handleFieldChange('corte', e.target.value)
                                }
                                className={INPUT_CLASS}
                            >
                                <option value="" disabled>
                                    Seleccione el servicio
                                </option>
                                {SERVICES.map((service) => (
                                    <option key={service.id} value={service.id}>
                                        {service.name} - {service.price}
                                    </option>
                                ))}
                            </select>

                            <select
                                name="bar"
                                value={formData.bar}
                                onChange={(e) =>
                                    handleFieldChange('bar', e.target.value)
                                }
                                className={INPUT_CLASS}
                            >
                                <option value="" disabled>
                                    Seleccione el barbero
                                </option>
                                {BARBERS.map((barber) => (
                                    <option key={barber.id} value={barber.id}>
                                        {barber.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="mt-4">
                            <h4 className="mb-3 font-bebas text-2xl tracking-[2px] text-white uppercase">
                                Datos de la cita
                            </h4>
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div className="flex flex-col text-left">
                                    <label
                                        htmlFor="fecha"
                                        className="mb-1 text-xs font-medium text-[#afafaf]"
                                    >
                                        Fecha
                                    </label>
                                    <input
                                        required
                                        id="fecha"
                                        name="fecha"
                                        type="date"
                                        value={formData.fecha}
                                        onChange={(e) =>
                                            handleFieldChange(
                                                'fecha',
                                                e.target.value,
                                            )
                                        }
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                <div className="flex flex-col text-left">
                                    <label
                                        htmlFor="hr"
                                        className="mb-1 text-xs font-medium text-[#afafaf]"
                                    >
                                        Hora
                                    </label>
                                    <input
                                        required
                                        id="hr"
                                        name="hr"
                                        type="time"
                                        value={formData.hr}
                                        onChange={(e) =>
                                            handleFieldChange(
                                                'hr',
                                                e.target.value,
                                            )
                                        }
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="mt-4">
                            <button
                                type="submit"
                                className="cursor-pointer bg-[#D82E37] px-8 py-3 font-bebas text-xl tracking-[2px] text-white uppercase transition-colors hover:bg-[#b4272e]"
                            >
                                Agendar Cita
                            </button>
                        </div>
                    </form>
                </div>
            </section>

            {/* Footer */}
            <footer className="bg-[#070707] py-4 text-center text-sm text-[#afafaf]">
                <p>Barberia Jadhi</p>
            </footer>
        </div>
    );
}
