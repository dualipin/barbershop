<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>Prueba SMTP — {{ $businessName }}</title>
</head>
<body style="margin:0;padding:24px;background-color:#0e1013;color:#e2e4e9;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background-color:#14171d;border:1px solid #262a34;border-radius:4px;">
        <tr>
            <td style="padding:28px 28px 16px;border-bottom:1px solid #262a34;">
                <p style="margin:0;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#f59e0b;font-weight:bold;">{{ $businessName }}</p>
                <h1 style="margin:8px 0 0;font-size:20px;color:#f9fafb;">Conexión SMTP verificada</h1>
            </td>
        </tr>
        <tr>
            <td style="padding:24px 28px;">
                <p style="margin:0 0 12px;font-size:15px;line-height:1.5;color:#e2e4e9;">
                    Este es un correo de prueba enviado desde el panel de configuración de <strong>{{ $businessName }}</strong>.
                </p>
                <p style="margin:0;font-size:13px;line-height:1.5;color:#9ba3af;">
                    Tu cuenta de Gmail SMTP está lista para enviar códigos OTP de acceso y avisos transaccionales a clientes y barberos.
                </p>
            </td>
        </tr>
    </table>
</body>
</html>
