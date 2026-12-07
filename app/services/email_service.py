import html
import logging

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

BREVO_API_URL = "https://api.brevo.com/v3/smtp/email"
BREVO_TIMEOUT = httpx.Timeout(10.0, connect=5.0)
PASSWORD_RESET_SUBJECT = "Restablece tu contraseña — FinTrack"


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


def _is_development_environment() -> bool:
    return (settings.ENVIRONMENT or "").strip().lower() == "development" or bool(
        settings.DEBUG
    )


async def send_email(
    recipient: str,
    subject: str,
    html_content: str,
) -> bool:
    """Envía un correo HTML de forma asíncrona mediante la API REST v3 de Brevo."""
    api_key = (settings.BREVO_API_KEY or "").strip()
    from_email = (settings.EMAIL_FROM or "").strip()

    if not api_key:
        logger.warning(
            "BREVO_API_KEY no está configurada; se omitió el envío externo de correo."
        )
        return False

    if not from_email:
        logger.error(
            "BREVO_API_KEY está configurada pero EMAIL_FROM está vacío."
        )
        return False

    headers = {
        "api-key": api_key,
        "Content-Type": "application/json",
        "Accept": "application/json",
    }

    payload = {
        "sender": {
            "email": from_email,
        },
        "to": [
            {
                "email": recipient,
            }
        ],
        "subject": subject,
        "htmlContent": html_content,
    }

    try:
        async with httpx.AsyncClient(timeout=BREVO_TIMEOUT) as client:
            response = await client.post(
                BREVO_API_URL,
                json=payload,
                headers=headers,
            )
            response.raise_for_status()

        if response.status_code == 201:
            return True

        logger.warning(
            "Brevo respondió con un código HTTP inesperado: %s.",
            response.status_code,
        )
        return False
    except httpx.HTTPStatusError as exc:
        logger.error(
            "Brevo rechazó el envío de correo con código HTTP %s.",
            exc.response.status_code,
        )
        return False
    except httpx.TimeoutException:
        logger.error(
            "Tiempo de espera agotado al conectar con la API de Brevo."
        )
        return False
    except httpx.RequestError as exc:
        logger.error(
            "Error de conexión al comunicarse con la API de Brevo (%s).",
            exc.__class__.__name__,
        )
        return False
    except Exception as exc:
        logger.error(
            "Error inesperado al procesar el envío de correo (%s).",
            exc.__class__.__name__,
        )
        return False


async def send_password_reset_email(to_email: str, reset_link: str) -> bool:
    """Envía el enlace de recuperación mediante Brevo o lo simula en consola en desarrollo."""
    api_key = (settings.BREVO_API_KEY or "").strip()

    if not api_key:
        if _is_development_environment():
            print(f"[SIMULACIÓN] Enlace: {reset_link}")
            return True
        logger.warning(
            "BREVO_API_KEY no está configurada fuera de desarrollo; no se envió el correo."
        )
        return False

    html_content = _build_password_reset_html(reset_link)
    return await send_email(
        recipient=to_email,
        subject=PASSWORD_RESET_SUBJECT,
        html_content=html_content,
    )
