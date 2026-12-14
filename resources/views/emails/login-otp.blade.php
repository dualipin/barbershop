<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Código de acceso — Barbería Jadhi</title>
</head>
<body style="margin:0;padding:24px;background-color:#0e1013;color:#e2e4e9;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background-color:#14171d;border:1px solid #262a34;border-radius:4px;">
        <tr>
            <td style="padding:28px 28px 16px;border-bottom:1px solid #262a34;">
                <p style="margin:0;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#f59e0b;font-weight:bold;">Barbería Jadhi</p>
                <h1 style="margin:8px 0 0;font-size:20px;color:#f9fafb;">Tu código de verificación</h1>
            </td>
        </tr>
        <tr>
            <td style="padding:24px 28px;">
                <p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#e2e4e9;">
                    Usa este código de un solo uso para iniciar sesión en tu cuenta de Barbería Jadhi:
                </p>
                <div style="margin:20px 0;padding:16px;background-color:#0e1013;border:1px solid #3d4452;border-radius:4px;text-align:center;">
                    <span style="font-family:monospace;font-size:32px;font-weight:bold;letter-spacing:8px;color:#f59e0b;">{{ $code }}</span>
                </div>
                <p style="margin:0;font-size:13px;line-height:1.5;color:#9ba3af;">
                    Este código vence en {{ $expiresInMinutes }} minutos. Si no solicitaste este acceso, puedes ignorar este mensaje.
                </p>
            </td>
        </tr>
        <tr>
            <td style="padding:16px 28px;border-top:1px solid #262a34;font-size:12px;color:#717b8f;">
                Cd. Pemex, Calle del Cendi · Tel. 9361033091
            </td>
        </tr>
    </table>
</body>
</html>
