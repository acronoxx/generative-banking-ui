from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


DisputeReason = Literal[
    "unauthorized_transaction",
    "duplicate_payment",
    "incorrect_amount",
    "service_not_received",
    "other"
]

DisputeStatus = Literal[
    "pending",
    "under_review",
    "approved",
    "rejected"
]


class DisputeCreate(BaseModel):
    reason: DisputeReason
    description: str = Field(
        min_length=10,
        max_length=2000
    )


class DisputeReview(BaseModel):
    status: Literal[
        "under_review",
        "approved",
        "rejected"
    ]

    advisor_comment: str = Field(
        min_length=5,
        max_length=2000
    )


class DisputeResponse(BaseModel):
    id: int
    transaction_id: int
    refund_transaction_id: int | None = None
    customer_id: int
    reason: str
    description: str
    status: str
    advisor_comment: str | None
    reviewed_by: int | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)