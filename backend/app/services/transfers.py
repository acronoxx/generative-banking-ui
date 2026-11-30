
from datetime import datetime, timezone
from decimal import Decimal
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from backend.models.accounts import Account
from backend.models.transactions import BankTransaction
from backend.models.transfer_requests import TransferRequest
from backend.models.users import User

from backend.app.schemas.transfers import (
    TransferCreate,
    TransferResponse
)
from backend.app.services.audit_logs import create_audit_log


def execute_transfer(
    db: Session,
    user: User,
    payload: TransferCreate,
    idempotency_key: str
) -> TransferResponse:

    if user.role != "customer" or user.customer_id is None:
        raise HTTPException(
            status_code=403,
            detail="Customer access required"
        )

    if payload.source_account_id == payload.destination_account_id:
        raise HTTPException(
            status_code=422,
            detail="Source and destination must be different"
        )

    now = datetime.now(timezone.utc)
    reference = f"TRF-{uuid4().hex}"

    try:
        # Reserve the idempotency key atomically.
        stmt = (
            insert(TransferRequest)
            .values(
                user_id=user.id,
                idempotency_key=idempotency_key,
                source_account_id=payload.source_account_id,
                destination_account_id=payload.destination_account_id,
                amount=payload.amount,
                reference=reference,
                created_at=now
            )
            .on_conflict_do_nothing(
                constraint="uq_transfer_user_key"
            ).returning(TransferRequest.id)
        )

        inserted_id = db.execute(stmt).scalar_one_or_none()

        if inserted_id is None:
            existing = db.scalar(
                select(TransferRequest).where(
                    TransferRequest.user_id == user.id,
                    TransferRequest.idempotency_key == idempotency_key
                )
            )

            if existing is None:
                raise RuntimeError(
                    "Idempotency record not found"
                )

            if (
                existing.source_account_id != payload.source_account_id
                or existing.destination_account_id
                    != payload.destination_account_id
                or existing.amount != payload.amount
            ):
                raise HTTPException(
                    status_code=409,
                    detail="Idempotency key already used "
                           "with different transfer parameters"
                )

            source = db.get(
                Account,
                existing.source_account_id
            )

            response = TransferResponse(
                reference=existing.reference,
                source_account_id=existing.source_account_id,
                destination_account_id=existing.destination_account_id,
                amount=existing.amount,
                currency=source.currency,
                status="completed",
                created_at=existing.created_at
            )

            db.rollback()
            return response

        # Lock both accounts in a consistent order.
        accounts = db.scalars(
            select(Account)
            .where(
                Account.id.in_([
                    payload.source_account_id,
                    payload.destination_account_id
                ])
            )
            .order_by(Account.id)
            .with_for_update()
        ).all()

        account_by_id = {
            account.id: account for account in accounts
        }

        source = account_by_id.get(
            payload.source_account_id
        )
        destination = account_by_id.get(
            payload.destination_account_id
        )

        if source is None or source.customer_id != user.customer_id:
            raise HTTPException(
                status_code=404,
                detail="Source account not found"
            )

        if destination is None:
            raise HTTPException(
                status_code=404,
                detail="Destination account not found"
            )

        if source.status != "active" or destination.status != "active":
            raise HTTPException(
                status_code=409,
                detail="Both accounts must be active"
            )

        if source.currency != destination.currency:
            raise HTTPException(
                status_code=409,
                detail="Currency mismatch"
            )

        if source.balance < payload.amount:
            raise HTTPException(
                status_code=409,
                detail="Insufficient funds"
            )

        # Atomic balance updates.
        source.balance -= payload.amount
        destination.balance += payload.amount

        debit = BankTransaction(
            account_id=source.id,
            type="transfer_out",
            amount=payload.amount,
            currency=source.currency,
            description=payload.description,
            merchant=None,
            reference=reference,
            transaction_date=now,
            booked_at=now,
            status="completed",
            category_id=None,
            card_id=None
        )

        credit = BankTransaction(
            account_id=destination.id,
            type="transfer_in",
            amount=payload.amount,
            currency=destination.currency,
            description=payload.description,
            merchant=None,
            reference=reference,
            transaction_date=now,
            booked_at=now,
            status="completed",
            category_id=None,
            card_id=None
        )

        db.add_all([debit, credit])

        create_audit_log(
            db=db,
            event_type="transfer_completed",
            user_id=user.id,
            description=(
                f"Transfer {reference}: "
                f"source={source.id}, "
                f"destination={destination.id}"
            )
        )

        db.commit()

        return TransferResponse(
            reference=reference,
            source_account_id=source.id,
            destination_account_id=destination.id,
            amount=payload.amount,
            currency=source.currency,
            status="completed",
            created_at=now
        )

    except Exception:
        db.rollback()
        raise
