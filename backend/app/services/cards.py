
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.accounts import Account
from backend.models.cards import Card
from backend.models.transactions import BankTransaction
from backend.models.users import User


def check_customer(user: User):
    if user.role != "customer" or user.customer_id is None:
        raise HTTPException(
            status_code=403,
            detail="Only customers can access cards"
        )


def get_customer_cards(db: Session, user: User):
    check_customer(user)

    stmt = (
        select(Card)
        .join(Account, Card.account_id == Account.id)
        .where(Account.customer_id == user.customer_id)
        .order_by(Card.id)
    )

    return db.scalars(stmt).all()


def get_customer_card(
    db: Session,
    user: User,
    card_id: int
):
    check_customer(user)

    stmt = (
        select(Card)
        .join(Account, Card.account_id == Account.id)
        .where(
            Card.id == card_id,
            Account.customer_id == user.customer_id
        )
    )

    card = db.scalar(stmt)

    if card is None:
        raise HTTPException(
            status_code=404,
            detail="Card not found"
        )

    return card


def get_card_transactions(
    db: Session,
    user: User,
    card_id: int
):
    # Vérifie d'abord que la carte appartient au client
    card = get_customer_card(db, user, card_id)

    stmt = (
        select(BankTransaction)
        .where(
            BankTransaction.card_id == card.id,
            BankTransaction.account_id == card.account_id
        )
        .order_by(
            BankTransaction.transaction_date.desc(),
            BankTransaction.id.desc()
        )
    )

    return db.scalars(stmt).all()
