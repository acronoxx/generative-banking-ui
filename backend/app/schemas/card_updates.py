
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class CardStatusUpdate(BaseModel):
    status: Literal["active", "blocked"]


class CardLimitsUpdate(BaseModel):
    daily_payment_limit: Decimal | None = Field(
        default=None, ge=0, max_digits=15, decimal_places=2
    )
    monthly_payment_limit: Decimal | None = Field(
        default=None, ge=0, max_digits=15, decimal_places=2
    )
    daily_withdrawal_limit: Decimal | None = Field(
        default=None, ge=0, max_digits=15, decimal_places=2
    )


class CardUpdateResponse(BaseModel):
    id: int
    account_id: int
    last_four_digits: str
    card_type: str
    status: str
    currency: str
    daily_payment_limit: Decimal
    monthly_payment_limit: Decimal
    daily_withdrawal_limit: Decimal

    model_config = ConfigDict(from_attributes=True)
