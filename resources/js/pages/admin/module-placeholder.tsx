import { Head, Link } from '@inertiajs/react';
import { Wrench } from 'lucide-react';

type Props = {
    title: string;
    phase: string;
    description: string;
};

export default function ModulePlaceholder({
    title,
    phase,
    description,
}: Props) {
    return (
        <>
            <Head title={title} />

            <div className="mx-auto max-w-xl space-y-4 rounded-[4px] border border-[#262a34] bg-[#14171d] p-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[2px] border border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#f59e0b]">
                    <Wrench className="h-6 w-6" />
                </div>
                <span className="inline-block rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-2.5 py-0.5 font-mono text-[11px] tracking-wider text-[#f59e0b] uppercase">
                    {phase}
                </span>
                <h1 className="font-display text-2xl font-bold text-[#f9fafb]">
                    {title}
                </h1>
                <p className="text-sm text-[#9ba3af]">{description}</p>
                <div className="pt-2">
                    <Link
                        href="/admin"
                        className="inline-flex items-center rounded-[2px] border border-[#3d4452] bg-[#1a1e26] px-4 py-2 text-xs font-semibold text-[#e2e4e9] hover:border-[#f59e0b]"
                    >
                        Volver al panel principal
                    </Link>
                </div>
            </div>
        </>
    );
}
