from pydantic import BaseModel


class Token(BaseModel):
    """Esquema de respuesta para el token de acceso JWT."""

    access_token: str
    token_type: str = "bearer"


class TokenPayload(BaseModel):
    """Esquema del payload contenido dentro del JWT."""

    sub: str | None = None
    exp: int | None = None
