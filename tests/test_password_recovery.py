from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import re
import threading
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient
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


def test_1_forgot_password_registered_user_simulation_mode(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    """Correo registrado sin RESEND_API_KEY guarda hash (60 min), simula en consola y responde neutral."""
    monkeypatch.setattr(settings, "RESEND_API_KEY", "")
    monkeypatch.setattr(settings, "FRONTEND_URL", "http://localhost:3000")

    user_id = _register_user(client)

    res = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "RECUPERAR@fintrack.com"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body == {"message": NEUTRAL_FORGOT_MESSAGE}
    assert "token" not in body

    captured = capsys.readouterr()
    raw_token = _extract_token_from_stdout(captured.out)
    assert f"[SIMULACIÓN] Enlace: http://localhost:3000/reset-password?token={raw_token}" in captured.out

    # Verifica que en BD solo existe el hash SHA-256 y no el token en texto plano
    token_row = db_session.scalar(
        select(PasswordResetToken).where(PasswordResetToken.user_id == user_id)
    )
    assert token_row is not None
    assert token_row.token_hash == hash_reset_token(raw_token)
    assert token_row.token_hash != raw_token
    assert token_row.used_at is None

    # Expiración cercana a 60 minutos
    expires_at = token_row.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    delta = expires_at - datetime.now(timezone.utc)
    assert timedelta(minutes=58) < delta <= timedelta(minutes=61)


def test_2_forgot_password_replaces_previous_pending_token(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    """Una nueva solicitud invalida inmediatamente el token anterior pendiente del mismo usuario."""
    monkeypatch.setattr(settings, "RESEND_API_KEY", "")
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

    # El primer token ya no debe ser válido
    old_attempt = client.post(
        "/api/v1/auth/reset-password",
        json={"token": first_token, "new_password": "NuevaPassword123!"},
    )
    assert old_attempt.status_code == 400

    # El segundo token sí debe funcionar
    new_attempt = client.post(
        "/api/v1/auth/reset-password",
        json={"token": second_token, "new_password": "NuevaPassword123!"},
    )
    assert new_attempt.status_code == 200


def test_3_forgot_password_unregistered_email_neutral_response(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    """Correo no registrado devuelve la misma respuesta neutral y no crea tokens ni envía correos."""
    monkeypatch.setattr(settings, "RESEND_API_KEY", "")

    res = client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "no.existe@fintrack.com"},
    )
    assert res.status_code == 200
    assert res.json() == {"message": NEUTRAL_FORGOT_MESSAGE}
    assert "[SIMULACIÓN]" not in capsys.readouterr().out

    tokens = db_session.scalars(select(PasswordResetToken)).all()
    assert len(tokens) == 0


def test_4_forgot_password_uses_resend_http_api_with_frontend_url(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Con RESEND_API_KEY configurado envía correo vía Resend HTTP API usando FRONTEND_URL."""
    monkeypatch.setattr(settings, "RESEND_API_KEY", "re_test_mock_key")
    monkeypatch.setattr(settings, "RESEND_FROM_EMAIL", "FinTrack <no-reply@example.com>")
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://fintrack.example.com/")

    _register_user(client, email="produccion@fintrack.com")

    with patch("app.services.email_service.resend.Emails.send") as mock_send:
        mock_send.return_value = {"id": "email_mock_123"}
        res = client.post(
            "/api/v1/auth/forgot-password",
            json={"email": "produccion@fintrack.com"},
        )

    assert res.status_code == 200
    assert res.json() == {"message": NEUTRAL_FORGOT_MESSAGE}
    mock_send.assert_called_once()

    sent_payload = mock_send.call_args.args[0]
    assert sent_payload["from"] == "FinTrack <no-reply@example.com>"
    assert sent_payload["to"] == ["produccion@fintrack.com"]
    assert "https://fintrack.example.com/reset-password?token=" in sent_payload["html"]
    assert "https://fintrack.example.com/reset-password?token=" in sent_payload["text"]


def test_5_forgot_password_resend_error_does_not_leak_internal_details(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Un error de Resend no filtra detalles internos ni credenciales al cliente."""
    monkeypatch.setattr(settings, "RESEND_API_KEY", "re_secret_internal_key_999")
    monkeypatch.setattr(settings, "RESEND_FROM_EMAIL", "FinTrack <no-reply@example.com>")
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://fintrack.example.com")

    _register_user(client, email="error.resend@fintrack.com")

    with patch(
        "app.services.email_service.resend.Emails.send",
        side_effect=RuntimeError("Resend upstream 500: invalid secret re_secret_internal_key_999"),
    ):
        res = client.post(
            "/api/v1/auth/forgot-password",
            json={"email": "error.resend@fintrack.com"},
        )

    assert res.status_code == 200
    assert res.json() == {"message": NEUTRAL_FORGOT_MESSAGE}
    assert "re_secret_internal_key_999" not in res.text
    assert "upstream" not in res.text


def test_6_reset_password_valid_token_updates_hash_and_allows_login(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    """Token válido actualiza la contraseña con Argon2id, marca token usado y permite nuevo login."""
    monkeypatch.setattr(settings, "RESEND_API_KEY", "")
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

    # La contraseña anterior falla y la nueva funciona en /login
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

    # Reutilizar el token ya consumido debe fallar
    reuse_res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_token, "new_password": "OtroPassword789!"},
    )
    assert reuse_res.status_code == 400


def test_7_reset_password_rejects_nonexistent_and_expired_tokens(
    client: TestClient,
    db_session: Session,
) -> None:
    """Rechaza tokens inexistentes y expirados sin modificar la contraseña del usuario."""
    user_id = _register_user(
        client,
        email="expirado.reset@fintrack.com",
        password="OriginalPassword123!",
    )

    # Token inexistente
    missing_res = client.post(
        "/api/v1/auth/reset-password",
        json={
            "token": "token_completamente_inexistente_1234567890",
            "new_password": "NuevaPassword123!",
        },
    )
    assert missing_res.status_code == 400

    # Token expirado (61 minutos atrás)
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

    # Verificar que la contraseña original sigue intacta
    user_in_db = db_session.scalar(select(User).where(User.id == user_id))
    assert user_in_db is not None
    assert verify_password("OriginalPassword123!", user_in_db.hashed_password) is True


def test_8_reset_password_invalid_passwords_return_422(client: TestClient) -> None:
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


def test_9_reset_password_concurrent_requests_prevent_token_reuse(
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


def test_10_forgot_password_rate_limit(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Previene abuso limitando múltiples solicitudes seguidas desde la misma IP."""
    monkeypatch.setattr(settings, "RESEND_API_KEY", "")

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
