from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.transaction import Transaction
from app.schemas.category import CategoryCreate, CategoryUpdate


def create_category(
    db: Session,
    category_in: CategoryCreate,
    user_id: int,
) -> Category:
    """Crea una nueva categoría personal para el usuario autenticado evitando duplicados."""
    normalized_name = category_in.name.strip()

    existing = db.scalar(
        select(Category).where(
            Category.user_id == user_id,
            func.lower(Category.name) == normalized_name.lower(),
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una categoría con ese nombre para este usuario",
        )

    category = Category(
        name=normalized_name,
        user_id=user_id,
    )
    db.add(category)
    try:
        db.commit()
        db.refresh(category)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo crear la categoría por conflicto de integridad",
        )

    return category


def list_categories(db: Session, user_id: int) -> list[Category]:
    """Lista todas las categorías pertenecientes al usuario autenticado."""
    stmt = (
        select(Category)
        .where(Category.user_id == user_id)
        .order_by(Category.id.asc())
    )
    return list(db.scalars(stmt).all())


def get_category_by_id(
    db: Session,
    category_id: int,
    user_id: int,
) -> Category:
    """Obtiene una categoría por ID verificando que pertenezca al usuario autenticado."""
    category = db.scalar(
        select(Category).where(
            Category.id == category_id,
            Category.user_id == user_id,
        )
    )
    if category is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Categoría no encontrada",
        )
    return category


def update_category(
    db: Session,
    category_id: int,
    category_in: CategoryUpdate,
    user_id: int,
) -> Category:
    """Actualiza el nombre de una categoría del usuario autenticado evitando duplicados."""
    category = get_category_by_id(db=db, category_id=category_id, user_id=user_id)
    normalized_name = category_in.name.strip()

    duplicate = db.scalar(
        select(Category).where(
            Category.user_id == user_id,
            func.lower(Category.name) == normalized_name.lower(),
            Category.id != category_id,
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una categoría con ese nombre para este usuario",
        )

    category.name = normalized_name
    try:
        db.commit()
        db.refresh(category)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo actualizar la categoría por conflicto de integridad",
        )

    return category


def delete_category(
    db: Session,
    category_id: int,
    user_id: int,
) -> None:
    """Elimina una categoría si pertenece al usuario y no tiene transacciones asociadas."""
    category = get_category_by_id(db=db, category_id=category_id, user_id=user_id)

    has_transactions = db.scalar(
        select(Transaction.id)
        .where(Transaction.category_id == category.id)
        .limit(1)
    )
    if has_transactions is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se puede eliminar la categoría porque tiene transacciones asociadas",
        )

    db.delete(category)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se puede eliminar la categoría porque tiene transacciones asociadas",
        )
