import { Head, Link, usePage } from '@inertiajs/react';
import {
    Calendar,
    Camera,
    Clock,
    MapPin,
    Menu,
    MessageCircle,
    Navigation,
    Package,
    Percent,
    Phone,
    Scissors,
    ShoppingBag,
    Star,
    User,
    X,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import CartDrawer from '@/components/cart-drawer';
import { useCart } from '@/lib/cart';
import { dashboard, login } from '@/routes';
import type { SharedPageProps } from '@/types/auth';

type PublicGalleryItem = {
    id: number;
    photo_path: string;
    title: string;
    barber_id: number;
    barber_name: string;
    service_id: number;
    service_name: string;
    service_description: string | null;
    duration_minutes: number;
    appointment_price: number;
    walk_in_price: number;
    service_barbers: Array<{ id: number; name: string }>;
};

type PublicBarber = {
    id: number;
    name: string;
    avatar_path: string | null;
    specialty: string | null;
    bio: string | null;
    status: string;
    avg_rating: number | null;
    reviews_count: number;
    services: Array<{ id: number; name: string }>;
    absence_info: {
        is_absent: boolean;
        message: string;
        returns_at: string | null;
        suggested_barbers: Array<{ id: number; name: string }>;
    } | null;
};

type PublicProduct = {
    id: number;
    name: string;
    description: string | null;
    photo_path: string | null;
    category: string | null;
    price: number;
    available_stock: number;
    unit: string;
};

type PublicPromotion = {
    id: number;
    name: string;
    description: string | null;
    type: string;
    type_label: string;
    value: number;
    coupon_code: string | null;
    ends_at_label: string;
    image_path: string | null;
};

type Props = {
    business: {
        name: string;
        slogan: string;
        welcome_text: string;
        address: string;
        phone: string;
        hours_summary: string;
        logo_path: string;
        map_lat: string;
        map_lng: string;
        facebook_url?: string;
        instagram_url?: string;
        tiktok_url?: string;
    };
    gallery?: PublicGalleryItem[];
    barbers?: PublicBarber[];
    products?: PublicProduct[];
    promotions?: PublicPromotion[];
};

export default function Welcome({
    business,
    gallery = [],
    barbers = [],
    products = [],
    promotions = [],
}: Props) {
    const { auth } = usePage<SharedPageProps>().props;
    const isAuthenticated = Boolean(auth?.user);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [cartOpen, setCartOpen] = useState(false);
    const [selectedCut, setSelectedCut] = useState<PublicGalleryItem | null>(
        null,
    );

    const {
        items: cartItems,
        totalCount: cartCount,
        subtotal: cartSubtotal,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
    } = useCart();

    const phoneDigits = (business.phone || '9361033091').replace(/\D+/g, '');
    const whatsappUrl = `https://wa.me/52${phoneDigits}`;
    const lat = business.map_lat || '17.8939';
    const lng = business.map_lng || '-92.4678';
    const mapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
    const mapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}&z=15&output=embed`;

    const navLinks = [
        { label: 'Inicio', href: '#inicio' },
        ...(gallery.length > 0 ? [{ label: 'Galería', href: '#galeria' }] : []),
        ...(barbers.length > 0
            ? [{ label: 'Nuestros barberos', href: '#barberos' }]
            : []),
        ...(products.length > 0
            ? [{ label: 'Productos', href: '#productos' }]
            : []),
        ...(promotions.length > 0
            ? [{ label: 'Promociones', href: '#promociones' }]
            : []),
    ];

    const handleAddToCart = (product: PublicProduct) => {
        const existing = cartItems.find((i) => i.product_id === product.id);
        if (existing && existing.quantity >= product.available_stock) {
            toast.error('Alcanzaste el máximo disponible en inventario.');
            return;
        }
        addItem({
            product_id: product.id,
            name: product.name,
            price: product.price,
            photo_path: product.photo_path,
            unit: product.unit,
            available_stock: product.available_stock,
        });
        toast.success(`${product.name} agregado al carrito.`);
    };

    const socialLinks = [
        { label: 'Facebook', url: business.facebook_url },
        { label: 'Instagram', url: business.instagram_url },
        { label: 'TikTok', url: business.tiktok_url },
    ].filter((s) => Boolean(s.url && s.url.trim() !== ''));

    return (
        <div className="min-h-screen bg-[#0e1013] text-[#e2e4e9] antialiased">
            <Head title={business.name || 'Barbería Jadhi'} />

            {/* Header */}
            <header
                id="inicio"
                className="sticky top-0 z-30 border-b border-[#262a34] bg-[#14171d]/95 backdrop-blur"
            >
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                    <Link
                        href="/"
                        className="flex min-w-0 items-center gap-2.5"
                    >
                        {business.logo_path ? (
                            <img
                                src={business.logo_path}
                                alt={business.name}
                                className="h-9 w-9 rounded-[2px] border border-[#3d4452] object-cover"
                            />
                        ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-[#f59e0b] text-[#0e1013]">
                                <Scissors className="h-5 w-5" />
                            </div>
                        )}
                        <span className="truncate font-display text-lg font-bold tracking-tight text-[#f9fafb]">
                            {business.name}
                        </span>
                    </Link>

                    <nav className="hidden items-center gap-5 md:flex">
                        <ul className="flex items-center gap-5 text-sm text-[#9ba3af]">
                            {navLinks.map((item) => (
                                <li key={item.href}>
                                    <a
                                        href={item.href}
                                        className="transition-colors hover:text-[#f9fafb]"
                                    >
                                        {item.label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setCartOpen(true)}
                            aria-label="Abrir carrito"
                            className="relative inline-flex items-center gap-1.5 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-2 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b] hover:text-[#f59e0b]"
                        >
                            <ShoppingBag className="h-4 w-4" />
                            {cartCount > 0 && (
                                <span className="inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#f59e0b] px-1 font-mono text-[10px] font-bold text-[#0e1013]">
                                    {cartCount}
                                </span>
                            )}
                        </button>

                        <Link
                            href="/reservar"
                            className="hidden rounded-[2px] bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#0e1013] transition-colors hover:bg-[#d97706] sm:inline-flex"
                        >
                            Reservar
                        </Link>

                        {isAuthenticated ? (
                            <Link
                                href={dashboard()}
                                className="hidden rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3.5 py-2 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b] sm:inline-flex"
                            >
                                Mi panel
                            </Link>
                        ) : (
                            <Link
                                href={login()}
                                className="hidden rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3.5 py-2 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b] hover:text-[#f59e0b] sm:inline-flex"
                            >
                                Iniciar sesión
                            </Link>
                        )}

                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen((v) => !v)}
                            className="rounded-[2px] border border-[#262a34] p-2 text-[#9ba3af] md:hidden"
                            aria-label="Menú"
                        >
                            {mobileMenuOpen ? (
                                <X className="h-5 w-5" />
                            ) : (
                                <Menu className="h-5 w-5" />
                            )}
                        </button>
                    </div>
                </div>

                {mobileMenuOpen && (
                    <div className="space-y-3 border-t border-[#262a34] bg-[#14171d] px-4 py-4 md:hidden">
                        <div className="flex flex-col gap-2 text-sm">
                            {navLinks.map((item) => (
                                <a
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className="py-1 text-[#9ba3af] hover:text-[#f9fafb]"
                                >
                                    {item.label}
                                </a>
                            ))}
                        </div>
                        <div className="flex gap-2 pt-2">
                            <Link
                                href="/reservar"
                                className="flex-1 rounded-[2px] bg-[#f59e0b] px-4 py-2 text-center text-xs font-bold text-[#0e1013]"
                            >
                                Reservar
                            </Link>
                            <Link
                                href={isAuthenticated ? dashboard() : login()}
                                className="flex-1 rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-4 py-2 text-center text-xs font-semibold text-[#f9fafb]"
                            >
                                {isAuthenticated
                                    ? 'Mi panel'
                                    : 'Iniciar sesión'}
                            </Link>
                        </div>
                    </div>
                )}
            </header>

            {/* Hero / Bienvenida */}
            <section className="relative border-b border-[#262a34] bg-[#0e1013]">
                <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
                    <div className="space-y-5 lg:col-span-7">
                        <span className="inline-flex items-center gap-2 rounded-[2px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-3 py-1 font-mono text-xs font-semibold text-[#f59e0b]">
                            <MapPin className="h-3.5 w-3.5" />
                            {business.address}
                        </span>

                        <h1 className="font-display text-4xl font-bold tracking-tight text-[#f9fafb] sm:text-5xl">
                            {business.slogan}
                        </h1>

                        <p className="max-w-2xl text-base leading-relaxed text-[#9ba3af]">
                            {business.welcome_text}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-2">
                            <Link
                                href="/reservar"
                                className="inline-flex items-center gap-2 rounded-[2px] bg-[#f59e0b] px-6 py-3 text-sm font-bold text-[#0e1013] transition-colors hover:bg-[#d97706]"
                            >
                                <Calendar className="h-4 w-4" />
                                Reservar cita
                            </Link>

                            {products.length > 0 && (
                                <a
                                    href="#productos"
                                    className="inline-flex items-center gap-2 rounded-[2px] border border-[#3d4452] bg-[#14171d] px-5 py-3 text-sm font-semibold text-[#e2e4e9] transition-colors hover:border-[#f59e0b]"
                                >
                                    <ShoppingBag className="h-4 w-4 text-[#f59e0b]" />
                                    Ver productos
                                </a>
                            )}
                        </div>
                    </div>

                    <div className="rounded-[4px] border border-[#262a34] bg-[#14171d] p-6 lg:col-span-5">
                        <p className="font-mono text-xs tracking-widest text-[#f59e0b] uppercase">
                            Información del local
                        </p>
                        <div className="mt-4 space-y-4 text-sm">
                            <div className="flex items-start gap-3">
                                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#f59e0b]" />
                                <div>
                                    <p className="font-semibold text-[#f9fafb]">
                                        Horario base
                                    </p>
                                    <p className="text-[#9ba3af]">
                                        {business.hours_summary}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#f59e0b]" />
                                <div>
                                    <p className="font-semibold text-[#f9fafb]">
                                        Dirección
                                    </p>
                                    <p className="text-[#9ba3af]">
                                        {business.address}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#f59e0b]" />
                                <div>
                                    <p className="font-semibold text-[#f9fafb]">
                                        Teléfono / WhatsApp
                                    </p>
                                    <a
                                        href={whatsappUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="font-mono text-[#f59e0b] hover:underline"
                                    >
                                        {business.phone}
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Galería de cortes (oculta si vacía) */}
            {gallery.length > 0 && (
                <section
                    id="galeria"
                    className="border-b border-[#262a34] bg-[#14171d]/50 py-14"
                >
                    <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
                        <div>
                            <p className="font-mono text-xs tracking-widest text-[#f59e0b] uppercase">
                                Portafolio real
                            </p>
                            <h2 className="mt-1 font-display text-2xl font-bold text-[#f9fafb]">
                                Galería de cortes
                            </h2>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {gallery.map((item) => (
                                <div
                                    key={item.id}
                                    className="group overflow-hidden rounded-[4px] border border-[#262a34] bg-[#14171d] transition-colors hover:border-[#f59e0b]/60"
                                >
                                    <div className="aspect-[4/3] overflow-hidden bg-[#0e1013]">
                                        <img
                                            src={item.photo_path}
                                            alt={item.title}
                                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                        />
                                    </div>
                                    <div className="space-y-3 p-4">
                                        <div>
                                            <h3 className="font-display text-base font-bold text-[#f9fafb]">
                                                {item.service_name}
                                            </h3>
                                            <p className="flex items-center gap-1.5 text-xs text-[#9ba3af]">
                                                <Camera className="h-3.5 w-3.5 text-[#f59e0b]" />
                                                Por {item.barber_name}
                                            </p>
                                        </div>

                                        <div className="flex items-center justify-between border-t border-[#262a34] pt-3">
                                            <div>
                                                <p className="font-mono text-sm font-bold text-[#f59e0b]">
                                                    $
                                                    {item.appointment_price.toFixed(
                                                        2,
                                                    )}{' '}
                                                    con cita
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setSelectedCut(item)
                                                }
                                                className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-3 py-1.5 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b] hover:text-[#f59e0b]"
                                            >
                                                Ver detalles
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* Nuestros barberos (oculta si vacía) */}
            {barbers.length > 0 && (
                <section
                    id="barberos"
                    className="border-b border-[#262a34] py-14"
                >
                    <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
                        <div>
                            <p className="font-mono text-xs tracking-widest text-[#f59e0b] uppercase">
                                Equipo
                            </p>
                            <h2 className="mt-1 font-display text-2xl font-bold text-[#f9fafb]">
                                Nuestros barberos
                            </h2>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {barbers.map((barber) => (
                                <div
                                    key={barber.id}
                                    className="flex flex-col justify-between rounded-[4px] border border-[#262a34] bg-[#14171d] p-5"
                                >
                                    <div className="space-y-3">
                                        <div className="flex items-center gap-3.5">
                                            {barber.avatar_path ? (
                                                <img
                                                    src={barber.avatar_path}
                                                    alt={barber.name}
                                                    className="h-14 w-14 rounded-[4px] border border-[#3d4452] object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-14 w-14 items-center justify-center rounded-[4px] border border-[#3d4452] bg-[#1a1e26] text-[#f59e0b]">
                                                    <User className="h-6 w-6" />
                                                </div>
                                            )}
                                            <div>
                                                <h3 className="font-display text-base font-bold text-[#f9fafb]">
                                                    {barber.name}
                                                </h3>
                                                <p className="text-xs text-[#f59e0b]">
                                                    {barber.specialty ||
                                                        'Barbero especialista'}
                                                </p>
                                                {barber.avg_rating !== null && (
                                                    <p className="mt-0.5 flex items-center gap-1 font-mono text-xs text-[#e2e4e9]">
                                                        <Star className="h-3.5 w-3.5 fill-[#f59e0b] text-[#f59e0b]" />
                                                        {barber.avg_rating} (
                                                        {barber.reviews_count})
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        {barber.bio && (
                                            <p className="text-xs leading-relaxed text-[#9ba3af]">
                                                {barber.bio}
                                            </p>
                                        )}

                                        {barber.absence_info?.is_absent && (
                                            <div className="rounded-[2px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 p-2.5 text-xs text-[#f59e0b]">
                                                <p>
                                                    {
                                                        barber.absence_info
                                                            .message
                                                    }
                                                </p>
                                                {barber.absence_info
                                                    .suggested_barbers.length >
                                                    0 && (
                                                    <p className="mt-1 text-[#e2e4e9]">
                                                        También te atienden:{' '}
                                                        {barber.absence_info.suggested_barbers
                                                            .map((s) => s.name)
                                                            .join(', ')}
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="mt-4 flex items-center justify-between border-t border-[#262a34] pt-3">
                                        <Link
                                            href={`/barberos/${barber.id}`}
                                            className="text-xs font-semibold text-[#f59e0b] hover:underline"
                                        >
                                            Ver perfil
                                        </Link>
                                        <Link
                                            href={`/reservar?barbero=${barber.id}`}
                                            className="rounded-[2px] bg-[#f59e0b] px-3 py-1.5 text-xs font-bold text-[#0e1013] hover:bg-[#d97706]"
                                        >
                                            Reservar con{' '}
                                            {barber.name.split(' ')[0]}
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* Productos (oculta si vacía) */}
            {products.length > 0 && (
                <section
                    id="productos"
                    className="border-b border-[#262a34] bg-[#14171d]/50 py-14"
                >
                    <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <p className="font-mono text-xs tracking-widest text-[#f59e0b] uppercase">
                                    Tienda en línea
                                </p>
                                <h2 className="mt-1 font-display text-2xl font-bold text-[#f9fafb]">
                                    Productos
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCartOpen(true)}
                                className="inline-flex items-center gap-2 rounded-[2px] border border-[#3d4452] bg-[#14171d] px-3.5 py-2 text-xs font-semibold text-[#f9fafb] hover:border-[#f59e0b]"
                            >
                                <ShoppingBag className="h-4 w-4 text-[#f59e0b]" />
                                Ver carrito ({cartCount})
                            </button>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {products.map((product) => (
                                <div
                                    key={product.id}
                                    className="flex flex-col justify-between overflow-hidden rounded-[4px] border border-[#262a34] bg-[#14171d]"
                                >
                                    <div>
                                        <div className="aspect-square bg-[#0e1013]">
                                            {product.photo_path ? (
                                                <img
                                                    src={product.photo_path}
                                                    alt={product.name}
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : (
                                                <div className="flex h-full items-center justify-center text-[#3d4452]">
                                                    <Package className="h-10 w-10" />
                                                </div>
                                            )}
                                        </div>
                                        <div className="space-y-1.5 p-4">
                                            {product.category && (
                                                <span className="font-mono text-[10px] tracking-wider text-[#f59e0b] uppercase">
                                                    {product.category}
                                                </span>
                                            )}
                                            <h3 className="font-display text-base font-bold text-[#f9fafb]">
                                                {product.name}
                                            </h3>
                                            {product.description && (
                                                <p className="line-clamp-2 text-xs text-[#9ba3af]">
                                                    {product.description}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="space-y-3 border-t border-[#262a34] p-4">
                                        <div className="flex items-center justify-between">
                                            <span className="font-mono text-base font-bold text-[#f59e0b]">
                                                ${product.price.toFixed(2)}
                                            </span>
                                            <span className="font-mono text-[11px] text-[#9ba3af]">
                                                Disp: {product.available_stock}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleAddToCart(product)
                                            }
                                            className="w-full rounded-[2px] bg-[#f59e0b] px-3 py-2 text-xs font-bold text-[#0e1013] transition-colors hover:bg-[#d97706]"
                                        >
                                            Agregar al carrito
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* Eventos y promociones (oculta si vacía) */}
            {promotions.length > 0 && (
                <section
                    id="promociones"
                    className="border-b border-[#262a34] py-14"
                >
                    <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
                        <div>
                            <p className="font-mono text-xs tracking-widest text-[#f59e0b] uppercase">
                                Vigentes hoy
                            </p>
                            <h2 className="mt-1 font-display text-2xl font-bold text-[#f9fafb]">
                                Eventos y promociones
                            </h2>
                        </div>

                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {promotions.map((promo) => (
                                <div
                                    key={promo.id}
                                    className="overflow-hidden rounded-[4px] border border-[#f59e0b]/40 bg-[#14171d]"
                                >
                                    {promo.image_path && (
                                        <img
                                            src={promo.image_path}
                                            alt={promo.name}
                                            className="h-40 w-full object-cover"
                                        />
                                    )}
                                    <div className="space-y-2 p-5">
                                        <span className="inline-flex items-center gap-1 rounded-[2px] bg-[#f59e0b]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#f59e0b]">
                                            <Percent className="h-3 w-3" />
                                            {promo.type_label}
                                        </span>
                                        <h3 className="font-display text-lg font-bold text-[#f9fafb]">
                                            {promo.name}
                                        </h3>
                                        {promo.description && (
                                            <p className="text-xs text-[#9ba3af]">
                                                {promo.description}
                                            </p>
                                        )}
                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
                                            {promo.coupon_code && (
                                                <span className="rounded-[2px] border border-dashed border-[#f59e0b] px-2 py-0.5 font-mono font-bold text-[#f59e0b]">
                                                    Cupón: {promo.coupon_code}
                                                </span>
                                            )}
                                            <span className="font-mono text-[#717b8f]">
                                                Válida hasta{' '}
                                                {promo.ends_at_label}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* Footer & Ubicación */}
            <footer id="ubicacion" className="bg-[#14171d] py-12">
                <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-12">
                    <div className="space-y-4 lg:col-span-5">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 items-center justify-center rounded-[2px] bg-[#f59e0b] text-[#0e1013]">
                                <Scissors className="h-4 w-4" />
                            </div>
                            <span className="font-display text-lg font-bold text-[#f9fafb]">
                                {business.name}
                            </span>
                        </div>

                        <p className="text-sm text-[#9ba3af]">
                            {business.address} · Tel. {business.phone}
                        </p>
                        <p className="text-xs text-[#717b8f]">
                            Horario base: {business.hours_summary}
                        </p>

                        {socialLinks.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                                {socialLinks.map((s) => (
                                    <a
                                        key={s.label}
                                        href={s.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="rounded-[2px] border border-[#3d4452] bg-[#0e1013] px-3 py-1.5 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b] hover:text-[#f59e0b]"
                                    >
                                        {s.label}
                                    </a>
                                ))}
                            </div>
                        )}

                        <a
                            href={mapsDirectionsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex w-full items-center justify-center gap-2 rounded-[2px] bg-[#f59e0b] px-4 py-2.5 text-xs font-bold text-[#0e1013] md:hidden"
                        >
                            <Navigation className="h-4 w-4" />
                            Cómo llegar
                        </a>
                    </div>

                    <div className="overflow-hidden rounded-[4px] border border-[#262a34] lg:col-span-7">
                        <iframe
                            title={`Mapa de ${business.name}`}
                            src={mapsEmbedUrl}
                            className="h-64 w-full border-0"
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                        />
                    </div>
                </div>
            </footer>

            {/* Botón flotante de WhatsApp */}
            <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="Contactar por WhatsApp"
                className="fixed right-5 bottom-5 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-3 text-xs font-bold text-white shadow-lg transition-transform hover:scale-105 hover:bg-emerald-600"
            >
                <MessageCircle className="h-5 w-5" />
                <span className="hidden sm:inline">WhatsApp</span>
            </a>

            {/* Modal Ver detalles del corte */}
            {selectedCut && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <div className="w-full max-w-lg overflow-hidden rounded-[4px] border border-[#262a34] bg-[#14171d]">
                        <div className="relative aspect-[16/10] bg-[#0e1013]">
                            <img
                                src={selectedCut.photo_path}
                                alt={selectedCut.service_name}
                                className="h-full w-full object-cover"
                            />
                            <button
                                type="button"
                                onClick={() => setSelectedCut(null)}
                                className="absolute top-3 right-3 rounded-full bg-black/70 p-1.5 text-white hover:bg-black"
                                aria-label="Cerrar detalles"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="space-y-4 p-5">
                            <div>
                                <p className="font-mono text-[11px] text-[#f59e0b]">
                                    Autor: {selectedCut.barber_name} ·{' '}
                                    {selectedCut.duration_minutes} min
                                </p>
                                <h3 className="mt-1 font-display text-xl font-bold text-[#f9fafb]">
                                    {selectedCut.service_name}
                                </h3>
                                {selectedCut.service_description && (
                                    <p className="mt-1.5 text-xs leading-relaxed text-[#9ba3af]">
                                        {selectedCut.service_description}
                                    </p>
                                )}
                            </div>

                            <div className="rounded-[4px] border border-[#262a34] bg-[#0e1013] p-3.5">
                                <p className="font-mono text-lg font-bold text-[#f59e0b]">
                                    ${selectedCut.appointment_price.toFixed(2)}{' '}
                                    MXN · Precio con cita
                                </p>
                                <p className="mt-0.5 font-mono text-xs text-[#9ba3af]">
                                    Sin cita: $
                                    {selectedCut.walk_in_price.toFixed(2)} MXN
                                </p>
                            </div>

                            {selectedCut.service_barbers.length > 0 && (
                                <div>
                                    <p className="text-xs font-semibold text-[#e2e4e9]">
                                        Barberos que realizan este corte:
                                    </p>
                                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                                        {selectedCut.service_barbers.map(
                                            (b) => (
                                                <span
                                                    key={b.id}
                                                    className="rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-1 text-xs text-[#e2e4e9]"
                                                >
                                                    {b.name}
                                                </span>
                                            ),
                                        )}
                                    </div>
                                </div>
                            )}

                            <Link
                                href={`/reservar?servicio=${selectedCut.service_id}`}
                                className="flex w-full items-center justify-center gap-2 rounded-[2px] bg-[#f59e0b] px-4 py-2.5 text-sm font-bold text-[#0e1013] hover:bg-[#d97706]"
                            >
                                <Calendar className="h-4 w-4" />
                                Reservar este corte
                            </Link>
                        </div>
                    </div>
                </div>
            )}

            <CartDrawer
                open={cartOpen}
                onClose={() => setCartOpen(false)}
                items={cartItems}
                subtotal={cartSubtotal}
                onUpdateQuantity={updateQuantity}
                onRemove={removeItem}
                onClear={clearCart}
            />
        </div>
    );
}
