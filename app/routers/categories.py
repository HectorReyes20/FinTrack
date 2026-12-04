from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.dependencies.auth import get_current_user
from app.models.category import Category
from app.models.user import User
from app.schemas.category import CategoryCreate, CategoryResponse, CategoryUpdate
from app.services.category_service import (
    create_category,
    delete_category,
    get_category_by_id,
    list_categories,
    update_category,
)

router = APIRouter(tags=["Categories"])


@router.post(
    "",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Crear una nueva categoría",
)
def create_user_category(
    category_in: CategoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Category:
    """Crea una categoría asociada exclusivamente al usuario autenticado."""
    return create_category(
        db=db,
        category_in=category_in,
        user_id=current_user.id,
    )


@router.get(
    "",
    response_model=list[CategoryResponse],
    status_code=status.HTTP_200_OK,
    summary="Listar categorías del usuario autenticado",
)
def list_user_categories(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Category]:
    """Devuelve todas las categorías pertenecientes al usuario autenticado."""
    return list_categories(db=db, user_id=current_user.id)


@router.get(
    "/{category_id}",
    response_model=CategoryResponse,
    status_code=status.HTTP_200_OK,
    summary="Consultar una categoría por ID",
)
def get_user_category(
    category_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Category:
    """Devuelve una categoría específica si pertenece al usuario autenticado."""
    return get_category_by_id(
        db=db,
        category_id=category_id,
        user_id=current_user.id,
    )


@router.put(
    "/{category_id}",
    response_model=CategoryResponse,
    status_code=status.HTTP_200_OK,
    summary="Actualizar una categoría por ID",
)
def update_user_category(
    category_id: int,
    category_in: CategoryUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Category:
    """Actualiza el nombre de una categoría perteneciente al usuario autenticado."""
    return update_category(
        db=db,
        category_id=category_id,
        category_in=category_in,
        user_id=current_user.id,
    )


@router.delete(
    "/{category_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Eliminar una categoría por ID",
)
def delete_user_category(
    category_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    """Elimina una categoría del usuario autenticado si no posee transacciones asociadas."""
    delete_category(
        db=db,
        category_id=category_id,
        user_id=current_user.id,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
