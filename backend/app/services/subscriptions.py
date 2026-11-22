
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from backend.models.subscriptions import Subscription
from backend.models.users import User


def check_customer(user: User):
    if user.role != "customer" or user.customer_id is None:
        raise HTTPException(
            status_code=403,
            detail="Only customers can access subscriptions"
        )


def get_customer_subscriptions(
    db: Session,
    user: User,
    subscription_status: str | None = None,
    limit: int = 50,
    offset: int = 0
):
    check_customer(user)

    stmt = (
        select(Subscription)
        .options(joinedload(Subscription.product))
        .where(Subscription.customer_id == user.customer_id)
    )

    if subscription_status is not None:
        stmt = stmt.where(
            Subscription.status == subscription_status
        )

    stmt = (
        stmt.order_by(Subscription.id)
        .offset(offset)
        .limit(limit)
    )

    return db.scalars(stmt).all()


def get_customer_subscription_by_id(
    db: Session,
    user: User,
    subscription_id: int
):
    check_customer(user)

    stmt = (
        select(Subscription)
        .options(joinedload(Subscription.product))
        .where(
            Subscription.id == subscription_id,
            Subscription.customer_id == user.customer_id
        )
    )

    subscription = db.scalar(stmt)

    if subscription is None:
        raise HTTPException(
            status_code=404,
            detail="Subscription not found"
        )

    return subscription
