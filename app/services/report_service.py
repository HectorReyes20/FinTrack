from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.category import Category
from app.models.transaction import Transaction, TransactionType
from app.schemas.report import CategoryBreakdown, ReportSummary

ZERO_DECIMAL = Decimal("0.00")


def _ensure_utc(dt: datetime) -> datetime:
    """Garantiza que una fecha de filtro tenga zona horaria UTC para comparaciones consistentes."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _to_decimal_2dp(value: Any) -> Decimal:
    """Convierte un resultado de agregación a Decimal con precisión exacta de 2 decimales."""
    if value is None:
        return ZERO_DECIMAL
    if isinstance(value, Decimal):
        return value.quantize(Decimal("0.01"))
    return Decimal(str(value)).quantize(Decimal("0.01"))


def _get_category_breakdown(
    db: Session,
    base_filters: list[Any],
    user_id: int,
    transaction_type: TransactionType,
) -> list[CategoryBreakdown]:
    """Agrupa los montos de transacciones por categoría para el tipo indicado, ordenados de mayor a menor."""
    total_amount_col = func.coalesce(
        func.sum(Transaction.amount),
        ZERO_DECIMAL,
    ).label("total_amount")

    breakdown_stmt = (
        select(
            Category.name.label("category_name"),
            total_amount_col,
        )
        .join(Category, Transaction.category_id == Category.id)
        .where(
            *base_filters,
            Category.user_id == user_id,
            Transaction.type == transaction_type,
        )
        .group_by(Category.id, Category.name)
        .order_by(total_amount_col.desc(), Category.name.asc())
    )

    rows = db.execute(breakdown_stmt).all()
    return [
        CategoryBreakdown(
            category_name=row.category_name,
            total_amount=_to_decimal_2dp(row.total_amount),
        )
        for row in rows
    ]


def get_summary(
    db: Session,
    user_id: int,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
) -> ReportSummary:
    """Calcula el resumen financiero consolidado del usuario mediante agregaciones SQL."""
    norm_start = _ensure_utc(start_date) if start_date is not None else None
    norm_end = _ensure_utc(end_date) if end_date is not None else None

    if norm_start is not None and norm_end is not None and norm_start > norm_end:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="La fecha inicial no puede ser posterior a la fecha final",
        )

    base_filters = [Transaction.user_id == user_id]
    if norm_start is not None:
        base_filters.append(Transaction.date >= norm_start)
    if norm_end is not None:
        base_filters.append(Transaction.date <= norm_end)

    # 1. Total de ingresos (income)
    income_stmt = select(
        func.coalesce(func.sum(Transaction.amount), ZERO_DECIMAL)
    ).where(
        *base_filters,
        Transaction.type == TransactionType.INCOME,
    )
    raw_income = db.scalar(income_stmt)
    total_income = _to_decimal_2dp(raw_income)

    # 2. Total de gastos (expense)
    expense_stmt = select(
        func.coalesce(func.sum(Transaction.amount), ZERO_DECIMAL)
    ).where(
        *base_filters,
        Transaction.type == TransactionType.EXPENSE,
    )
    raw_expense = db.scalar(expense_stmt)
    total_expense = _to_decimal_2dp(raw_expense)

    # 3. Balance actual
    balance = (total_income - total_expense).quantize(Decimal("0.01"))

    # 4. Desglose de gastos por categoría (solo expense)
    expenses_by_category = _get_category_breakdown(
        db=db,
        base_filters=base_filters,
        user_id=user_id,
        transaction_type=TransactionType.EXPENSE,
    )

    # 5. Desglose de ingresos por categoría (solo income)
    incomes_by_category = _get_category_breakdown(
        db=db,
        base_filters=base_filters,
        user_id=user_id,
        transaction_type=TransactionType.INCOME,
    )

    return ReportSummary(
        total_income=total_income,
        total_expense=total_expense,
        balance=balance,
        expenses_by_category=expenses_by_category,
        incomes_by_category=incomes_by_category,
    )
