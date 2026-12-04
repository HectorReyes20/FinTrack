from datetime import datetime, timedelta, timezone
import hashlib
import secrets
from typing import Any

from jose import jwt
from pwdlib import PasswordHash

from app.core.config import settings

# Configuración recomendada de Argon2id mediante pwdlib
password_hash = PasswordHash.recommended()

# Variables de configuración JWT desde settings
SECRET_KEY: str = settings.SECRET_KEY
ALGORITHM: str = settings.ALGORITHM
ACCESS_TOKEN_EXPIRE_MINUTES: int = settings.ACCESS_TOKEN_EXPIRE_MINUTES


def get_password_hash(password: str) -> str:
    """Genera un hash seguro de la contraseña utilizando Argon2id."""
    return password_hash.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifica si una contraseña en texto plano coincide con su hash Argon2id."""
    return password_hash.verify(plain_password, hashed_password)


def create_access_token(
    subject: str | int,
    expires_delta: timedelta | None = None,
) -> str:
    """Genera un token JWT firmado con el ID del usuario en 'sub' y fecha de expiración 'exp'."""
    now = datetime.now(timezone.utc)
    if expires_delta is not None:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)

    to_encode: dict[str, Any] = {
        "sub": str(subject),
        "exp": expire,
    }
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decodifica y valida la firma y expiración de un token JWT."""
    return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])


def hash_reset_token(token: str) -> str:
    """Calcula el hash SHA-256 hexadecimal de un token de recuperación."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def generate_password_reset_token() -> tuple[str, str]:
    """Genera un token criptográficamente seguro (256 bits) y su hash SHA-256."""
    raw_token = secrets.token_urlsafe(32)
    return raw_token, hash_reset_token(raw_token)
