from datetime import datetime

from sqlalchemy import (
    DateTime, ForeignKey, String, Text
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base


class TransactionDispute(Base):
    __tablename__ = "transaction_disputes"

    id: Mapped[int] = mapped_column(primary_key=True)

    transaction_id: Mapped[int] = mapped_column(
        ForeignKey("transactions.id"),
        nullable=False,
        unique=True
    )

    refund_transaction_id: Mapped[int | None] = mapped_column(
        ForeignKey("transactions.id"),
        nullable=True,
        unique=True
    )

    customer_id: Mapped[int] = mapped_column(
        ForeignKey("customers.id"),
        nullable=False,
        index=True
    )

    reason: Mapped[str] = mapped_column(
        String(50),
        nullable=False
    )

    description: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="pending"
    )

    advisor_comment: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    reviewed_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id"),
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False
    )

    transaction = relationship(
        "BankTransaction",
        foreign_keys=[transaction_id]
    )

    refund_transaction = relationship(
        "BankTransaction",
        foreign_keys=[refund_transaction_id]
    )

    customer = relationship("Customer")