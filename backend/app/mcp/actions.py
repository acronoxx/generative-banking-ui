from decimal import Decimal
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.accounts import Account
from backend.models.customers import Customer
from backend.models.subscriptions import Subscription
from backend.models.users import User

from backend.app.schemas.transfers import TransferCreate
from backend.app.services.banking_products import (
    get_banking_product_by_id,
)


def prepare_transfer_data(
    db: Session,
    user: User,
    payload: TransferCreate,
) -> dict:

    if payload.source_account_id == payload.destination_account_id:
        raise HTTPException(
            422, "Source and destination must be different"
        )

    accounts = db.scalars(
        select(Account).where(
            Account.id.in_([
                payload.source_account_id,
                payload.destination_account_id,
            ]),
            Account.customer_id == user.customer_id,
        )
    ).all()

    accounts_by_id = {
        account.id: account for account in accounts
    }

    source = accounts_by_id.get(payload.source_account_id)
    destination = accounts_by_id.get(
        payload.destination_account_id
    )

    if source is None or destination is None:
        raise HTTPException(404, "Account not found")

    if source.status != "active" or destination.status != "active":
        raise HTTPException(409, "Both accounts must be active")

    if source.currency != destination.currency:
        raise HTTPException(422, "Currency mismatch")

    if source.balance < payload.amount:
        raise HTTPException(409, "Insufficient balance")

    return {
        "action": "transfer",
        "status": "pending_confirmation",
        "requires_confirmation": True,

        "source_account_id": source.id,
        "source_account_type": source.account_type,
        "source_masked_iban": f"**** {source.iban[-4:]}",

        "destination_account_id": destination.id,
        "destination_account_type": destination.account_type,
        "destination_masked_iban": f"**** {destination.iban[-4:]}",

        "amount": str(payload.amount),
        "currency": source.currency,
        "description": payload.description,

        "source_balance": str(source.balance),
        "estimated_remaining_balance": str(
            source.balance - payload.amount
        ),

        "idempotency_key": str(uuid4()),
    }


def prepare_subscription_data(
    db: Session,
    user: User,
    product_id: int,
) -> dict:

    customer = db.get(Customer, user.customer_id)

    if customer is None or customer.status != "active":
        raise HTTPException(409, "Customer is not active")

    product = get_banking_product_by_id(db, product_id)

    if product.status != "active":
        raise HTTPException(409, "Product unavailable")

    existing = db.scalar(
        select(Subscription).where(
            Subscription.customer_id == user.customer_id,
            Subscription.product_id == product_id,
            Subscription.status == "active",
        )
    )

    if existing is not None:
        raise HTTPException(
            409, "Customer already subscribed to this product"
        )

    return {
        "action": "subscription",
        "status": "pending_confirmation",
        "requires_confirmation": True,

        "product_id": product.id,
        "name": product.name,
        "description": product.description,
        "product_type": product.product_type,
        "monthly_fee": str(product.monthly_fee),
    }
    