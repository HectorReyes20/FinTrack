from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.transaction import TransactionType


def _normalize_amount(value: Any) -> Decimal:
    """Convierte y valida un importe monetario como Decimal positivo con máximo 2 decimales."""
    if isinstance(value, bool) or value is None:
        raise ValueError("El monto debe ser un valor numérico válido")
    if isinstance(value, float):
        value = str(value)
    try:
        dec = Decimal(value)
    except (InvalidOperation, ValueError, TypeError) as exc:
        raise ValueError("El monto debe ser un valor decimal válido") from exc

    if not dec.is_finite():
        raise ValueError("El monto debe ser un número finito")
    if dec <= Decimal("0"):
        raise ValueError("El monto debe ser estrictamente mayor que cero")

    exponent = dec.as_tuple().exponent
    if isinstance(exponent, int) and exponent < -2:
        raise ValueError("El monto no puede tener más de 2 decimales")

    quantized = dec.quantize(Decimal("0.01"))
    if quantized > Decimal("9999999999.99"):
        raise ValueError("El monto excede el límite máximo permitido (9999999999.99)")

    return quantized


def _normalize_datetime_utc(value: datetime) -> datetime:
    """Normaliza cualquier fecha/hora a UTC con zona horaria explícita."""
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _normalize_description(value: str | None) -> str | None:
    """Limpia espacios en blanco de la descripción y convierte cadenas vacías en None."""
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned if cleaned else None


class TransactionCreate(BaseModel):
    """Esquema de entrada para registrar una nueva transacción (ingreso o gasto)."""

    amount: Decimal
    type: TransactionType
    description: str | None = Field(default=None, max_length=255)
    date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    category_id: int = Field(..., gt=0)

    model_config = ConfigDict(extra="forbid")

    @field_validator("amount", mode="before")
    @classmethod
    def validate_amount(cls, value: Any) -> Decimal:
        return _normalize_amount(value)

    @field_validator("date")
    @classmethod
    def validate_date(cls, value: datetime) -> datetime:
        return _normalize_datetime_utc(value)

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str | None) -> str | None:
        return _normalize_description(value)


class TransactionUpdate(BaseModel):
    """Esquema de entrada para actualizar una transacción existente."""

    amount: Decimal | None = None
    type: TransactionType | None = None
    description: str | None = Field(default=None, max_length=255)
    date: datetime | None = None
    category_id: int | None = Field(default=None, gt=0)

    model_config = ConfigDict(extra="forbid")

    @field_validator("amount", mode="before")
    @classmethod
    def validate_amount(cls, value: Any) -> Decimal | None:
        if value is None:
            raise ValueError("El monto no puede ser nulo")
        return _normalize_amount(value)

    @field_validator("type", mode="before")
    @classmethod
    def validate_type_not_none(cls, value: Any) -> Any:
        if value is None:
            raise ValueError("El tipo de transacción no puede ser nulo")
        return value

    @field_validator("date", mode="before")
    @classmethod
    def validate_date_not_none(cls, value: Any) -> Any:
        if value is None:
            raise ValueError("La fecha no puede ser nula")
        return value

    @field_validator("date")
    @classmethod
    def validate_date(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        return _normalize_datetime_utc(value)

    @field_validator("category_id", mode="before")
    @classmethod
    def validate_category_not_none(cls, value: Any) -> Any:
        if value is None:
            raise ValueError("El ID de categoría no puede ser nulo")
        return value

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str | None) -> str | None:
        return _normalize_description(value)

    @model_validator(mode="after")
    def check_at_least_one_field(self) -> "TransactionUpdate":
        if not self.model_fields_set:
            raise ValueError("Debe proporcionar al menos un campo para actualizar")
        return self


class TransactionResponse(BaseModel):
    """Esquema de respuesta de una transacción financiera."""

    id: int
    amount: Decimal
    type: TransactionType
    description: str | None
    date: datetime
    category_id: int
    user_id: int

    model_config = ConfigDict(from_attributes=True)
