from datetime import datetime

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.dependencies.auth import get_current_user
from app.models.transaction import Transaction, TransactionType
from app.models.user import User
from app.schemas.transaction import (
    TransactionCreate,
    TransactionResponse,
    TransactionUpdate,
)
from app.services.transaction_service import (
    create_transaction,
    delete_transaction,
    get_transaction_by_id,
    list_transactions,
    update_transaction,
)

router = APIRouter(tags=["Transactions"])


@router.post(
    "",
    response_model=TransactionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Registrar una nueva transacción (ingreso o gasto)",
)
def create_user_transaction(
    transaction_in: TransactionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Transaction:
    """Registra un ingreso o gasto verificando que la categoría pertenezca al usuario autenticado."""
    return create_transaction(
        db=db,
        transaction_in=transaction_in,
        user_id=current_user.id,
    )


@router.get(
    "",
    response_model=list[TransactionResponse],
    status_code=status.HTTP_200_OK,
    summary="Listar y filtrar transacciones del usuario autenticado",
)
def list_user_transactions(
    type: TransactionType | None = Query(
        default=None,
        description="Filtrar por tipo de movimiento: 'income' o 'expense'",
    ),
    category_id: int | None = Query(
        default=None,
        gt=0,
        description="Filtrar por ID de categoría",
    ),
    start_date: datetime | None = Query(
        default=None,
        description="Fecha/hora inicial del filtro (ISO 8601)",
    ),
    end_date: datetime | None = Query(
        default=None,
        description="Fecha/hora final del filtro (ISO 8601)",
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Transaction]:
    """Devuelve las transacciones del usuario autenticado con soporte de filtros opcionales."""
    return list_transactions(
        db=db,
        user_id=current_user.id,
        transaction_type=type,
        category_id=category_id,
        start_date=start_date,
        end_date=end_date,
    )


@router.get(
    "/{transaction_id}",
    response_model=TransactionResponse,
    status_code=status.HTTP_200_OK,
    summary="Consultar una transacción por ID",
)
def get_user_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Transaction:
    """Devuelve el detalle de una transacción si pertenece al usuario autenticado."""
    return get_transaction_by_id(
        db=db,
        transaction_id=transaction_id,
        user_id=current_user.id,
    )


@router.put(
    "/{transaction_id}",
    response_model=TransactionResponse,
    status_code=status.HTTP_200_OK,
    summary="Actualizar una transacción por ID",
)
def update_user_transaction(
    transaction_id: int,
    transaction_in: TransactionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Transaction:
    """Actualiza una transacción existente verificando propiedad del registro y de la categoría."""
    return update_transaction(
        db=db,
        transaction_id=transaction_id,
        transaction_in=transaction_in,
        user_id=current_user.id,
    )


@router.delete(
    "/{transaction_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar una transacción por ID",
)
def delete_user_transaction(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    """Elimina una transacción perteneciente al usuario autenticado."""
    delete_transaction(
        db=db,
        transaction_id=transaction_id,
        user_id=current_user.id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
