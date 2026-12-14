import { Link } from '@inertiajs/react';
import { Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

type SearchHit = {
    id: number;
    title: string;
    subtitle: string;
    url: string;
};

type SearchResults = {
    clients: SearchHit[];
    appointments: SearchHit[];
    barbers: SearchHit[];
    services: SearchHit[];
    products: SearchHit[];
};

const EMPTY_RESULTS: SearchResults = {
    clients: [],
    appointments: [],
    barbers: [],
    services: [],
    products: [],
};

export default function AdminGlobalSearch() {
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState<SearchResults>(EMPTY_RESULTS);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () =>
            document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const trimmed = query.trim();
        if (trimmed.length < 2) {
            setResults(EMPTY_RESULTS);
            return;
        }

        const timer = window.setTimeout(async () => {
            setLoading(true);
            try {
                const res = await fetch(
                    `/admin/buscar?q=${encodeURIComponent(trimmed)}`,
                    { headers: { Accept: 'application/json' } },
                );
                if (res.ok) {
                    const data = (await res.json()) as SearchResults;
                    setResults(data);
                    setOpen(true);
                }
            } finally {
                setLoading(false);
            }
        }, 200);

        return () => window.clearTimeout(timer);
    }, [query]);

    const groups: Array<{ key: keyof SearchResults; label: string }> = [
        { key: 'clients', label: 'Clientes' },
        { key: 'appointments', label: 'Citas' },
        { key: 'barbers', label: 'Barberos' },
        { key: 'services', label: 'Servicios' },
        { key: 'products', label: 'Productos' },
    ];

    const totalHits = groups.reduce((acc, g) => acc + results[g.key].length, 0);

    return (
        <div
            ref={containerRef}
            className="relative hidden w-full max-w-sm sm:block"
        >
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#717b8f]" />
            <input
                type="search"
                value={query}
                onFocus={() => {
                    if (query.trim().length >= 2) setOpen(true);
                }}
                onChange={(e) => {
                    setQuery(e.target.value);
                    if (e.target.value.trim().length >= 2) setOpen(true);
                }}
                placeholder="Buscar clientes, citas, barberos, servicios..."
                className="w-full rounded-[2px] border border-[#262a34] bg-[#0e1013] py-1.5 pr-8 pl-9 text-sm text-[#f9fafb] placeholder:text-[#717b8f] focus:border-[#f59e0b] focus:outline-none"
            />
            {query && (
                <button
                    type="button"
                    onClick={() => {
                        setQuery('');
                        setResults(EMPTY_RESULTS);
                        setOpen(false);
                    }}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#717b8f] hover:text-[#f9fafb]"
                    aria-label="Limpiar búsqueda"
                >
                    <X className="h-3.5 w-3.5" />
                </button>
            )}

            {open && query.trim().length >= 2 && (
                <div className="absolute right-0 left-0 z-50 mt-1.5 max-h-96 overflow-y-auto rounded-[4px] border border-[#262a34] bg-[#14171d] p-2 shadow-xl">
                    {loading && totalHits === 0 ? (
                        <p className="p-3 text-xs text-[#9ba3af]">
                            Buscando...
                        </p>
                    ) : totalHits === 0 ? (
                        <p className="p-3 text-xs text-[#717b8f]">
                            Sin resultados para &ldquo;{query.trim()}&rdquo;.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {groups.map((g) => {
                                const items = results[g.key];
                                if (items.length === 0) return null;
                                return (
                                    <div key={g.key}>
                                        <p className="px-2 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#f59e0b] uppercase">
                                            {g.label}
                                        </p>
                                        {items.map((item) => (
                                            <Link
                                                key={`${g.key}-${item.id}`}
                                                href={item.url}
                                                onClick={() => setOpen(false)}
                                                className="flex items-center justify-between rounded-[2px] px-2 py-1.5 text-xs hover:bg-[#1a1e26]"
                                            >
                                                <span className="font-semibold text-[#f9fafb]">
                                                    {item.title}
                                                </span>
                                                <span className="font-mono text-[11px] text-[#9ba3af]">
                                                    {item.subtitle}
                                                </span>
                                            </Link>
                                        ))}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
