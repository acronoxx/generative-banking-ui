
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.cards import Card
from backend.models.accounts import Account
from backend.models.customers import Customer
from backend.models.advisors import Advisor
from backend.models.users import User

from backend.app.schemas.card_updates import (
    CardStatusUpdate,
    CardLimitsUpdate
)
from backend.app.services.audit_logs import create_audit_log


def get_authorized_card(
    db: Session,
    user: User,
    card_id: int
) -> Card:

    stmt = (
        select(Card)
        .join(Account, Card.account_id == Account.id)
        .join(Customer, Account.customer_id == Customer.id)
        .where(Card.id == card_id)
        .with_for_update(of=Card)
    )

    if user.role == "customer":
        if user.customer_id is None:
            raise HTTPException(403, "Customer profile missing")

        stmt = stmt.where(Customer.id == user.customer_id)

    elif user.role == "advisor":
        if user.advisor_id is None:
            raise HTTPException(403, "Advisor profile missing")

        advisor = db.get(Advisor, user.advisor_id)

        if advisor is None or advisor.status != "active":
            raise HTTPException(403, "Advisor is not active")

        stmt = stmt.where(Customer.advisor_id == advisor.id)

    else:
        raise HTTPException(403, "Access denied")

    card = db.scalar(stmt)

    if card is None:
        raise HTTPException(404, "Card not found")

    return card


def update_card_status(
    db: Session,
    user: User,
    card_id: int,
    payload: CardStatusUpdate
) -> Card:

    try:
        card = get_authorized_card(db, user, card_id)

        if card.status not in ("active", "blocked"):
            raise HTTPException(
                409,
                "This card cannot be blocked or unblocked"
            )

        if card.status != payload.status:
            card.status = payload.status

            create_audit_log(
                db=db,
                event_type="card_status_updated",
                user_id=user.id,
                description=(
                    f"Card ID: {card_id}; "
                    f"New status: {payload.status}"
                )
            )

        db.commit()
        db.refresh(card)
        return card

    except Exception:
        db.rollback()
        raise


def update_card_limits(
    db: Session,
    user: User,
    card_id: int,
    payload: CardLimitsUpdate
) -> Card:

    try:
        card = get_authorized_card(db, user, card_id)

        if card.status != "active":
            raise HTTPException(
                409,
                "Card must be active to modify limits"
            )

        updates = payload.model_dump(exclude_unset=True)

        if not updates:
            raise HTTPException(422, "No fields provided")

        if any(value is None for value in updates.values()):
            raise HTTPException(
                422,
                "Card limits cannot be null"
            )

        new_daily = updates.get(
            "daily_payment_limit",
            card.daily_payment_limit
        )

        new_monthly = updates.get(
            "monthly_payment_limit",
            card.monthly_payment_limit
        )

        if new_daily > new_monthly:
            raise HTTPException(
                422,
                "Daily payment limit cannot exceed monthly limit"
            )

        changed_fields = []

        for field, value in updates.items():
            if getattr(card, field) != value:
                setattr(card, field, value)
                changed_fields.append(field)

        if changed_fields:
            create_audit_log(
                db=db,
                event_type="card_limits_updated",
                user_id=user.id,
                description=(
                    f"Card ID: {card_id}; "
                    f"Fields: {', '.join(changed_fields)}"
                )
            )

        db.commit()
        db.refresh(card)
        return card

    except Exception:
        db.rollback()
        raise
