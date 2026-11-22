
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.accounts import Account
from backend.models.users import User


def get_customer_accounts(db: Session, user: User):
    if user.role != "customer" or user.customer_id is None:
        raise HTTPException(
            status_code=403,
            detail="Only customers can access their accounts"
        )

    stmt = select(Account).where(
        Account.customer_id == user.customer_id
    )

    return db.scalars(stmt).all()
