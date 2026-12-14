<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Aviso sobre tus reservas — {{ $businessName }}</title>
</head>
<body style="margin:0;padding:24px;background-color:#0e1013;color:#e2e4e9;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background-color:#14171d;border:1px solid #262a34;border-radius:4px;">
        <tr>
            <td style="padding:24px 28px 16px;border-bottom:1px solid #262a34;">
                <p style="margin:0;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#f59e0b;font-weight:bold;">{{ $businessName }}</p>
                <h1 style="margin:8px 0 0;font-size:20px;color:#f9fafb;">Reservas en línea pausadas temporalmente</h1>
            </td>
        </tr>
        <tr>
            <td style="padding:24px 28px;">
                <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#e2e4e9;">
                    Hola {{ $clientName }}, {{ $reason }}
                </p>

                @if(count($noShowDates) > 0)
                    <p style="margin:0 0 8px;font-size:13px;font-weight:bold;color:#f9fafb;">Fechas de las inasistencias registradas:</p>
                    <ul style="margin:0 0 16px;padding-left:20px;font-size:13px;color:#9ba3af;line-height:1.6;">
                        @foreach($noShowDates as $dateLabel)
                            <li>{{ $dateLabel }}</li>
                        @endforeach
                    </ul>
                @endif

                <p style="margin:0 0 18px;font-size:13px;line-height:1.6;color:#9ba3af;">
                    Sigues siendo bienvenido directamente en la barbería por orden de llegada (sin cita). Si deseas solicitar la reactivación de tus reservas en línea, escríbenos por WhatsApp.
                </p>

                <a href="{{ $whatsappUrl }}" style="display:inline-block;padding:10px 18px;background-color:#f59e0b;color:#0e1013;text-decoration:none;font-weight:bold;font-size:13px;border-radius:2px;">
                    Solicitar reactivación por WhatsApp
                </a>
            </td>
        </tr>
        <tr>
            <td style="padding:14px 28px;border-top:1px solid #262a34;font-size:12px;color:#717b8f;">
                {{ $address }} · Tel. {{ $businessPhone }}
            </td>
        </tr>
    </table>
</body>
</html>
