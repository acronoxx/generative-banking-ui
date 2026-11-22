
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.accounts import Account
from backend.models.transactions import BankTransaction
from backend.models.users import User


def get_account_transactions(
    db: Session,
    user: User,
    account_id: int
):
    if user.role != "customer" or user.customer_id is None:
        raise HTTPException(
            status_code=403,
            detail="Only customers can access transactions"
        )

    account = db.scalar(
        select(Account).where(
            Account.id == account_id,
            Account.customer_id == user.customer_id
        )
    )

    if account is None:
        raise HTTPException(
            status_code=404,
            detail="Account not found"
        )

    stmt = (
        select(BankTransaction)
        .where(BankTransaction.account_id == account_id)
        .order_by(
            BankTransaction.transaction_date.desc(),
            BankTransaction.id.desc()
        )
    )

    return db.scalars(stmt).all()


def get_transaction_by_id(
    db: Session,
    user: User,
    transaction_id: int
):
    if user.role != "customer" or user.customer_id is None:
        raise HTTPException(
            status_code=403,
            detail="Only customers can access transactions"
        )

    stmt = (
        select(BankTransaction)
        .join(
            Account,
            BankTransaction.account_id == Account.id
        )
        .where(
            BankTransaction.id == transaction_id,
            Account.customer_id == user.customer_id
        )
    )

    transaction = db.scalar(stmt)

    if transaction is None:
        raise HTTPException(
            status_code=404,
            detail="Transaction not found"
        )

    return transaction
