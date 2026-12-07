import asyncio
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import logging
import re
import threading
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient
import httpx
import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.core.security import (
    generate_password_reset_token,
    hash_reset_token,
    verify_password,
)
from app.db.base import Base
from app.models.password_reset_token import PasswordResetToken
from app.models.user import User
from app.schemas.user import ResetPasswordRequest
from app.services.auth_service import reset_user_password
from app.services.email_service import (
    BREVO_API_URL,
    PASSWORD_RESET_SUBJECT,
    send_password_reset_email,
)

NEUTRAL_FORGOT_MESSAGE = "Si el correo está registrado, recibirás un enlace."


def _register_user(
    client: TestClient,
    email: str = "recuperar@fintrack.com",
    password: str = "PasswordInicial123!",
) -> int:
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password},
    )
    assert res.status_code == 201
    return res.json()["id"]


def _extract_token_from_stdout(stdout: str) -> str:
    match = re.search(
        r"\[SIMULACIÓN\] Enlace: https?://[^\s]+/reset-password\?token=([^\s]+)",
        stdout,
    )
    assert match is not None, f"No se encontró enlace simulado en stdout: {stdout!r}"
    return match.group(1)


def _make_async_client_mock(post_side_effect=None, post_return_value=None):
    mock_post = AsyncMock(
        side_effect=post_side_effect,
        return_value=post_return_value,
    )
    mock_client_instance = MagicMock()
    mock_client_instance.post = mock_post

    mock_client_cm = MagicMock()
    mock_client_cm.__aenter__ = AsyncMock(return_value=mock_client_instance)
    mock_client_cm.__aexit__ = AsyncMock(return_value=None)
    return mock_client_cm, mock_post


def test_1_forgot_password_registered_user_simulation_mode(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    """Sin BREVO_API_KEY en desarrollo guarda hash (60 min), simula en consola y no llama APIs externas."""
    monkeypatch.setattr(settings, "BREVO_API_KEY", "")
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")
    monkeypatch.setattr(settings, "FRONTEND_URL", "http://localhost:3000")

    user_id = _register_user(client)

    with patch("app.services.email_service.httpx.AsyncClient") as mock_http_cls:
        res = client.post(
            "/api/v1/auth/forgot-password",
            json={"email": "RECUPERAR@fintrack.com"},
        )
        mock_http_cls.assert_not_called()

    assert res.status_code == 200
    body = res.json()
    assert body == {"message": NEUTRAL_FORGOT_MESSAGE}
    assert "token" not in body

    captured = capsys.readouterr()
    raw_token = _extract_token_from_stdout(captured.out)
    assert (
        f"[SIMULACIÓN] Enlace: http://localhost:3000/reset-password?token={raw_token}"
        in captured.out
    )

    token_row = db_session.scalar(
        select(PasswordResetToken).where(PasswordResetToken.user_id == user_id)
    )
    assert token_row is not None
    assert token_row.token_hash == hash_reset_token(raw_token)
    assert token_row.token_hash != raw_token
    assert token_row.used_at is None

    expires_at = token_row.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    delta = expires_at - datetime.now(timezone.utc)
    assert timedelta(minutes=58) < delta <= timedelta(minutes=61)


def test_2_forgot_password_does_not_print_link_outside_development(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Fuera de desarrollo y sin BREVO_API_KEY no imprime el enlace ni realiza llamadas externas."""
    monkeypatch.setattr(settings, "BREVO_API_KEY", "")
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "DEBUG", False)
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://fintrack.example.com")

    _register_user(client, email="prod.sin.key@fintrack.com")

    with caplog.at_level(logging.WARNING, logger="app.services.email_service"):
        with patch("app.services.email_service.httpx.AsyncClient") as mock_http_cls:
            res = client.post(
                "/api/v1/auth/forgot-password",
                json={"email": "prod.sin.key@fintrack.com"},
            )
            mock_http_cls.assert_not_called()

    assert res.status_code == 200
    assert res.json() == {"message": NEUTRAL_FORGOT_MESSAGE}
    assert "[SIMULACIÓN]" not in capsys.readouterr().out
    assert "reset-password?token=" not in caplog.text


def test_3_forgot_password_replaces_previous_pending_token(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    """Una nueva solicitud invalida inmediatamente el token anterior pendiente del mismo usuario."""
    monkeypatch.setattr(settings, "BREVO_API_KEY", "")
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")
    monkeypatch.setattr(settings, "FRONTEND_URL", "http://localhost:3000")

    _register_user(client, email="doble@fintrack.com")

    res1 = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "doble@fintrack.com"},
    )
    assert res1.status_code == 200
    first_token = _extract_token_from_stdout(capsys.readouterr().out)

    res2 = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "doble@fintrack.com"},
    )
    assert res2.status_code == 200
    second_token = _extract_token_from_stdout(capsys.readouterr().out)
    assert first_token != second_token

    old_attempt = client.post(
        "/api/v1/auth/reset-password",
        json={"token": first_token, "new_password": "NuevaPassword123!"},
    )
    assert old_attempt.status_code == 400

    new_attempt = client.post(
        "/api/v1/auth/reset-password",
        json={"token": second_token, "new_password": "NuevaPassword123!"},
    )
    assert new_attempt.status_code == 200


def test_4_forgot_password_unregistered_email_neutral_response(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    """Correo no registrado devuelve la misma respuesta neutral y no crea tokens ni envía correos."""
    monkeypatch.setattr(settings, "BREVO_API_KEY", "")
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")

    res = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "no.existe@fintrack.com"},
    )
    assert res.status_code == 200
    assert res.json() == {"message": NEUTRAL_FORGOT_MESSAGE}
    assert "[SIMULACIÓN]" not in capsys.readouterr().out

    tokens = db_session.scalars(select(PasswordResetToken)).all()
    assert len(tokens) == 0


def test_5_brevo_http_201_success_verifies_sender_recipient_subject_and_html(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Con BREVO_API_KEY envía POST asíncrono a Brevo v3 (HTTP 201) con payload y headers correctos."""
    monkeypatch.setattr(settings, "BREVO_API_KEY", "xkeysib-mock-valid-key")
    monkeypatch.setattr(settings, "EMAIL_FROM", "verificado@ejemplo.com")
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://fintrack.example.com/")

    _register_user(client, email="produccion@fintrack.com")

    mock_response = httpx.Response(
        status_code=201,
        request=httpx.Request("POST", BREVO_API_URL),
        json={"messageId": "<mock-brevo-id@example.com>"},
    )
    mock_client_cm, mock_post = _make_async_client_mock(
        post_return_value=mock_response
    )

    with patch(
        "app.services.email_service.httpx.AsyncClient",
        return_value=mock_client_cm,
    ) as mock_client_cls:
        res = client.post(
            "/api/v1/auth/forgot-password",
            json={"email": "produccion@fintrack.com"},
        )

    assert res.status_code == 200
    assert res.json() == {"message": NEUTRAL_FORGOT_MESSAGE}
    mock_client_cls.assert_called_once()
    mock_post.assert_awaited_once()

    call_args, call_kwargs = mock_post.call_args
    assert call_args[0] == BREVO_API_URL
    assert call_kwargs["headers"] == {
        "api-key": "xkeysib-mock-valid-key",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }

    sent_payload = call_kwargs["json"]
    assert sent_payload["sender"] == {"email": "verificado@ejemplo.com"}
    assert sent_payload["to"] == [{"email": "produccion@fintrack.com"}]
    assert sent_payload["subject"] == PASSWORD_RESET_SUBJECT
    assert "htmlContent" in sent_payload
    assert (
        "https://fintrack.example.com/reset-password?token="
        in sent_payload["htmlContent"]
    )
    assert "Restablecer contraseña" in sent_payload["htmlContent"]


@pytest.mark.parametrize("status_code", [400, 401, 500])
def test_6_brevo_http_errors_handled_without_exposing_credentials_or_links(
    status_code: int,
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Errores HTTP 400/401/500 de Brevo retornan False, respuesta neutral y logs sin secretos."""
    secret_key = f"xkeysib-super-secret-{status_code}"
    monkeypatch.setattr(settings, "BREVO_API_KEY", secret_key)
    monkeypatch.setattr(settings, "EMAIL_FROM", "verificado@ejemplo.com")
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://fintrack.example.com")

    email = f"error.{status_code}@fintrack.com"
    _register_user(client, email=email)

    mock_response = httpx.Response(
        status_code=status_code,
        request=httpx.Request("POST", BREVO_API_URL),
        text=f"Upstream error {status_code} for {secret_key}",
    )
    mock_client_cm, _ = _make_async_client_mock(post_return_value=mock_response)

    with caplog.at_level(logging.ERROR, logger="app.services.email_service"):
        with patch(
            "app.services.email_service.httpx.AsyncClient",
            return_value=mock_client_cm,
        ):
            direct_result = asyncio.run(
                send_password_reset_email(
                    to_email=email,
                    reset_link="https://fintrack.example.com/reset-password?token=secret_tok_abc",
                )
            )
            res = client.post(
                "/api/v1/auth/forgot-password",
                json={"email": email},
            )

    assert direct_result is False
    assert res.status_code == 200
    assert res.json() == {"message": NEUTRAL_FORGOT_MESSAGE}
    assert secret_key not in res.text
    assert secret_key not in caplog.text
    assert "secret_tok_abc" not in caplog.text
    assert "reset-password?token=" not in caplog.text
    assert str(status_code) in caplog.text


def test_7_brevo_timeout_handled_cleanly_without_credential_leak(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Timeout hacia Brevo se controla sin romper el flujo ni filtrar credenciales."""
    secret_key = "xkeysib-timeout-secret-777"
    monkeypatch.setattr(settings, "BREVO_API_KEY", secret_key)
    monkeypatch.setattr(settings, "EMAIL_FROM", "verificado@ejemplo.com")
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://fintrack.example.com")

    _register_user(client, email="timeout@fintrack.com")

    mock_client_cm, _ = _make_async_client_mock(
        post_side_effect=httpx.ReadTimeout(
            f"Read timeout with api-key {secret_key}"
        )
    )

    with caplog.at_level(logging.ERROR, logger="app.services.email_service"):
        with patch(
            "app.services.email_service.httpx.AsyncClient",
            return_value=mock_client_cm,
        ):
            direct_result = asyncio.run(
                send_password_reset_email(
                    to_email="timeout@fintrack.com",
                    reset_link="https://fintrack.example.com/reset-password?token=timeout_tok_xyz",
                )
            )
            res = client.post(
                "/api/v1/auth/forgot-password",
                json={"email": "timeout@fintrack.com"},
            )

    assert direct_result is False
    assert res.status_code == 200
    assert res.json() == {"message": NEUTRAL_FORGOT_MESSAGE}
    assert secret_key not in res.text
    assert secret_key not in caplog.text
    assert "timeout_tok_xyz" not in caplog.text
    assert "reset-password?token=" not in caplog.text
    assert "Tiempo de espera agotado" in caplog.text


def test_8_brevo_connection_error_handled_cleanly_without_credential_leak(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Error de conexión hacia Brevo se controla limpiamente sin exponer secretos en logs."""
    secret_key = "xkeysib-connect-secret-888"
    monkeypatch.setattr(settings, "BREVO_API_KEY", secret_key)
    monkeypatch.setattr(settings, "EMAIL_FROM", "verificado@ejemplo.com")
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://fintrack.example.com")

    _register_user(client, email="conn.error@fintrack.com")

    mock_client_cm, _ = _make_async_client_mock(
        post_side_effect=httpx.ConnectError(
            f"DNS failure while sending with {secret_key}"
        )
    )

    with caplog.at_level(logging.ERROR, logger="app.services.email_service"):
        with patch(
            "app.services.email_service.httpx.AsyncClient",
            return_value=mock_client_cm,
        ):
            direct_result = asyncio.run(
                send_password_reset_email(
                    to_email="conn.error@fintrack.com",
                    reset_link="https://fintrack.example.com/reset-password?token=conn_tok_xyz",
                )
            )
            res = client.post(
                "/api/v1/auth/forgot-password",
                json={"email": "conn.error@fintrack.com"},
            )

    assert direct_result is False
    assert res.status_code == 200
    assert res.json() == {"message": NEUTRAL_FORGOT_MESSAGE}
    assert secret_key not in res.text
    assert secret_key not in caplog.text
    assert "conn_tok_xyz" not in caplog.text
    assert "reset-password?token=" not in caplog.text
    assert "Error de conexión" in caplog.text


def test_9_reset_password_valid_token_updates_hash_and_allows_login(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    """Token válido actualiza la contraseña con Argon2id, marca token usado y permite nuevo login."""
    monkeypatch.setattr(settings, "BREVO_API_KEY", "")
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")
    _register_user(client, email="valido@fintrack.com", password="OldPassword123!")

    client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "valido@fintrack.com"},
    )
    raw_token = _extract_token_from_stdout(capsys.readouterr().out)

    reset_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_token, "new_password": "NewSecurePassword456!"},
    )
    assert reset_res.status_code == 200
    assert reset_res.json() == {"message": "Contraseña actualizada correctamente."}

    user_in_db = db_session.scalar(
        select(User).where(User.email == "valido@fintrack.com")
    )
    assert user_in_db is not None
    assert user_in_db.hashed_password.startswith("$argon2id$")
    assert verify_password("NewSecurePassword456!", user_in_db.hashed_password) is True
    assert verify_password("OldPassword123!", user_in_db.hashed_password) is False

    old_login = client.post(
        "/api/v1/auth/login",
        json={"email": "valido@fintrack.com", "password": "OldPassword123!"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "valido@fintrack.com", "password": "NewSecurePassword456!"},
    )
    assert new_login.status_code == 200

    reuse_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_token, "new_password": "OtroPassword789!"},
    )
    assert reuse_res.status_code == 400


def test_10_reset_password_rejects_nonexistent_and_expired_tokens(
    client: TestClient,
    db_session: Session,
) -> None:
    """Rechaza tokens inexistentes y expirados sin modificar la contraseña del usuario."""
    user_id = _register_user(
        client,
        email="expirado.reset@fintrack.com",
        password="OriginalPassword123!",
    )

    missing_res = client.post(
        "/api/v1/auth/reset-password",
        json={
            "token": "token_completamente_inexistente_1234567890",
            "new_password": "NuevaPassword123!",
        },
    )
    assert missing_res.status_code == 400

    raw_expired, expired_hash = generate_password_reset_token()
    db_session.add(
        PasswordResetToken(
            user_id=user_id,
            token_hash=expired_hash,
            expires_at=datetime.now(timezone.utc) - timedelta(minutes=1),
        )
    )
    db_session.commit()

    expired_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_expired, "new_password": "NuevaPassword123!"},
    )
    assert expired_res.status_code == 400

    user_in_db = db_session.scalar(select(User).where(User.id == user_id))
    assert user_in_db is not None
    assert verify_password("OriginalPassword123!", user_in_db.hashed_password) is True


def test_11_reset_password_invalid_passwords_return_422(client: TestClient) -> None:
    """Contraseñas inválidas (<8 chars o campos extra) devuelven error de validación 422."""
    short_res = client.post(
        "/api/v1/auth/reset-password",
        json={
            "token": "token_con_longitud_valida_123456",
            "new_password": "1234567",
        },
    )
    assert short_res.status_code == 422

    extra_field_res = client.post(
        "/api/v1/auth/reset-password",
        json={
            "token": "token_con_longitud_valida_123456",
            "new_password": "PasswordValida123!",
            "is_active": False,
        },
    )
    assert extra_field_res.status_code == 422


def test_12_reset_password_concurrent_requests_prevent_token_reuse(
    tmp_path,
) -> None:
    """Dos solicitudes simultáneas con el mismo token: exactamente una triunfa y la otra falla."""
    db_file = tmp_path / "concurrent_reset.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False, "timeout": 15},
    )
    SessionFactory = sessionmaker(bind=engine, autocommit=False, autoflush=False)
    Base.metadata.create_all(bind=engine)

    raw_token, token_hash = generate_password_reset_token()
    with SessionFactory() as setup_db:
        from app.core.security import get_password_hash

        user = User(
            email="concurrente@fintrack.com",
            hashed_password=get_password_hash("PasswordInicial123!"),
            is_active=True,
        )
        setup_db.add(user)
        setup_db.flush()
        setup_db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=token_hash,
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=60),
            )
        )
        setup_db.commit()

    barrier = threading.Barrier(2)

    def attempt_reset(new_pwd: str) -> str:
        with SessionFactory() as thread_db:
            barrier.wait()
            try:
                reset_user_password(
                    db=thread_db,
                    payload=ResetPasswordRequest(
                        token=raw_token,
                        new_password=new_pwd,
                    ),
                )
                return "success"
            except Exception as exc:
                status_code = getattr(exc, "status_code", None)
                return f"error:{status_code}"

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(attempt_reset, "PasswordGanadora123!")
        f2 = pool.submit(attempt_reset, "PasswordPerdedora456!")
        outcomes = [f1.result(), f2.result()]

    engine.dispose()

    assert outcomes.count("success") == 1
    assert outcomes.count("error:400") == 1


def test_13_forgot_password_rate_limit(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Previene abuso limitando múltiples solicitudes seguidas desde la misma IP."""
    monkeypatch.setattr(settings, "BREVO_API_KEY", "")
    monkeypatch.setattr(settings, "ENVIRONMENT", "development")

    for i in range(5):
        res = client.post(
            "/api/v1/auth/forgot-password",
            json={"email": f"user{i}@fintrack.com"},
        )
        assert res.status_code == 200

    blocked = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "user6@fintrack.com"},
    )
    assert blocked.status_code == 429
