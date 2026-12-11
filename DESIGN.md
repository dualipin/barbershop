---
name: Hierro & Navaja
description: Atelier de barbería industrial y forja de corte clásico
colors:
    primary: '#f59e0b'
    primary-hover: '#d97706'
    background: '#0e1013'
    surface: '#14171d'
    surface-raised: '#1a1e26'
    border: '#262a34'
    border-highlight: '#3d4452'
    foreground: '#e2e4e9'
    foreground-muted: '#9ba3af'
    foreground-subtle: '#717b8f'
typography:
    display:
        fontFamily: "'Space Grotesk', ui-sans-serif, system-ui, sans-serif"
        fontWeight: 700
        letterSpacing: '-0.02em'
    mono:
        fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace"
        fontWeight: 500
    body:
        fontFamily: "'Instrument Sans', ui-sans-serif, system-ui, sans-serif"
        fontWeight: 400
        lineHeight: 1.6
rounded:
    xs: '2px'
    sm: '4px'
spacing:
    xs: '4px'
    sm: '8px'
    md: '16px'
    lg: '24px'
    xl: '32px'
components:
    button-primary:
        backgroundColor: '{colors.primary}'
        textColor: '{colors.background}'
        rounded: '{rounded.xs}'
        padding: '12px 24px'
    button-primary-hover:
        backgroundColor: '{colors.primary-hover}'
---

# Design System

## Overview

Hierro & Navaja visual identity fuses heavy industrial atelier architecture with high-precision grooming craftsmanship. The aesthetic rejects generic hipster trends and sterile SaaS templates in favor of cold-rolled blackened steel, dark graphite, warm amber and bronze accents, mechanical borders, and clear utilitarian typography.

## Colors

- **Fondo Principal**: `#0e1013` (Negro carbón y acero templado oscuro)
- **Placas & Superficies**: `#14171d` y `#1a1e26` (Chapa metálica de taller)
- **Acento Térmico**: `#f59e0b` / `#d97706` (Fuego de forja, latón y aceite caliente)
- **Bordes & Remaches**: `#262a34` y `#3d4452` (Uniones mecánicas de fundición)
- **Texto Principal**: `#f9fafb` y `#e2e4e9` (Contraste nítido de alta legibilidad)
- **Texto Secundario**: `#9ba3af` y `#848d9d` (Grabados de especificación técnica)

## Typography

- **Títulos de Impacto (Display)**: `Space Grotesk` (Google Fonts), peso 700 con tracking ajustado (-0.02em), otorgando presencia brutalista y arquitectónica.
- **Sellos, Métricas & Especificaciones (Mono)**: `JetBrains Mono` (Google Fonts), con soporte tabular (`tabular-nums`) para precisión técnica de taller.
- **Cuerpo de Lectura (Body)**: `Instrument Sans` (Google Fonts), sans-serif limpia y equilibrada (45–65 caracteres por línea) para máxima fluidez y legibilidad sobre fondo oscuro.

## Layout

- Cuadrículas estructuradas con módulos de orden de taller.
- Separadores de placa metálica con bordes sutiles de 1–2px.
- Distribución de servicios en formato de manifiesto técnico con duración, herramientas y desglose de protocolo.

## Elevation & Depth

- Sombras profundas con desenfoque suave (`0 8px 32px rgba(0,0,0,0.7)`), simulando peso y solidez de maquinaria industrial.
- Elevaciones por capas de material oscuro sin recurrir a halos brillantes ni efectos de cristal genéricos.

## Shapes

- Esquinas casi rectas o con radio mínimo (`2px` a `4px`), reflejando placas cortadas a cizalla industrial.
- Marcadores de estado geométricos y sellos con proporción técnica.

## Components

- **Botón de Forja**: Fondo ámbar/bronce con tipografía negra ultra negrita y transición táctil.
- **Tarjeta de Manifiesto de Servicio**: Contenedor oscuro con rematado perimetral y desglose de protocolo garantizado.
- **Configurador de Turno**: Selector interactivo de cuatro pasos con cálculo en tiempo real y confirmación inmediata.

## Do's and Don'ts

### Do

- Mantener el vocabulario en español con carácter profesional y de oficio.
- Especificar herramientas y medidas reales (Acero 440C, toalla a 65°C, HRC 61-63).
- Respetar los estados de interacción (hover, focus, selección activa).

### Don't

- No utilizar degradados de texto (`bg-clip-text text-transparent`).
- No utilizar etiquetas 'eyebrow' o kickers decorativos sobre los encabezados.
- No utilizar tarjetas idénticas repetitivas como único contenedor del sitio.
