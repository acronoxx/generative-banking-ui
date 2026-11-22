
from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.dependencies import get_db, get_current_user
from backend.app.services.analytics import (
    get_expense_summary,
    get_expenses_by_category,
    get_monthly_expenses
)
from backend.app.schemas.analytics import (
    ExpenseSummary,
    CategoryExpense,
    MonthlyExpense
)
from backend.models.users import User


router = APIRouter(
    prefix="/analytics",
    tags=["Analytics"]
)


@router.get(
    "/expenses/summary",
    response_model=ExpenseSummary
)
def expense_summary(
    start_date: date = Query(...),
    end_date: date = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_expense_summary(
        db, current_user, start_date, end_date
    )


@router.get(
    "/expenses/by-category",
    response_model=list[CategoryExpense]
)
def expenses_by_category(
    start_date: date = Query(...),
    end_date: date = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_expenses_by_category(
        db, current_user, start_date, end_date
    )


@router.get(
    "/expenses/monthly",
    response_model=list[MonthlyExpense]
)
def monthly_expenses(
    start_date: date = Query(...),
    end_date: date = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_monthly_expenses(
        db, current_user, start_date, end_date
    )
