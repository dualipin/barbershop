<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Reporte — {{ $business['name'] }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 10px; color: #111827; margin: 18px; }
        .header { border-bottom: 2px solid #d97706; padding-bottom: 10px; margin-bottom: 14px; }
        .header-table { width: 100%; border-collapse: collapse; }
        .header-table td { border: none; padding: 0; vertical-align: middle; }
        .logo { height: 42px; width: 42px; object-fit: cover; margin-right: 10px; }
        .brand { font-size: 16px; font-weight: bold; color: #111827; }
        .meta { font-size: 9px; color: #4b5563; }
        .filters { background: #f9fafb; border: 1px solid #e5e7eb; padding: 6px 10px; margin-bottom: 12px; font-size: 9px; }
        h2 { font-size: 11px; color: #b45309; text-transform: uppercase; border-bottom: 1px solid #e5e7eb; padding-bottom: 3px; margin: 14px 0 6px; }
        table.data { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
        table.data th { background: #1f2937; color: #f9fafb; text-align: left; padding: 5px 6px; font-size: 9px; }
        table.data td { border-bottom: 1px solid #e5e7eb; padding: 4px 6px; font-size: 9px; }
        .num { text-align: right; font-variant-numeric: tabular-nums; }
        .kpi-grid { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
        .kpi-grid td { border: 1px solid #e5e7eb; padding: 6px 8px; width: 25%; background: #fffbeb; }
        .kpi-label { font-size: 8px; color: #6b7280; text-transform: uppercase; }
        .kpi-val { font-size: 13px; font-weight: bold; color: #111827; margin-top: 2px; }
        .footer { margin-top: 16px; font-size: 8px; color: #6b7280; text-align: right; }
    </style>
</head>
<body>
    <div class="header">
        <table class="header-table">
            <tr>
                <td style="width: 65%;">
                    @if($business['logo_data_uri'])
                        <img src="{{ $business['logo_data_uri'] }}" class="logo" alt="Logo" style="float:left;">
                    @endif
                    <div class="brand">{{ $business['name'] }}</div>
                    <div class="meta">{{ $business['address'] }} · Tel: {{ $business['phone'] }}</div>
                </td>
                <td style="width: 35%; text-align: right;">
                    <div style="font-weight:bold; font-size:12px;">REPORTE OPERATIVO Y FINANCIERO</div>
                    <div class="meta">Generado: {{ $generatedAt }}</div>
                </td>
            </tr>
        </table>
    </div>

    <div class="filters">
        <strong>Periodo:</strong> {{ $report['range']['label'] }}
        @if(!empty($filtersSummary))
            &nbsp;|&nbsp; <strong>Filtros:</strong> {{ implode(' · ', $filtersSummary) }}
        @endif
    </div>

    <h2>1. Resumen de ingresos</h2>
    <table class="kpi-grid">
        <tr>
            <td><div class="kpi-label">Ingresos totales</div><div class="kpi-val">${{ number_format($report['revenue_summary']['total'], 2) }}</div></td>
            <td><div class="kpi-label">Servicios</div><div class="kpi-val">${{ number_format($report['revenue_summary']['services_revenue'], 2) }}</div></td>
            <td><div class="kpi-label">Productos mostrador</div><div class="kpi-val">${{ number_format($report['revenue_summary']['products_revenue'], 2) }}</div></td>
            <td><div class="kpi-label">Tienda web</div><div class="kpi-val">${{ number_format($report['revenue_summary']['orders_revenue'], 2) }}</div></td>
        </tr>
    </table>

    <h2>2. Ingresos y propinas por barbero</h2>
    <table class="data">
        <thead>
            <tr><th>Barbero</th><th class="num">Servicios</th><th class="num">Ingresos</th><th class="num">Propinas</th></tr>
        </thead>
        <tbody>
            @forelse($report['revenue_summary']['by_barber'] as $b)
                <tr>
                    <td>{{ $b['name'] }}</td>
                    <td class="num">{{ $b['services_count'] }}</td>
                    <td class="num">${{ number_format($b['revenue'], 2) }}</td>
                    <td class="num">${{ number_format($b['tips_total'], 2) }}</td>
                </tr>
            @empty
                <tr><td colspan="4">Sin datos en el periodo.</td></tr>
            @endforelse
        </tbody>
    </table>

    <h2>3. Citas y retención de clientes</h2>
    <table class="data">
        <thead>
            <tr>
                <th>Completadas</th><th>Canceladas</th><th>No asistió</th><th>Total citas</th><th>Clientes nuevos</th><th>Clientes frecuentes</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>{{ $report['appointments_comparison']['completed'] }} ({{ $report['appointments_comparison']['completion_rate'] }}%)</td>
                <td>{{ $report['appointments_comparison']['cancelled'] }}</td>
                <td>{{ $report['appointments_comparison']['no_show'] }} ({{ $report['appointments_comparison']['no_show_rate'] }}%)</td>
                <td>{{ $report['appointments_comparison']['total'] }}</td>
                <td>{{ $report['clients_retention']['new_clients'] }} ({{ $report['clients_retention']['new_percent'] }}%)</td>
                <td>{{ $report['clients_retention']['returning_clients'] }} ({{ $report['clients_retention']['returning_percent'] }}%)</td>
            </tr>
        </tbody>
    </table>

    <h2>4. Asistencia y puntualidad</h2>
    <table class="data">
        <thead>
            <tr><th>Barbero</th><th class="num">Presente</th><th class="num">Retardos</th><th class="num">Faltas</th><th class="num">Puntualidad</th></tr>
        </thead>
        <tbody>
            @forelse($report['attendance_summary']['by_barber'] as $a)
                <tr>
                    <td>{{ $a['name'] }}</td>
                    <td class="num">{{ $a['present'] }}</td>
                    <td class="num">{{ $a['late'] }}</td>
                    <td class="num">{{ $a['absent'] }}</td>
                    <td class="num">{{ $a['punctuality_rate'] }}%</td>
                </tr>
            @empty
                <tr><td colspan="5">Sin registros de asistencia.</td></tr>
            @endforelse
        </tbody>
    </table>

    <h2>5. Descuentos aplicados (Total: ${{ number_format($report['discounts_by_barber']['total_discounted'], 2) }})</h2>
    <table class="data">
        <thead>
            <tr><th>Fecha</th><th>Barbero</th><th>Cliente</th><th>Concepto</th><th class="num">Original</th><th class="num">Descuento</th><th>Motivo / Promo</th></tr>
        </thead>
        <tbody>
            @forelse($report['discounts_by_barber']['items'] as $d)
                <tr>
                    <td>{{ $d['date_time'] }}</td>
                    <td>{{ $d['barber_name'] }}</td>
                    <td>{{ $d['client_name'] }}</td>
                    <td>{{ $d['item_summary'] }}</td>
                    <td class="num">${{ number_format($d['original_amount'], 2) }}</td>
                    <td class="num">${{ number_format($d['discount_amount'], 2) }}</td>
                    <td>{{ $d['reason'] }} · {{ $d['promotion_or_coupon'] }}</td>
                </tr>
            @empty
                <tr><td colspan="7">Sin descuentos aplicados en el periodo.</td></tr>
            @endforelse
        </tbody>
    </table>

    <div class="footer">{{ $business['name'] }} · Documento generado automáticamente</div>
</body>
</html>
