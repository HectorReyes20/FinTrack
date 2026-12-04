from datetime import datetime

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.report import ReportSummary
from app.services.report_service import get_summary

router = APIRouter(tags=["Reports"])


@router.get(
    "/summary",
    response_model=ReportSummary,
    status_code=status.HTTP_200_OK,
    summary="Obtener resumen financiero consolidado (Dashboard)",
)
def get_financial_summary(
    start_date: datetime | None = Query(
        default=None,
        description="Fecha/hora inicial opcional para filtrar el reporte (ISO 8601)",
    ),
    end_date: datetime | None = Query(
        default=None,
        description="Fecha/hora final opcional para filtrar el reporte (ISO 8601)",
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ReportSummary:
    """Devuelve el total de ingresos, total de gastos, balance y desglose de gastos por categoría."""
    return get_summary(
        db=db,
        user_id=current_user.id,
        start_date=start_date,
        end_date=end_date,
    )
