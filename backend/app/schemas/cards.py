
from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class CardSummaryResponse(BaseModel):
    id: int
    account_id: int
    last_four_digits: str
    card_type: str
    physical_type: str
    status: str
    currency: str

    model_config = ConfigDict(from_attributes=True)


class CardDetailResponse(CardSummaryResponse):
    subscription_id: int | None

    expiry_month: int
    expiry_year: int

    daily_payment_limit: Decimal
    monthly_payment_limit: Decimal
    daily_withdrawal_limit: Decimal

    valid_from: date
    expires_at: date
