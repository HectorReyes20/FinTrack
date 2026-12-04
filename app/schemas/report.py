from decimal import Decimal
from typing import List

from pydantic import BaseModel, ConfigDict, field_validator


def _quantize_two_decimals(value: Decimal) -> Decimal:
    """Asegura que el valor Decimal esté cuantizado exactamente a dos decimales."""
    if not isinstance(value, Decimal):
        value = Decimal(str(value))
    return value.quantize(Decimal("0.01"))


class CategoryBreakdown(BaseModel):
    """Desglose de montos acumulados para una categoría específica."""

    category_name: str
    total_amount: Decimal

    model_config = ConfigDict(from_attributes=True)

    @field_validator("total_amount", mode="after")
    @classmethod
    def format_total_amount(cls, value: Decimal) -> Decimal:
        return _quantize_two_decimals(value)


class ReportSummary(BaseModel):
    """Resumen financiero consolidado del usuario autenticado."""

    total_income: Decimal
    total_expense: Decimal
    balance: Decimal
    expenses_by_category: List[CategoryBreakdown]
    incomes_by_category: List[CategoryBreakdown]

    model_config = ConfigDict(from_attributes=True)

    @field_validator("total_income", "total_expense", "balance", mode="after")
    @classmethod
    def format_decimal_totals(cls, value: Decimal) -> Decimal:
        return _quantize_two_decimals(value)
