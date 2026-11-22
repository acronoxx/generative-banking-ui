
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class TransactionResponse(BaseModel):
    id: int
    type: str
    amount: Decimal
    currency: str

    description: str | None
    merchant: str | None
    reference: str | None

    transaction_date: datetime
    booked_at: datetime
    status: str

    account_id: int
    category_id: int | None
    card_id: int | None

    model_config = ConfigDict(from_attributes=True)
