<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Califica tu visita — {{ $businessName }}</title>
</head>
<body style="margin:0;padding:24px;background-color:#0e1013;color:#e2e4e9;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background-color:#14171d;border:1px solid #262a34;border-radius:4px;">
        <tr>
            <td style="padding:24px 28px 16px;border-bottom:1px solid #262a34;">
                <p style="margin:0;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#f59e0b;font-weight:bold;">{{ $businessName }}</p>
                <h1 style="margin:8px 0 0;font-size:20px;color:#f9fafb;">¡Hola {{ $clientName }}! Califica tu visita en un toque</h1>
            </td>
        </tr>
        <tr>
            <td style="padding:24px 28px;">
                <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#e2e4e9;">
                    ¿Cómo te fue con <strong>{{ $serviceName }}</strong> atendido por <strong>{{ $barberName }}</strong>? Toca una estrella para calificar:
                </p>
                <div style="margin:20px 0;">
                    @foreach([1, 2, 3, 4, 5] as $stars)
                        <a href="{{ $baseUrl }}&rating={{ $stars }}" style="display:inline-block;margin:0 4px 6px 0;padding:10px 14px;background-color:#1a1e26;border:1px solid #f59e0b;color:#f59e0b;text-decoration:none;font-weight:bold;font-size:14px;border-radius:2px;">
                            {{ $stars }} ★
                        </a>
                    @endforeach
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
