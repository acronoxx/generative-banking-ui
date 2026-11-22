
from datetime import date

from pydantic import BaseModel, ConfigDict

from backend.app.schemas.banking_products import BankingProductResponse


class SubscriptionResponse(BaseModel):
    id: int
    customer_id: int
    product_id: int

    status: str
    start_date: date
    end_date: date | None

    product: BankingProductResponse

    model_config = ConfigDict(from_attributes=True)
