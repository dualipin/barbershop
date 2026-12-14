import { router, usePage } from '@inertiajs/react';
import { Bell, CheckCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { SharedPageProps } from '@/types/auth';

type NotificationItem = {
    id: string;
    title: string;
    message: string;
    category: string;
    action_url: string | null;
    action_label: string | null;
    read_at: string | null;
    created_at: string | null;
};

function getXsrfToken(): string {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

export default function NotificationsPopover() {
    const { unreadNotificationsCount } = usePage<SharedPageProps>().props;
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [items, setItems] = useState<NotificationItem[]>([]);
    const [unreadCount, setUnreadCount] = useState<number>(
        unreadNotificationsCount ?? 0,
    );
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setUnreadCount(unreadNotificationsCount ?? 0);
    }, [unreadNotificationsCount]);

    useEffect(() => {
        if (!open) return;

        const handleOutside = (event: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, [open]);

    const loadNotifications = async () => {
        setLoading(true);
        try {
            const response = await fetch('/notificaciones', {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
            });
            if (response.ok) {
                const data = await response.json();
                setItems(data.notifications ?? []);
                if (typeof data.unread_count === 'number') {
                    setUnreadCount(data.unread_count);
                }
            }
        } finally {
            setLoading(false);
        }
    };

    const toggleOpen = () => {
        const next = !open;
        setOpen(next);
        if (next) {
            void loadNotifications();
        }
    };

    const markRead = async (item: NotificationItem) => {
        if (!item.read_at) {
            const response = await fetch(`/notificaciones/${item.id}/leer`, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': getXsrfToken(),
                },
                credentials: 'same-origin',
            });
            if (response.ok) {
                const data = await response.json();
                setItems((prev) =>
                    prev.map((n) =>
                        n.id === item.id
                            ? { ...n, read_at: new Date().toISOString() }
                            : n,
                    ),
                );
                if (typeof data.unread_count === 'number') {
                    setUnreadCount(data.unread_count);
                }
            }
        }

        if (item.action_url) {
            setOpen(false);
            router.visit(item.action_url);
        }
    };

    const markAllRead = async () => {
        const response = await fetch('/notificaciones/leer-todas', {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'X-XSRF-TOKEN': getXsrfToken(),
            },
            credentials: 'same-origin',
        });
        if (response.ok) {
            setItems((prev) =>
                prev.map((n) => ({
                    ...n,
                    read_at: n.read_at ?? new Date().toISOString(),
                })),
            );
            setUnreadCount(0);
        }
    };

    return (
        <div ref={containerRef} className="relative">
            <button
                type="button"
                onClick={toggleOpen}
                className="relative rounded-[2px] border border-[#262a34] bg-[#1a1e26] p-2 text-[#9ba3af] transition-colors hover:text-[#f9fafb]"
                title="Avisos"
                aria-label="Avisos"
            >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#f59e0b] px-1 text-[10px] font-bold text-[#0e1013]">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {open && (
                <div className="fixed top-16 right-3 left-3 z-50 rounded-[4px] border border-[#3d4452] bg-[#14171d] shadow-2xl sm:absolute sm:top-full sm:right-0 sm:left-auto sm:mt-2 sm:w-88">
                    <div className="flex items-center justify-between border-b border-[#262a34] px-3.5 py-2.5">
                        <span className="font-mono text-xs font-semibold tracking-wider text-[#f9fafb] uppercase">
                            Avisos ({unreadCount})
                        </span>
                        {unreadCount > 0 && (
                            <button
                                type="button"
                                onClick={markAllRead}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#f59e0b] hover:underline"
                            >
                                <CheckCheck className="h-3.5 w-3.5" />
                                Marcar leídos
                            </button>
                        )}
                    </div>

                    <div className="max-h-80 divide-y divide-[#262a34] overflow-y-auto">
                        {loading ? (
                            <p className="p-4 text-center text-xs text-[#9ba3af]">
                                Cargando avisos...
                            </p>
                        ) : items.length === 0 ? (
                            <p className="p-4 text-center text-xs text-[#717b8f]">
                                No tienes avisos recientes.
                            </p>
                        ) : (
                            items.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => void markRead(item)}
                                    className={`w-full px-3.5 py-3 text-left transition-colors hover:bg-[#1a1e26] ${
                                        item.read_at
                                            ? 'opacity-70'
                                            : 'bg-[#f59e0b]/5'
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="text-xs font-semibold text-[#f9fafb]">
                                            {item.title}
                                        </p>
                                        {!item.read_at && (
                                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#f59e0b]" />
                                        )}
                                    </div>
                                    <p className="mt-0.5 text-xs leading-relaxed text-[#9ba3af]">
                                        {item.message}
                                    </p>
                                    {item.created_at && (
                                        <p className="mt-1 font-mono text-[10px] text-[#717b8f]">
                                            {new Date(
                                                item.created_at,
                                            ).toLocaleString('es-MX')}
                                        </p>
                                    )}
                                </button>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
