
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class BankingProductResponse(BaseModel):
    id: int
    name: str
    description: str | None
    product_type: str
    monthly_fee: Decimal
    status: str

    model_config = ConfigDict(from_attributes=True)
