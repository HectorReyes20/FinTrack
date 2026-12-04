from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.transaction import Transaction, TransactionType
from app.schemas.transaction import TransactionCreate, TransactionUpdate


def _ensure_utc(dt: datetime) -> datetime:
    """Garantiza que una fecha de filtro tenga zona horaria UTC para comparaciones consistentes."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _validate_user_category(db: Session, category_id: int, user_id: int) -> Category:
    """Verifica que la categoría exista y pertenezca al usuario autenticado."""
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


def create_transaction(
    db: Session,
    transaction_in: TransactionCreate,
    user_id: int,
) -> Transaction:
    """Registra una transacción (ingreso o gasto) asociada al usuario autenticado."""
    _validate_user_category(
        db=db,
        category_id=transaction_in.category_id,
        user_id=user_id,
    )

    transaction = Transaction(
        amount=transaction_in.amount,
        type=transaction_in.type,
        description=transaction_in.description,
        date=transaction_in.date,
        category_id=transaction_in.category_id,
        user_id=user_id,
    )
    db.add(transaction)
    try:
        db.commit()
        db.refresh(transaction)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo registrar la transacción por conflicto de integridad",
        )

    return transaction


def list_transactions(
    db: Session,
    user_id: int,
    transaction_type: TransactionType | None = None,
    category_id: int | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
) -> list[Transaction]:
    """Lista las transacciones del usuario autenticado aplicando filtros opcionales."""
    norm_start = _ensure_utc(start_date) if start_date is not None else None
    norm_end = _ensure_utc(end_date) if end_date is not None else None

    if norm_start is not None and norm_end is not None and norm_start > norm_end:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="La fecha inicial no puede ser posterior a la fecha final",
        )

    stmt = select(Transaction).where(Transaction.user_id == user_id)

    if transaction_type is not None:
        stmt = stmt.where(Transaction.type == transaction_type)

    if category_id is not None:
        stmt = stmt.where(Transaction.category_id == category_id)

    if norm_start is not None:
        stmt = stmt.where(Transaction.date >= norm_start)

    if norm_end is not None:
        stmt = stmt.where(Transaction.date <= norm_end)

    stmt = stmt.order_by(Transaction.date.desc(), Transaction.id.desc())
    return list(db.scalars(stmt).all())


def get_transaction_by_id(
    db: Session,
    transaction_id: int,
    user_id: int,
) -> Transaction:
    """Obtiene una transacción por ID verificando que pertenezca al usuario autenticado."""
    transaction = db.scalar(
        select(Transaction).where(
            Transaction.id == transaction_id,
            Transaction.user_id == user_id,
        )
    )
    if transaction is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Transacción no encontrada",
        )
    return transaction


def update_transaction(
    db: Session,
    transaction_id: int,
    transaction_in: TransactionUpdate,
    user_id: int,
) -> Transaction:
    """Actualiza una transacción existente del usuario autenticado."""
    transaction = get_transaction_by_id(
        db=db,
        transaction_id=transaction_id,
        user_id=user_id,
    )

    update_data = transaction_in.model_dump(exclude_unset=True)

    if "category_id" in update_data:
        _validate_user_category(
            db=db,
            category_id=update_data["category_id"],
            user_id=user_id,
        )

    for field, value in update_data.items():
        setattr(transaction, field, value)

    try:
        db.commit()
        db.refresh(transaction)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo actualizar la transacción por conflicto de integridad",
        )

    return transaction


def delete_transaction(
    db: Session,
    transaction_id: int,
    user_id: int,
) -> None:
    """Elimina una transacción perteneciente al usuario autenticado."""
    transaction = get_transaction_by_id(
        db=db,
        transaction_id=transaction_id,
        user_id=user_id,
    )
    db.delete(transaction)
    db.commit()
