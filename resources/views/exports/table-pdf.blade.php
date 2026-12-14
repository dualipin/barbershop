<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>{{ $title }} — {{ $business['name'] }}</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; font-size: 10px; color: #111827; margin: 18px; }
        .header { border-bottom: 2px solid #d97706; padding-bottom: 8px; margin-bottom: 12px; }
        .brand { font-size: 15px; font-weight: bold; }
        .meta { font-size: 9px; color: #4b5563; }
        .filters { background: #f9fafb; border: 1px solid #e5e7eb; padding: 6px 10px; margin-bottom: 10px; font-size: 9px; }
        table.data { width: 100%; border-collapse: collapse; }
        table.data th { background: #1f2937; color: #f9fafb; text-align: left; padding: 5px 6px; font-size: 9px; }
        table.data td { border-bottom: 1px solid #e5e7eb; padding: 4px 6px; font-size: 9px; }
        .totals { margin-top: 10px; font-size: 10px; font-weight: bold; }
    </style>
</head>
<body>
    <div class="header">
        @if($business['logo_data_uri'])
            <img src="{{ $business['logo_data_uri'] }}" alt="Logo" style="height:36px; float:left; margin-right:10px;">
        @endif
        <div class="brand">{{ $business['name'] }} — {{ $title }}</div>
        <div class="meta">{{ $business['address'] }} · Tel: {{ $business['phone'] }} · Generado: {{ $generatedAt }}</div>
    </div>

    @if(!empty($filtersSummary))
        <div class="filters"><strong>Filtros:</strong> {{ implode(' · ', $filtersSummary) }}</div>
    @endif

    <table class="data">
        <thead>
            <tr>
                @foreach($columns as $col)
                    <th>{{ $col }}</th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $row)
                <tr>
                    @foreach($row as $cell)
                        <td>{{ $cell }}</td>
                    @endforeach
                </tr>
            @empty
                <tr>
                    <td colspan="{{ count($columns) }}">Sin registros para exportar.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    @if(!empty($totals))
        <div class="totals">
            @foreach($totals as $label => $val)
                <span style="margin-right: 16px;">{{ $label }}: {{ $val }}</span>
            @endforeach
        </div>
    @endif
</body>
</html>
