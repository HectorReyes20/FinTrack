from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserCreate(BaseModel):
    """Esquema de entrada para el registro de un nuevo usuario."""

    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

    model_config = ConfigDict(extra="forbid")


class UserLogin(BaseModel):
    """Esquema de entrada para el inicio de sesión de un usuario."""

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)

    model_config = ConfigDict(extra="forbid")


class UserResponse(BaseModel):
    """Esquema de respuesta pública de usuario (nunca expone hashed_password)."""

    id: int
    email: EmailStr
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PasswordChangeRequest(BaseModel):
    """Esquema de entrada para actualizar la contraseña del usuario autenticado."""

    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)

    model_config = ConfigDict(extra="forbid")


class ForgotPasswordRequest(BaseModel):
    """Esquema de entrada para solicitar un enlace de recuperación de contraseña."""

    email: EmailStr

    model_config = ConfigDict(extra="forbid")


class ResetPasswordRequest(BaseModel):
    """Esquema de entrada para restablecer la contraseña mediante un token de recuperación."""

    token: str = Field(..., min_length=16, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)

    model_config = ConfigDict(extra="forbid")


class MessageResponse(BaseModel):
    """Respuesta estándar de confirmación."""

    message: str
