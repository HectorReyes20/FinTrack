"""Registro centralizado de modelos ORM de SQLAlchemy.

Importa aquí todos los modelos de la aplicación para garantizar que queden
registrados en `Base.metadata` antes de que Alembic ejecute migraciones.
"""

from app.db.base import Base
from app.models.category import Category
from app.models.password_reset_token import PasswordResetToken
from app.models.transaction import Transaction, TransactionType
from app.models.user import User

__all__ = [
    "Base",
    "User",
    "Category",
    "Transaction",
    "TransactionType",
    "PasswordResetToken",
]


