from pydantic import BaseModel, ConfigDict, Field, field_validator


class CategoryBase(BaseModel):
    """Esquema base con validación del nombre de la categoría."""

    name: str = Field(..., min_length=1, max_length=100)

    @field_validator("name")
    @classmethod
    def validate_and_clean_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("El nombre de la categoría no puede estar vacío")
        return cleaned


class CategoryCreate(CategoryBase):
    """Esquema de entrada para crear una categoría (no permite enviar user_id ni id)."""

    model_config = ConfigDict(extra="forbid")


class CategoryUpdate(CategoryBase):
    """Esquema de entrada para actualizar una categoría."""

    model_config = ConfigDict(extra="forbid")


class CategoryResponse(BaseModel):
    """Esquema de respuesta de una categoría."""

    id: int
    name: str
    user_id: int

    model_config = ConfigDict(from_attributes=True)
