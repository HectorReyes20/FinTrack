from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.rate_limit import get_client_ip, rate_limiter
from app.core.security import create_access_token
from app.db.session import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.token import Token
from app.schemas.user import (
    ForgotPasswordRequest,
    MessageResponse,
    PasswordChangeRequest,
    ResetPasswordRequest,
    UserCreate,
    UserLogin,
    UserResponse,
)
from app.services.auth_service import (
    authenticate_user,
    change_user_password,
    register_user,
    request_password_reset,
    reset_user_password,
)

router = APIRouter(tags=["Authentication"])


async def _extract_login_credentials(request: Request) -> UserLogin:
    """Soporta credenciales de inicio de sesión tanto en JSON (UserLogin) como en formulario OAuth2 (Swagger UI)."""
    content_type = request.headers.get("content-type", "")
    try:
        if (
            "application/x-www-form-urlencoded" in content_type
            or "multipart/form-data" in content_type
        ):
            form = await request.form()
            payload = {
                "email": form.get("username") or form.get("email"),
                "password": form.get("password"),
            }
        else:
            payload = await request.json()
            if not isinstance(payload, dict):
                raise ValueError("El cuerpo de la petición debe ser un objeto JSON")
        return UserLogin.model_validate(payload)
    except ValidationError as exc:
        raise RequestValidationError(exc.errors())
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Formato de credenciales inválido",
        )


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Registrar un nuevo usuario",
)
def register(
    user_in: UserCreate,
    db: Session = Depends(get_db),
) -> User:
    """Registra un usuario nuevo con contraseña hasheada mediante Argon2id."""
    return register_user(db=db, user_in=user_in)


@router.post(
    "/login",
    response_model=Token,
    status_code=status.HTTP_200_OK,
    summary="Iniciar sesión y obtener token JWT",
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                "application/json": {
                    "schema": UserLogin.model_json_schema(),
                },
                "application/x-www-form-urlencoded": {
                    "schema": {
                        "type": "object",
                        "required": ["username", "password"],
                        "properties": {
                            "username": {
                                "type": "string",
                                "format": "email",
                                "title": "Email (username)",
                            },
                            "password": {
                                "type": "string",
                                "format": "password",
                                "title": "Password",
                            },
                        },
                    },
                },
            },
        }
    },
)
def login(
    credentials: UserLogin = Depends(_extract_login_credentials),
    db: Session = Depends(get_db),
) -> Token:
    """Autentica las credenciales del usuario y devuelve un token de acceso JWT."""
    user = authenticate_user(
        db=db,
        email=credentials.email,
        password=credentials.password,
    )
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales incorrectas",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(subject=user.id)
    return Token(access_token=access_token, token_type="bearer")


@router.get(
    "/me",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Obtener perfil del usuario autenticado",
)
def get_me(
    current_user: User = Depends(get_current_user),
) -> User:
    """Devuelve la información pública del usuario actualmente autenticado."""
    return current_user


@router.put(
    "/password",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Cambiar la contraseña del usuario autenticado",
)
def update_password(
    payload: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Valida la contraseña actual y almacena la nueva contraseña hasheada con Argon2id."""
    change_user_password(db=db, user=current_user, payload=payload)
    return MessageResponse(message="Contraseña actualizada correctamente")


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Solicitar enlace de recuperación de contraseña",
)
async def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Inicia la recuperación de contraseña devolviendo siempre una respuesta neutral."""
    client_ip = get_client_ip(request)
    normalized_email = payload.email.lower().strip()

    rate_limiter.check(f"forgot-password:ip:{client_ip}", max_requests=5, window_seconds=900)
    rate_limiter.check(
        f"forgot-password:email:{normalized_email}",
        max_requests=5,
        window_seconds=900,
    )

    await request_password_reset(db=db, email=normalized_email)
    return MessageResponse(
        message="Si el correo está registrado, recibirás un enlace."
    )


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Restablecer contraseña mediante token de recuperación",
)
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Valida el token de recuperación de un solo uso y actualiza la contraseña con Argon2id."""
    client_ip = get_client_ip(request)
    rate_limiter.check(f"reset-password:ip:{client_ip}", max_requests=10, window_seconds=900)

    reset_user_password(db=db, payload=payload)
    return MessageResponse(message="Contraseña actualizada correctamente.")
