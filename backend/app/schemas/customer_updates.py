
from pydantic import BaseModel, ConfigDict, Field


class CustomerUpdate(BaseModel):
    phone: str | None = Field(default=None, max_length=30)
    address: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=100)
    postal_code: str | None = Field(default=None, max_length=20)
    country: str | None = Field(default=None, max_length=100)


class CustomerUpdateResponse(BaseModel):
    id: int
    first_name: str
    last_name: str
    email: str
    phone: str | None
    address: str | None
    city: str | None
    postal_code: str | None
    country: str

    model_config = ConfigDict(from_attributes=True)
