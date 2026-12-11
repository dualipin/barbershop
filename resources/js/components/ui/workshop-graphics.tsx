import type { SVGAttributes } from 'react';

/**
 * Industrial Corner Brackets - Precision CAD / Machined framing
 */
export function TechCornerBrackets({ className = '' }: { className?: string }) {
    return (
        <div className={`pointer-events-none absolute inset-0 z-10 ${className}`}>
            {/* Top Left */}
            <div className="absolute top-0 left-0 h-3 w-3 border-t-2 border-l-2 border-[#f59e0b]/70" />
            {/* Top Right */}
            <div className="absolute top-0 right-0 h-3 w-3 border-t-2 border-r-2 border-[#f59e0b]/70" />
            {/* Bottom Left */}
            <div className="absolute bottom-0 left-0 h-3 w-3 border-b-2 border-l-2 border-[#f59e0b]/70" />
            {/* Bottom Right */}
            <div className="absolute bottom-0 right-0 h-3 w-3 border-b-2 border-r-2 border-[#f59e0b]/70" />
            {/* Screw / Rivet head markers */}
            <div className="absolute top-1 left-1 h-1 w-1 rounded-full bg-[#f59e0b]/80" />
            <div className="absolute top-1 right-1 h-1 w-1 rounded-full bg-[#f59e0b]/80" />
            <div className="absolute bottom-1 left-1 h-1 w-1 rounded-full bg-[#f59e0b]/80" />
            <div className="absolute bottom-1 right-1 h-1 w-1 rounded-full bg-[#f59e0b]/80" />
        </div>
    );
}

/**
 * Faceted Hexagonal Atelier Seal (SVG Polygon)
 */
export function PolygonSealBadge({
    text = 'FORJA BARCELONA',
    subtext = 'HRC 61-63',
    size = 120,
    className = '',
}: {
    text?: string;
    subtext?: string;
    size?: number;
    className?: string;
}) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 160 160"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={`select-none ${className}`}
        >
            <defs>
                <linearGradient id="metalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.9" />
                    <stop offset="50%" stopColor="#d97706" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.8" />
                </linearGradient>
                <linearGradient id="innerPlate" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#1a1e26" />
                    <stop offset="100%" stopColor="#0e1014" />
                </linearGradient>
            </defs>

            {/* Outer Hexagon Polygon */}
            <polygon
                points="80,6 148,45 148,115 80,154 12,115 12,45"
                stroke="url(#metalGrad)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                fill="url(#innerPlate)"
            />

            {/* Inset Octagonal Guideline Polygon */}
            <polygon
                points="80,14 138,48 138,112 80,146 22,112 22,48"
                stroke="#3d4452"
                strokeWidth="1"
                strokeDasharray="3 3"
                fill="none"
            />

            {/* Corner Rivet Points */}
            <circle cx="80" cy="18" r="2" fill="#f59e0b" />
            <circle cx="134" cy="50" r="2" fill="#f59e0b" />
            <circle cx="134" cy="110" r="2" fill="#f59e0b" />
            <circle cx="80" cy="142" r="2" fill="#f59e0b" />
            <circle cx="26" cy="110" r="2" fill="#f59e0b" />
            <circle cx="26" cy="50" r="2" fill="#f59e0b" />

            {/* Center Razor Diamond Polygon */}
            <polygon
                points="80,48 106,80 80,112 54,80"
                stroke="#f59e0b"
                strokeWidth="1.5"
                fill="#f59e0b"
                fillOpacity="0.08"
            />

            {/* Crosshair Lines */}
            <line x1="80" y1="36" x2="80" y2="124" stroke="#f59e0b" strokeWidth="0.75" strokeOpacity="0.5" />
            <line x1="42" y1="80" x2="118" y2="80" stroke="#f59e0b" strokeWidth="0.75" strokeOpacity="0.5" />

            {/* Typography */}
            <text
                x="80"
                y="74"
                textAnchor="middle"
                fill="#f9fafb"
                fontFamily="'JetBrains Mono', monospace"
                fontSize="9"
                fontWeight="800"
                letterSpacing="2"
            >
                H&amp;N
            </text>
            <text
                x="80"
                y="88"
                textAnchor="middle"
                fill="#f59e0b"
                fontFamily="'JetBrains Mono', monospace"
                fontSize="7"
                fontWeight="700"
                letterSpacing="1.5"
            >
                {subtext}
            </text>
            <text
                x="80"
                y="130"
                textAnchor="middle"
                fill="#9ba3af"
                fontFamily="'JetBrains Mono', monospace"
                fontSize="6"
                fontWeight="600"
                letterSpacing="1"
            >
                {text}
            </text>
        </svg>
    );
}

/**
 * Geometric Straight Razor Schematic (Technical Blueprint SVG)
 */
export function PolygonRazorSchematic(props: SVGAttributes<SVGElement>) {
    return (
        <svg
            viewBox="0 0 600 240"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            {...props}
        >
            <defs>
                <pattern id="cadGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#262c38" strokeWidth="0.5" strokeOpacity="0.5" />
                    <circle cx="20" cy="20" r="0.75" fill="#3b4454" fillOpacity="0.6" />
                </pattern>
                <linearGradient id="bladeSteel" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#1a1e27" />
                    <stop offset="35%" stopColor="#2e3544" />
                    <stop offset="70%" stopColor="#3d4659" />
                    <stop offset="100%" stopColor="#4f5970" />
                </linearGradient>
                <linearGradient id="cuttingEdge" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f59e0b" />
                    <stop offset="60%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#f59e0b" />
                </linearGradient>
            </defs>

            {/* Background Grid */}
            <rect width="600" height="240" fill="url(#cadGrid)" />

            {/* Coordinate markers */}
            <g stroke="#f59e0b" strokeWidth="0.75" strokeOpacity="0.6">
                <line x1="20" y1="20" x2="35" y2="20" />
                <line x1="20" y1="20" x2="20" y2="35" />
                <line x1="580" y1="20" x2="565" y2="20" />
                <line x1="580" y1="20" x2="580" y2="35" />
                <line x1="20" y1="220" x2="35" y2="220" />
                <line x1="20" y1="220" x2="20" y2="205" />
                <line x1="580" y1="220" x2="565" y2="220" />
                <line x1="580" y1="220" x2="580" y2="205" />
            </g>

            {/* TECHNICAL BLUEPRINT LABELS */}
            <text x="35" y="38" fill="#848ea1" fontFamily="'JetBrains Mono', monospace" fontSize="9" fontWeight="600" letterSpacing="1">
                FIG. 04 — ESQUEMA DE CORTE A NAVAJA LIBRE (HOLLOW GROUND 1/1)
            </text>
            <text x="490" y="38" fill="#f59e0b" fontFamily="'JetBrains Mono', monospace" fontSize="9" fontWeight="700">
                ESCALA 1:1.5
            </text>

            {/* MAIN BLADE POLYGON */}
            {/* The Spine, Tang, Pivot, and Cutting edge polygon */}
            <polygon
                points="110,135 150,118 180,95 440,95 470,112 470,148 440,165 180,165 150,150 110,145"
                fill="url(#bladeSteel)"
                stroke="#4b5569"
                strokeWidth="1.5"
            />

            {/* Tang & Pivot hole */}
            <circle cx="130" cy="140" r="6" fill="#0e1014" stroke="#f59e0b" strokeWidth="1.5" />
            <circle cx="130" cy="140" r="2" fill="#f59e0b" />

            {/* Hollow Ground Inner Concave Polygon / Shading */}
            <polygon
                points="185,108 435,108 455,124 435,152 185,152 170,130"
                fill="#13161d"
                stroke="#2a303f"
                strokeWidth="1"
            />

            {/* Golden Cutting Edge Line */}
            <line x1="180" y1="165" x2="440" y2="165" stroke="url(#cuttingEdge)" strokeWidth="3.5" strokeLinecap="square" />

            {/* Dimension Lines & Guides */}
            <g stroke="#f59e0b" strokeWidth="0.8" strokeDasharray="3 3">
                {/* Horizontal Spine Axis */}
                <line x1="140" y1="95" x2="520" y2="95" />
                {/* Cutting Edge Axis */}
                <line x1="140" y1="165" x2="520" y2="165" />
                {/* Vertical Height Line */}
                <line x1="505" y1="95" x2="505" y2="165" strokeDasharray="none" />
                {/* Tang Length */}
                <line x1="110" y1="180" x2="180" y2="180" strokeDasharray="none" />
                {/* Blade Length */}
                <line x1="180" y1="180" x2="440" y2="180" strokeDasharray="none" />
            </g>

            {/* Dimension Arrows */}
            <polygon points="505,95 502,103 508,103" fill="#f59e0b" />
            <polygon points="505,165 502,157 508,157" fill="#f59e0b" />
            <polygon points="180,180 188,177 188,183" fill="#f59e0b" />
            <polygon points="440,180 432,177 432,183" fill="#f59e0b" />

            {/* Technical Dimension Text */}
            <text x="515" y="134" fill="#cbd5e1" fontFamily="'JetBrains Mono', monospace" fontSize="9" fontWeight="bold">
                19.05 mm (6/8")
            </text>
            <text x="295" y="194" textAnchor="middle" fill="#cbd5e1" fontFamily="'JetBrains Mono', monospace" fontSize="9" fontWeight="bold">
                75 mm FILO ÚTIL
            </text>
            <text x="145" y="194" textAnchor="middle" fill="#848ea1" fontFamily="'JetBrains Mono', monospace" fontSize="8">
                ESPIGA
            </text>

            {/* Razor Angle Polygon Indicator (30° Angle of attack) */}
            <g transform="translate(60, 85)">
                {/* Skin line */}
                <line x1="0" y1="60" x2="65" y2="60" stroke="#64748b" strokeWidth="2" />
                {/* Angle line at 30° */}
                <line x1="10" y1="60" x2="55" y2="34" stroke="#f59e0b" strokeWidth="2" />
                {/* Arc */}
                <path d="M 35 60 A 25 25 0 0 0 32 47" fill="none" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="2 2" />
                <text x="36" y="52" fill="#f59e0b" fontFamily="'JetBrains Mono', monospace" fontSize="8" fontWeight="bold">
                    30°
                </text>
                <text x="0" y="74" fill="#848ea1" fontFamily="'JetBrains Mono', monospace" fontSize="7" fontWeight="600">
                    ÁNGULO DE ATAQUE
                </text>
            </g>

            {/* Material stamp */}
            <g transform="translate(230, 122)">
                <text fill="#cbd5e1" fontFamily="'JetBrains Mono', monospace" fontSize="7.5" fontWeight="800" letterSpacing="1">
                    HIERRO &amp; NAVAJA • ATELIER
                </text>
                <text y="10" fill="#f59e0b" fontFamily="'JetBrains Mono', monospace" fontSize="6.5" fontWeight="600">
                    JAPANESE 440C STAINLESS • HRC 62
                </text>
            </g>
        </svg>
    );
}

/**
 * Geometric Face Mapping Polygon (Interactive / Blueprint Visual)
 */
export function GeometricMorphologyDiagram() {
    return (
        <div className="relative overflow-hidden rounded-xs border border-[#2a303e] bg-[#12151d] p-6">
            <TechCornerBrackets />
            <div className="flex items-center justify-between border-b border-[#242936] pb-3">
                <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#f59e0b] animate-pulse" />
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                        Geometría y Morfología Craneofacial
                    </span>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#f59e0b]">
                    Calibración de Corte
                </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-12 items-center">
                {/* Polygon Morph Canvas */}
                <div className="md:col-span-5 flex justify-center">
                    <div className="relative">
                        <svg width="220" height="220" viewBox="0 0 200 200" fill="none" className="overflow-visible">
                            <defs>
                                <radialGradient id="meshGlow" cx="50%" cy="50%" r="50%">
                                    <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.25" />
                                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                                </radialGradient>
                            </defs>

                            {/* Circular radar coordinates */}
                            <circle cx="100" cy="100" r="90" stroke="#252b38" strokeWidth="1" />
                            <circle cx="100" cy="100" r="65" stroke="#252b38" strokeWidth="1" strokeDasharray="3 3" />
                            <circle cx="100" cy="100" r="40" stroke="#252b38" strokeWidth="1" />
                            <circle cx="100" cy="100" r="90" fill="url(#meshGlow)" />

                            {/* Axes */}
                            <line x1="10" y1="100" x2="190" y2="100" stroke="#333b4d" strokeWidth="0.8" />
                            <line x1="100" y1="10" x2="100" y2="190" stroke="#333b4d" strokeWidth="0.8" />

                            {/* Facial Polygon Silhouette (Geometrized Jaw & Crown) */}
                            <polygon
                                points="100,24 145,50 162,95 150,140 128,172 100,180 72,172 50,140 38,95 55,50"
                                stroke="#f59e0b"
                                strokeWidth="1.75"
                                fill="#f59e0b"
                                fillOpacity="0.1"
                            />

                            {/* Inner Facet Polygons (Morphological Triangulation) */}
                            <g stroke="#d97706" strokeWidth="0.75" strokeOpacity="0.7">
                                <line x1="100" y1="24" x2="100" y2="100" />
                                <line x1="100" y1="100" x2="162" y2="95" />
                                <line x1="100" y1="100" x2="38" y2="95" />
                                <line x1="100" y1="100" x2="128" y2="172" />
                                <line x1="100" y1="100" x2="72" y2="172" />
                                <line x1="100" y1="24" x2="145" y2="50" />
                                <line x1="100" y1="24" x2="55" y2="50" />
                                <line x1="145" y1="50" x2="100" y2="100" />
                                <line x1="55" y1="50" x2="100" y2="100" />
                            </g>

                            {/* Precision Vertex Markers */}
                            {[
                                [100, 24, 'Vértice Coronilla'],
                                [162, 95, 'Pómulo Derecho'],
                                [38, 95, 'Pómulo Izquierdo'],
                                [128, 172, 'Ángulo Mandíbula'],
                                [72, 172, 'Ángulo Mandíbula'],
                                [100, 180, 'Mentón'],
                            ].map(([x, y], i) => (
                                <g key={i}>
                                    <circle cx={x as number} cy={y as number} r="3" fill="#f59e0b" />
                                    <circle cx={x as number} cy={y as number} r="6" stroke="#f59e0b" strokeWidth="0.8" strokeOpacity="0.5" />
                                </g>
                            ))}

                            <text x="100" y="104" textAnchor="middle" fill="#f9fafb" fontFamily="'JetBrains Mono', monospace" fontSize="8" fontWeight="bold">
                                NODO ZERO
                            </text>
                        </svg>
                    </div>
                </div>

                {/* Explanatory Specs */}
                <div className="md:col-span-7 space-y-4">
                    <div className="space-y-1">
                        <div className="font-mono text-xs font-bold uppercase text-[#f59e0b]">
                            01. Trazado Poligonal de Mandíbula &amp; Cráneo
                        </div>
                        <p className="font-sans text-xs leading-relaxed text-[#9ba3af]">
                            No cortamos con plantillas genéricas. Analizamos la proporción áurea entre los parietales y el mentón para definir si el fade debe ser Low, Mid o Taper según la estructura ósea.
                        </p>
                    </div>

                    <div className="space-y-1">
                        <div className="font-mono text-xs font-bold uppercase text-[#f59e0b]">
                            02. Vector de Crecimiento Folicular
                        </div>
                        <p className="font-sans text-xs leading-relaxed text-[#9ba3af]">
                            Cada cabello tiene una inclinación angular natural. La navaja libre se orienta a 30° con respecto al plano epidérmico para evitar el enconamiento o cortes por tracción.
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 font-mono text-[11px] text-[#cbd5e1]">
                        <div className="rounded-xs border border-[#262c38] bg-[#161a23] p-2.5">
                            <span className="block text-[10px] text-[#848ea1]">TOLERANCIA DE FILO</span>
                            <span className="font-bold text-[#f59e0b]">± 0.25 mm</span>
                        </div>
                        <div className="rounded-xs border border-[#262c38] bg-[#161a23] p-2.5">
                            <span className="block text-[10px] text-[#848ea1]">DURACIÓN ESTRUCTURA</span>
                            <span className="font-bold text-[#f59e0b]">21 a 28 Días</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
