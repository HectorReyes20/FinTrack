import html
import logging

import resend

from app.core.config import settings

logger = logging.getLogger(__name__)


def _build_password_reset_html(reset_link: str) -> str:
    safe_link = html.escape(reset_link, quote=True)
    return f"""<!DOCTYPE html>
<html lang="es">
  <body style="margin:0;padding:24px;background-color:#080B11;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F1F5F9;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background-color:#0F141F;border:1px solid #1E293B;border-radius:16px;padding:32px;">
      <tr>
        <td>
          <p style="margin:0 0 8px;font-size:18px;font-weight:700;color:#F1F5F9;">FinTrack</p>
          <h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#FFFFFF;">Restablece tu contraseña</h1>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#CBD5E1;">
            Recibimos una solicitud para restablecer la contraseña de tu cuenta en FinTrack.
            Haz clic en el siguiente botón para crear una nueva contraseña:
          </p>
          <p style="margin:0 0 24px;">
            <a href="{safe_link}" style="display:inline-block;padding:12px 24px;background-color:#0F766E;color:#FFFFFF;text-decoration:none;border-radius:10px;font-size:14px;font-weight:600;">
              Restablecer contraseña
            </a>
          </p>
          <p style="margin:0 0 12px;font-size:12px;line-height:1.5;color:#94A3B8;">
            Este enlace expirará en 60 minutos y solo puede utilizarse una vez. Si no solicitaste este cambio, puedes ignorar este mensaje de forma segura.
          </p>
          <p style="margin:0;font-size:11px;line-height:1.5;color:#64748B;word-break:break-all;">
            Si el botón no funciona, copia y pega este enlace en tu navegador:<br/>{safe_link}
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>"""


def send_password_reset_email(to_email: str, reset_link: str) -> bool:
    """Envía el enlace de recuperación vía API HTTP de Resend o lo simula en consola local."""
    api_key = (settings.RESEND_API_KEY or "").strip()

    if not api_key:
        print(f"[SIMULACIÓN] Enlace: {reset_link}")
        return True

    from_email = (settings.RESEND_FROM_EMAIL or "").strip()
    if not from_email:
        logger.error(
            "RESEND_API_KEY está configurado pero RESEND_FROM_EMAIL está vacío."
        )
        return False

    try:
        resend.api_key = api_key
        resend.Emails.send(
            {
                "from": from_email,
                "to": [to_email],
                "subject": "Restablece tu contraseña — FinTrack",
                "html": _build_password_reset_html(reset_link),
                "text": (
                    "Recibimos una solicitud para restablecer tu contraseña en FinTrack.\n\n"
                    f"Abre el siguiente enlace (válido por 60 minutos): {reset_link}\n\n"
                    "Si no solicitaste este cambio, ignora este correo."
                ),
            }
        )
        return True
    except Exception:
        logger.exception(
            "Fallo al enviar el correo de recuperación de contraseña mediante Resend."
        )
        return False
