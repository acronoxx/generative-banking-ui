
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from backend.models.accounts import Account
from backend.models.transactions import BankTransaction
from backend.models.categories import Category
from backend.models.users import User


def check_customer(user: User):
    if user.role != "customer" or user.customer_id is None:
        raise HTTPException(
            status_code=403,
            detail="Only customers can access analytics"
        )


def expense_filters(user: User, start_date: date, end_date: date):
    if start_date > end_date:
        raise HTTPException(
            status_code=422,
            detail="start_date must be before end_date"
        )

    start = datetime.combine(
        start_date, time.min, tzinfo=timezone.utc
    )

    end = datetime.combine(
        end_date + timedelta(days=1),
        time.min,
        tzinfo=timezone.utc
    )

    expense_types = [
        "card_payment",
        "direct_debit",
        "bank_fee",
    ]

    return (
        Account.customer_id == user.customer_id,
        BankTransaction.type.in_(expense_types),
        BankTransaction.status == "completed",
        BankTransaction.transaction_date >= start,
        BankTransaction.transaction_date < end,
        BankTransaction.currency == "EUR",
    )

def get_expense_summary(
    db: Session, user: User, start_date: date, end_date: date
):
    check_customer(user)
    filters = expense_filters(user, start_date, end_date)

    stmt = (
        select(
            func.coalesce(
                func.sum(BankTransaction.amount), 0
            ),
            func.count(BankTransaction.id)
        )
        .join(Account, BankTransaction.account_id == Account.id)
        .where(*filters)
    )

    total, count = db.execute(stmt).one()

    return {
        "total_expenses": total,
        "transaction_count": count,
        "currency": "EUR"
    }


def get_expenses_by_category(
    db: Session, user: User, start_date: date, end_date: date
):
    check_customer(user)
    filters = expense_filters(user, start_date, end_date)

    stmt = (
        select(
            Category.id,
            func.coalesce(
                Category.name, "Uncategorized"
            ),
            func.sum(BankTransaction.amount),
            func.count(BankTransaction.id)
        )
        .select_from(BankTransaction)
        .join(Account, BankTransaction.account_id == Account.id)
        .outerjoin(
            Category,
            BankTransaction.category_id == Category.id
        )
        .where(*filters)
        .group_by(Category.id, Category.name)
        .order_by(func.sum(BankTransaction.amount).desc())
    )

    return [
        {
            "category_id": category_id,
            "category_name": category_name,
            "total": total,
            "transaction_count": count
        }
        for category_id, category_name, total, count
        in db.execute(stmt).all()
    ]


def get_monthly_expenses(
    db: Session, user: User, start_date: date, end_date: date
):
    check_customer(user)
    filters = expense_filters(user, start_date, end_date)

    month = func.date_trunc(
        "month", BankTransaction.transaction_date
    )

    stmt = (
        select(
            month.label("month"),
            func.sum(BankTransaction.amount),
            func.count(BankTransaction.id)
        )
        .join(Account, BankTransaction.account_id == Account.id)
        .where(*filters)
        .group_by(month)
        .order_by(month)
    )

    return [
        {
            "month": month_date.strftime("%Y-%m"),
            "total": total,
            "transaction_count": count
        }
        for month_date, total, count in db.execute(stmt).all()
    ]
