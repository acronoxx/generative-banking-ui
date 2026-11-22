
from pydantic import BaseModel, Field


class SubscriptionCreate(BaseModel):
    product_id: int = Field(gt=0)
