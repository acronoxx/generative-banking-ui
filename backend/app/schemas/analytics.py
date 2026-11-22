
from decimal import Decimal
from pydantic import BaseModel


class ExpenseSummary(BaseModel):
    total_expenses: Decimal
    transaction_count: int
    currency: str


class CategoryExpense(BaseModel):
    category_id: int | None
    category_name: str
    total: Decimal
    transaction_count: int


class MonthlyExpense(BaseModel):
    month: str
    total: Decimal
    transaction_count: int
