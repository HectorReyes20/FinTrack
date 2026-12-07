from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import (
    generate_password_reset_token,
    get_password_hash,
    hash_reset_token,
    verify_password,
)
from app.models.password_reset_token import PasswordResetToken
from app.models.user import User
from app.schemas.user import (
    PasswordChangeRequest,
    ResetPasswordRequest,
    UserCreate,
)
from app.services.email_service import send_password_reset_email

# Hash Argon2id precalculado para mitigar ataques de temporización cuando el correo no existe
_DUMMY_HASH = get_password_hash("dummy_password_for_constant_time_verification")


def register_user(db: Session, user_in: UserCreate) -> User:
    """Registra un nuevo usuario verificando unicidad de email y manejando concurrencia."""
    normalized_email = user_in.email.lower().strip()

    existing_user = db.scalar(select(User).where(User.email == normalized_email))
    if existing_user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El correo electrónico ya está registrado",
        )

    new_user = User(
        email=normalized_email,
        hashed_password=get_password_hash(user_in.password),
        is_active=True,
    )

    db.add(new_user)
    try:
        db.commit()
        db.refresh(new_user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El correo electrónico ya está registrado",
        )

    return new_user


def authenticate_user(db: Session, email: str, password: str) -> User | None:
    """Autentica a un usuario por email y contraseña sin revelar si el correo existe."""
    normalized_email = email.lower().strip()
    user = db.scalar(select(User).where(User.email == normalized_email))

    if user is None:
        verify_password(password, _DUMMY_HASH)
        return None

    if not verify_password(password, user.hashed_password):
        return None

    if not user.is_active:
        return None

    return user


def change_user_password(
    db: Session,
    user: User,
    payload: PasswordChangeRequest,
) -> None:
    """Valida la contraseña actual y actualiza el hash del usuario con Argon2id."""
    if not verify_password(payload.current_password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La contraseña actual es incorrecta",
        )

    if payload.new_password == payload.current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La nueva contraseña debe ser diferente a la actual",
        )

    user.hashed_password = get_password_hash(payload.new_password)
    db.add(user)
    db.commit()
    db.refresh(user)


async def request_password_reset(db: Session, email: str) -> None:
    """Genera un token seguro de recuperación (60 min) y envía o simula el correo."""
    normalized_email = email.lower().strip()
    user = db.scalar(select(User).where(User.email == normalized_email))

    if user is None or not user.is_active:
        return

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(
        minutes=settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES
    )
    raw_token, token_hash = generate_password_reset_token()

    # Invalida cualquier solicitud pendiente anterior del mismo usuario
    db.execute(
        update(PasswordResetToken)
        .where(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        )
        .values(used_at=now)
    )

    reset_record = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=expires_at,
    )
    db.add(reset_record)
    db.commit()

    frontend_base = settings.FRONTEND_URL.rstrip("/")
    reset_link = f"{frontend_base}/reset-password?token={raw_token}"
    await send_password_reset_email(to_email=user.email, reset_link=reset_link)


def reset_user_password(db: Session, payload: ResetPasswordRequest) -> None:
    """Valida el token de forma atómica, actualiza la contraseña con Argon2id e invalida tokens pendientes."""
    token_hash = hash_reset_token(payload.token.strip())
    now = datetime.now(timezone.utc)

    # Consumo atómico del token: impide reutilización bajo solicitudes simultáneas
    claim_result = db.execute(
        update(PasswordResetToken)
        .where(
            PasswordResetToken.token_hash == token_hash,
            PasswordResetToken.used_at.is_(None),
            PasswordResetToken.expires_at > now,
        )
        .values(used_at=now)
    )

    if claim_result.rowcount != 1:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El enlace de recuperación es inválido, ha expirado o ya fue utilizado.",
        )

    token_record = db.scalar(
        select(PasswordResetToken).where(
            PasswordResetToken.token_hash == token_hash
        )
    )
    if token_record is None:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El enlace de recuperación es inválido, ha expirado o ya fue utilizado.",
        )

    user = db.scalar(select(User).where(User.id == token_record.user_id))
    if user is None or not user.is_active:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El enlace de recuperación es inválido, ha expirado o ya fue utilizado.",
        )

    try:
        user.hashed_password = get_password_hash(payload.new_password)
        db.add(user)

        # Invalida cualquier otra solicitud pendiente del mismo usuario
        db.execute(
            update(PasswordResetToken)
            .where(
                PasswordResetToken.user_id == user.id,
                PasswordResetToken.used_at.is_(None),
            )
            .values(used_at=now)
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
