from uuid import uuid4
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.accounts import Account
from backend.models.transactions import BankTransaction
from backend.models.transaction_disputes import TransactionDispute
from backend.models.customers import Customer
from backend.models.users import User

from backend.app.schemas.transaction_disputes import (
    DisputeCreate,
    DisputeReview
)

from backend.app.services.advisors import (
    require_assigned_customer
)
from backend.app.services.audit_logs import create_audit_log


def create_dispute(
    db: Session,
    user: User,
    transaction_id: int,
    payload: DisputeCreate
):
    if user.role != "customer" or user.customer_id is None:
        raise HTTPException(403, "Customer access required")

    try:
        # Serialize dispute creation for this transaction.
        transaction = db.scalar(
            select(BankTransaction)
            .join(
                Account,
                BankTransaction.account_id == Account.id
            )
            .where(
                BankTransaction.id == transaction_id,
                Account.customer_id == user.customer_id
            )
            .with_for_update(of=BankTransaction)
        )

        if transaction is None:
            raise HTTPException(404, "Transaction not found")

        if transaction.status != "completed":
            raise HTTPException(
                409,
                "Only completed transactions can be disputed"
            )

        if transaction.type not in (
            "card_payment",
            "direct_debit",
            "withdrawal",
            "transfer_out",
            "bank_fee"
        ):
            raise HTTPException(
                409,
                "This transaction type cannot be disputed"
            )

        existing = db.scalar(
            select(TransactionDispute.id).where(
                TransactionDispute.transaction_id == transaction_id
            )
        )

        if existing is not None:
            raise HTTPException(
                409,
                "A dispute already exists for this transaction"
            )

        now = datetime.now(timezone.utc)

        dispute = TransactionDispute(
            transaction_id=transaction_id,
            customer_id=user.customer_id,
            reason=payload.reason,
            description=payload.description,
            status="pending",
            advisor_comment=None,
            reviewed_by=None,
            created_at=now,
            updated_at=now
        )

        db.add(dispute)
        db.flush()

        create_audit_log(
            db=db,
            event_type="dispute_created",
            user_id=user.id,
            description=(
                f"Dispute ID: {dispute.id}; "
                f"Transaction ID: {transaction_id}"
            )
        )

        db.commit()
        db.refresh(dispute)
        return dispute

    except Exception:
        db.rollback()
        raise


def get_customer_disputes(
    db: Session,
    user: User,
    limit: int = 50,
    offset: int = 0
):
    if user.role != "customer" or user.customer_id is None:
        raise HTTPException(403, "Customer access required")

    return db.scalars(
        select(TransactionDispute)
        .where(
            TransactionDispute.customer_id == user.customer_id
        )
        .order_by(
            TransactionDispute.created_at.desc(),
            TransactionDispute.id.desc()
        )
        .offset(offset)
        .limit(limit)
    ).all()


def get_customer_dispute(
    db: Session,
    user: User,
    dispute_id: int
):
    if user.role != "customer" or user.customer_id is None:
        raise HTTPException(403, "Customer access required")

    dispute = db.scalar(
        select(TransactionDispute).where(
            TransactionDispute.id == dispute_id,
            TransactionDispute.customer_id == user.customer_id
        )
    )

    if dispute is None:
        raise HTTPException(404, "Dispute not found")

    return dispute


def get_advisor_disputes(
    db: Session,
    user: User,
    customer_id: int,
    limit: int = 50,
    offset: int = 0
):
    require_assigned_customer(db, user, customer_id)

    return db.scalars(
        select(TransactionDispute)
        .where(
            TransactionDispute.customer_id == customer_id
        )
        .order_by(
            TransactionDispute.created_at.desc(),
            TransactionDispute.id.desc()
        )
        .offset(offset)
        .limit(limit)
    ).all()


def review_dispute(
    db: Session,
    user: User,
    customer_id: int,
    dispute_id: int,
    payload: DisputeReview
):
    try:
        # Verify advisor permissions.
        require_assigned_customer(
            db, user, customer_id
        )

        # Lock the customer.
        customer = db.scalar(
            select(Customer)
            .where(
                Customer.id == customer_id,
                Customer.advisor_id == user.advisor_id
            )
            .with_for_update()
        )

        if customer is None:
            raise HTTPException(
                404,
                "Customer not found"
            )

        # Lock the dispute to prevent concurrent refunds.
        dispute = db.scalar(
            select(TransactionDispute)
            .where(
                TransactionDispute.id == dispute_id,
                TransactionDispute.customer_id == customer_id
            )
            .with_for_update()
        )

        if dispute is None:
            raise HTTPException(
                404,
                "Dispute not found"
            )

        # Closed disputes cannot be modified.
        if dispute.status in ("approved", "rejected"):
            raise HTTPException(
                409,
                "This dispute is already closed"
            )

        # A dispute must be reviewed before closure.
        if (
            dispute.status == "pending"
            and payload.status in ("approved", "rejected")
        ):
            raise HTTPException(
                409,
                "Dispute must be under review before closure"
            )

        # Automatically refund approved disputes.
        if payload.status == "approved":
            refund_disputed_transaction(
                db=db,
                dispute=dispute,
                user=user
            )

        # Update dispute information.
        dispute.status = payload.status
        dispute.advisor_comment = payload.advisor_comment
        dispute.reviewed_by = user.id
        dispute.updated_at = datetime.now(timezone.utc)

        create_audit_log(
            db=db,
            event_type="dispute_reviewed",
            user_id=user.id,
            description=(
                f"Dispute ID: {dispute.id}; "
                f"Customer ID: {customer_id}; "
                f"Status: {payload.status}"
            )
        )

        # Commit all changes atomically.
        db.commit()
        db.refresh(dispute)

        return dispute

    except Exception:
        db.rollback()
        raise
def refund_disputed_transaction(
    db: Session,
    dispute: TransactionDispute,
    user: User
):
    # The dispute must already be locked by the caller.
    if dispute.refund_transaction_id is not None:
        raise HTTPException(
            409,
            "This dispute has already been refunded"
        )

    # Retrieve and lock the original transaction.
    transaction = db.scalar(
        select(BankTransaction)
        .where(
            BankTransaction.id == dispute.transaction_id
        )
        .with_for_update()
    )

    if transaction is None:
        raise HTTPException(
            404,
            "Original transaction not found"
        )

    if transaction.status != "completed":
        raise HTTPException(
            409,
            "Original transaction is not completed"
        )

    if transaction.type not in (
        "card_payment",
        "direct_debit",
        "withdrawal",
        "transfer_out",
        "bank_fee"
    ):
        raise HTTPException(
            409,
            "This transaction cannot be refunded"
        )

    if transaction.amount <= 0:
        raise HTTPException(
            409,
            "Invalid refund amount"
        )

    # Retrieve and lock the customer's account.
    account = db.scalar(
        select(Account)
        .where(
            Account.id == transaction.account_id,
            Account.customer_id == dispute.customer_id
        )
        .with_for_update()
    )

    if account is None:
        raise HTTPException(
            404,
            "Customer account not found"
        )

    if account.status != "active":
        raise HTTPException(
            409,
            "Account is not active"
        )

    if account.currency != transaction.currency:
        raise HTTPException(
            409,
            "Currency mismatch"
        )

    now = datetime.now(timezone.utc)
    reference = f"REF-{uuid4().hex}"

    # Credit the customer's account.
    account.balance += transaction.amount

    # Create the refund transaction.
    refund = BankTransaction(
        account_id=account.id,
        type="refund",
        amount=transaction.amount,
        currency=transaction.currency,
        description=(
            f"Refund for disputed transaction "
            f"{transaction.id}"
        ),
        merchant=None,
        reference=reference,
        transaction_date=now,
        booked_at=now,
        status="completed",
        category_id=None,
        card_id=None
    )

    db.add(refund)
    db.flush()

    # Link the dispute to the refund transaction.
    dispute.refund_transaction_id = refund.id

    create_audit_log(
        db=db,
        event_type="dispute_refunded",
        user_id=user.id,
        description=(
            f"Dispute ID: {dispute.id}; "
            f"Original transaction ID: {transaction.id}; "
            f"Refund transaction ID: {refund.id}; "
            f"Amount: {transaction.amount} "
            f"{transaction.currency}"
        )
    )

    return refund