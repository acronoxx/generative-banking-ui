
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from backend.models.customers import Customer
from backend.models.banking_products import BankingProduct
from backend.models.subscriptions import Subscription
from backend.models.cards import Card
from backend.models.users import User

from backend.app.services.audit_logs import create_audit_log
from backend.app.services.advisors import require_assigned_customer


def resolve_customer(
    db: Session,
    user: User,
    customer_id: int | None = None
) -> int:

    if user.role == "customer":
        if user.customer_id is None:
            raise HTTPException(403, "Customer profile missing")

        if customer_id is not None and customer_id != user.customer_id:
            raise HTTPException(403, "Access denied")

        return user.customer_id

    if user.role == "advisor":
        if customer_id is None:
            raise HTTPException(422, "Customer ID required")

        customer = require_assigned_customer(
            db=db,
            user=user,
            customer_id=customer_id
        )
        return customer.id

    raise HTTPException(403, "Access denied")


def create_subscription(
    db: Session,
    user: User,
    product_id: int,
    customer_id: int | None = None
) -> Subscription:

    try:
        target_customer_id = resolve_customer(
            db, user, customer_id
        )

        # Lock customer to serialize subscription operations.
        customer = db.scalar(
            select(Customer)
            .where(Customer.id == target_customer_id)
            .with_for_update()
        )

        if customer is None or customer.status != "active":
            raise HTTPException(
                409, "Customer is not active"
            )

        product = db.get(BankingProduct, product_id)

        if product is None:
            raise HTTPException(
                404, "Banking product not found"
            )

        if product.status != "active":
            raise HTTPException(
                409, "Banking product is not active"
            )

        existing = db.scalar(
            select(Subscription).where(
                Subscription.customer_id == target_customer_id,
                Subscription.product_id == product_id,
                Subscription.status == "active"
            )
        )

        if existing is not None:
            raise HTTPException(
                409,
                "Customer already has an active subscription"
            )

        today = datetime.now(timezone.utc).date()

        subscription = Subscription(
            customer_id=target_customer_id,
            product_id=product_id,
            status="active",
            start_date=today,
            end_date=None
        )

        db.add(subscription)
        db.flush()

        create_audit_log(
            db=db,
            event_type="subscription_created",
            user_id=user.id,
            description=(
                f"Subscription ID: {subscription.id}; "
                f"Customer ID: {target_customer_id}; "
                f"Product ID: {product_id}"
            )
        )

        db.commit()

        return db.scalar(
            select(Subscription)
            .options(joinedload(Subscription.product))
            .where(Subscription.id == subscription.id)
        )

    except Exception:
        db.rollback()
        raise


def cancel_subscription(
    db: Session,
    user: User,
    subscription_id: int,
    customer_id: int | None = None
) -> Subscription:

    try:
        target_customer_id = resolve_customer(
            db, user, customer_id
        )

        # Same customer lock as subscription creation.
        customer = db.scalar(
            select(Customer)
            .where(Customer.id == target_customer_id)
            .with_for_update()
        )

        if customer is None:
            raise HTTPException(404, "Customer not found")

        subscription = db.scalar(
            select(Subscription)
            .where(
                Subscription.id == subscription_id,
                Subscription.customer_id == target_customer_id
            )
            .with_for_update()
        )

        if subscription is None:
            raise HTTPException(
                404, "Subscription not found"
            )

        if subscription.status != "active":
            raise HTTPException(
                409, "Subscription is not active"
            )

        # Prevent cancellation while active cards depend on it.
        active_card = db.scalar(
            select(Card.id)
            .where(
                Card.subscription_id == subscription.id,
                Card.status == "active"
            )
            .limit(1)
        )

        if active_card is not None:
            raise HTTPException(
                409,
                "Subscription has active cards; "
                "resolve them before cancellation"
            )

        subscription.status = "cancelled"
        subscription.end_date = datetime.now(
            timezone.utc
        ).date()

        create_audit_log(
            db=db,
            event_type="subscription_cancelled",
            user_id=user.id,
            description=(
                f"Subscription ID: {subscription.id}; "
                f"Customer ID: {target_customer_id}"
            )
        )

        db.commit()

        return db.scalar(
            select(Subscription)
            .options(joinedload(Subscription.product))
            .where(Subscription.id == subscription_id)
        )

    except Exception:
        db.rollback()
        raise
