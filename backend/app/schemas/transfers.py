
from decimal import Decimal
from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class TransferCreate(BaseModel):
    source_account_id: int = Field(gt=0)
    destination_account_id: int = Field(gt=0)
    amount: Decimal = Field(
        gt=Decimal("0"),
        max_digits=15,
        decimal_places=2
    )
    description: str = Field(
        default="Bank transfer",
        max_length=255
    )

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Description cannot be empty")
        return value


class TransferResponse(BaseModel):
    reference: str
    source_account_id: int
    destination_account_id: int
    amount: Decimal
    currency: str
    status: str
    created_at: datetime
