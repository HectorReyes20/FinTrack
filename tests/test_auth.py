from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import create_access_token, verify_password
from app.models.user import User


def test_1_register_user_success(client: TestClient, db_session: Session) -> None:
    """1. Registro exitoso y almacenamiento de hash Argon2id."""
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "nuevo.usuario@fintrack.com",
            "password": "PasswordSegura123!",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["id"] == 1
    assert data["email"] == "nuevo.usuario@fintrack.com"
    assert data["is_active"] is True
    assert "created_at" in data
    assert "hashed_password" not in data
    assert "password" not in data

    # Verificar que en la base de datos se almacenó como Argon2id
    user_in_db = db_session.scalar(
        select(User).where(User.email == "nuevo.usuario@fintrack.com")
    )
    assert user_in_db is not None
    assert user_in_db.hashed_password.startswith("$argon2id$")
    assert verify_password("PasswordSegura123!", user_in_db.hashed_password) is True


def test_2_register_duplicate_email(client: TestClient) -> None:
    """2. Registro con correo duplicado devuelve conflicto HTTP 409."""
    payload = {
        "email": "duplicado@fintrack.com",
        "password": "PasswordSegura123!",
    }
    first_res = client.post("/api/v1/auth/register", json=payload)
    assert first_res.status_code == 201

    # Intentar registrar nuevamente (incluso con mayúsculas distintas)
    second_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "DUPLICADO@fintrack.com",
            "password": "OtraPassword456!",
        },
    )
    assert second_res.status_code == 409
    assert second_res.json()["detail"] == "El correo electrónico ya está registrado"


def test_3_register_short_password_and_forbidden_fields(client: TestClient) -> None:
    """3. Registro con contraseña corta (<8 caracteres) o campos prohibidos es rechazado con HTTP 422."""
    short_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "corto@fintrack.com",
            "password": "1234567",
        },
    )
    assert short_res.status_code == 422

    # Verificar que no se permita inyectar id, hashed_password o is_active
    forbidden_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "intruso@fintrack.com",
            "password": "PasswordSegura123!",
            "is_active": False,
            "id": 999,
        },
    )
    assert forbidden_res.status_code == 422


def test_4_login_success(client: TestClient) -> None:
    """4. Inicio de sesión correcto devuelve access_token y token_type bearer."""
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "login@fintrack.com",
            "password": "PasswordSegura123!",
        },
    )

    # Prueba con JSON (UserLogin)
    res_json = client.post(
        "/api/v1/auth/login",
        json={
            "email": "login@fintrack.com",
            "password": "PasswordSegura123!",
        },
    )
    assert res_json.status_code == 200
    body = res_json.json()
    assert "access_token" in body
    assert isinstance(body["access_token"], str) and len(body["access_token"]) > 20
    assert body["token_type"] == "bearer"

    # Prueba con form-data OAuth2 (compatible con el botón Authorize de Swagger UI)
    res_form = client.post(
        "/api/v1/auth/login",
        data={
            "username": "login@fintrack.com",
            "password": "PasswordSegura123!",
        },
    )
    assert res_form.status_code == 200
    assert res_form.json()["token_type"] == "bearer"


def test_5_login_wrong_password(client: TestClient) -> None:
    """5. Inicio de sesión con contraseña incorrecta devuelve HTTP 401."""
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "usuario@fintrack.com",
            "password": "PasswordCorrecta123!",
        },
    )

    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "usuario@fintrack.com",
            "password": "PasswordIncorrecta999!",
        },
    )
    assert response.status_code == 401
    assert response.headers.get("WWW-Authenticate") == "Bearer"
    assert response.json()["detail"] == "Credenciales incorrectas"


def test_6_login_nonexistent_email(client: TestClient) -> None:
    """6. Inicio de sesión con correo inexistente devuelve HTTP 401 con el mismo mensaje."""
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "noexiste@fintrack.com",
            "password": "CualquierPassword123!",
        },
    )
    assert response.status_code == 401
    assert response.headers.get("WWW-Authenticate") == "Bearer"
    assert response.json()["detail"] == "Credenciales incorrectas"


def test_7_access_me_without_token(client: TestClient) -> None:
    """7. Acceso a /me sin token devuelve HTTP 401."""
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401
    assert response.headers.get("WWW-Authenticate") == "Bearer"


def test_8_access_me_with_invalid_token(client: TestClient) -> None:
    """8. Acceso a /me con token inválido o manipulado devuelve HTTP 401."""
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer token.invalido.manipulado"},
    )
    assert response.status_code == 401
    assert response.headers.get("WWW-Authenticate") == "Bearer"


def test_9_access_me_with_expired_token(client: TestClient) -> None:
    """9. Acceso a /me con token expirado devuelve HTTP 401."""
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "expirado@fintrack.com",
            "password": "PasswordSegura123!",
        },
    )
    user_id = reg.json()["id"]

    expired_token = create_access_token(
        subject=user_id,
        expires_delta=timedelta(minutes=-5),
    )

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert response.status_code == 401
    assert response.headers.get("WWW-Authenticate") == "Bearer"


def test_10_access_me_with_valid_token(client: TestClient) -> None:
    """10. Acceso a /me con token válido devuelve HTTP 200 y los datos públicos del usuario."""
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "activo@fintrack.com",
            "password": "PasswordSegura123!",
        },
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={
            "email": "activo@fintrack.com",
            "password": "PasswordSegura123!",
        },
    )
    token = login_res.json()["access_token"]

    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_res.status_code == 200
    data = me_res.json()
    assert data["email"] == "activo@fintrack.com"
    assert data["is_active"] is True
    assert "id" in data
    assert "created_at" in data


def test_11_inactive_user_cannot_access_protected_routes(
    client: TestClient,
    db_session: Session,
) -> None:
    """11. Usuario inactivo no puede acceder a rutas protegidas ni iniciar sesión."""
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "inactivo@fintrack.com",
            "password": "PasswordSegura123!",
        },
    )
    user_id = reg_res.json()["id"]

    # Emitir token antes de desactivar al usuario
    token = create_access_token(subject=user_id)

    # Desactivar usuario en la base de datos de pruebas
    user = db_session.scalar(select(User).where(User.id == user_id))
    assert user is not None
    user.is_active = False
    db_session.commit()

    # Intentar acceder a /me con el token válido pero usuario inactivo
    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_res.status_code == 401
    assert me_res.headers.get("WWW-Authenticate") == "Bearer"

    # Intentar iniciar sesión estando inactivo
    login_res = client.post(
        "/api/v1/auth/login",
        json={
            "email": "inactivo@fintrack.com",
            "password": "PasswordSegura123!",
        },
    )
    assert login_res.status_code == 401


def test_12_responses_never_expose_hashed_password(client: TestClient) -> None:
    """12. Ninguna respuesta de registro o perfil expone hashed_password ni password."""
    reg_res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "privacidad@fintrack.com",
            "password": "PasswordSegura123!",
        },
    )
    assert reg_res.status_code == 201
    reg_body = reg_res.json()
    assert "hashed_password" not in reg_body
    assert "password" not in reg_body
    assert set(reg_body.keys()) == {"id", "email", "is_active", "created_at"}

    login_res = client.post(
        "/api/v1/auth/login",
        json={
            "email": "privacidad@fintrack.com",
            "password": "PasswordSegura123!",
        },
    )
    token = login_res.json()["access_token"]

    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_res.status_code == 200
    me_body = me_res.json()
    assert "hashed_password" not in me_body
    assert "password" not in me_body
    assert set(me_body.keys()) == {"id", "email", "is_active", "created_at"}


def test_13_change_password_success_and_argon2id_hash(
    client: TestClient,
    db_session: Session,
) -> None:
    """13. Cambio de contraseña exitoso valida actual, guarda nuevo hash Argon2id y permite iniciar sesión."""
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "cambio.clave@fintrack.com",
            "password": "PasswordInicial123!",
        },
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={
            "email": "cambio.clave@fintrack.com",
            "password": "PasswordInicial123!",
        },
    )
    token = login_res.json()["access_token"]

    change_res = client.put(
        "/api/v1/auth/password",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "current_password": "PasswordInicial123!",
            "new_password": "NuevaPassword456!",
        },
    )
    assert change_res.status_code == 200
    assert change_res.json()["message"] == "Contraseña actualizada correctamente"

    user_in_db = db_session.scalar(
        select(User).where(User.email == "cambio.clave@fintrack.com")
    )
    assert user_in_db is not None
    assert user_in_db.hashed_password.startswith("$argon2id$")
    assert verify_password("NuevaPassword456!", user_in_db.hashed_password) is True
    assert verify_password("PasswordInicial123!", user_in_db.hashed_password) is False

    # La contraseña anterior ya no autentica y la nueva sí
    old_login = client.post(
        "/api/v1/auth/login",
        json={
            "email": "cambio.clave@fintrack.com",
            "password": "PasswordInicial123!",
        },
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/v1/auth/login",
        json={
            "email": "cambio.clave@fintrack.com",
            "password": "NuevaPassword456!",
        },
    )
    assert new_login.status_code == 200


def test_14_change_password_validation_and_auth_errors(client: TestClient) -> None:
    """14. Cambio de contraseña rechaza contraseña actual incorrecta, repetida, corta o sin token."""
    # Sin autenticación -> 401
    unauth_res = client.put(
        "/api/v1/auth/password",
        json={
            "current_password": "PasswordInicial123!",
            "new_password": "NuevaPassword456!",
        },
    )
    assert unauth_res.status_code == 401

    client.post(
        "/api/v1/auth/register",
        json={
            "email": "errores.clave@fintrack.com",
            "password": "PasswordInicial123!",
        },
    )
    token = client.post(
        "/api/v1/auth/login",
        json={
            "email": "errores.clave@fintrack.com",
            "password": "PasswordInicial123!",
        },
    ).json()["access_token"]

    # Contraseña actual incorrecta -> 400
    wrong_res = client.put(
        "/api/v1/auth/password",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "current_password": "PasswordIncorrecta999!",
            "new_password": "NuevaPassword456!",
        },
    )
    assert wrong_res.status_code == 400
    assert wrong_res.json()["detail"] == "La contraseña actual es incorrecta"

    # Nueva contraseña idéntica a la actual -> 400
    same_res = client.put(
        "/api/v1/auth/password",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "current_password": "PasswordInicial123!",
            "new_password": "PasswordInicial123!",
        },
    )
    assert same_res.status_code == 400

    # Nueva contraseña menor a 8 caracteres -> 422
    short_res = client.put(
        "/api/v1/auth/password",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "current_password": "PasswordInicial123!",
            "new_password": "short",
        },
    )
    assert short_res.status_code == 422
