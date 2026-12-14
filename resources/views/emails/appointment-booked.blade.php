<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Confirmación de cita — {{ $businessName }}</title>
</head>
<body style="margin:0;padding:24px;background-color:#0e1013;color:#e2e4e9;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background-color:#14171d;border:1px solid #262a34;border-radius:4px;">
        <tr>
            <td style="padding:24px 28px 16px;border-bottom:1px solid #262a34;">
                <p style="margin:0;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#f59e0b;font-weight:bold;">{{ $businessName }}</p>
                <h1 style="margin:8px 0 0;font-size:20px;color:#f9fafb;">
                    {{ $recipientRole === 'barber' ? 'Nueva cita asignada' : 'Tu cita está confirmada' }}
                </h1>
            </td>
        </tr>
        <tr>
            <td style="padding:24px 28px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0e1013;border:1px solid #262a34;border-radius:4px;">
                    <tr>
                        <td style="padding:16px;font-size:14px;line-height:1.7;color:#e2e4e9;">
                            <div><strong>Servicio:</strong> {{ $serviceName }}</div>
                            <div><strong>Barbero:</strong> {{ $barberName }}</div>
                            <div><strong>Fecha y hora:</strong> {{ $dateTimeLabel }}</div>
                            <div><strong>Precio con cita:</strong> ${{ $quotedPrice }} MXN</div>
                            @if($attendeeLabel)
                                <div><strong>Para:</strong> {{ $attendeeLabel }}</div>
                            @endif
                            <div><strong>Dirección:</strong> {{ $address }}</div>
                        </td>
                    </tr>
                </table>

                <p style="margin:16px 0;font-size:13px;line-height:1.5;color:#9ba3af;">
                    Tienes un margen de tolerancia de {{ $toleranceMinutes }} minutos. También adjuntamos el archivo de calendario (.ics).
                </p>

                <div style="margin-top:20px;">
                    <a href="{{ $googleCalendarUrl }}" style="display:inline-block;padding:10px 18px;background-color:#f59e0b;color:#0e1013;text-decoration:none;font-weight:bold;font-size:13px;border-radius:2px;">
                        Agregar a Google Calendar
                    </a>
                </div>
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
