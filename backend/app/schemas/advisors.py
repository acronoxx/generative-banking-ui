
from pydantic import BaseModel, ConfigDict


class AdvisorResponse(BaseModel):
    id: int
    name: str
    email: str
    phone: str
    specialisation: str | None
    status: str

    model_config = ConfigDict(from_attributes=True)


class AdvisorCustomerResponse(BaseModel):
    id: int
    first_name: str
    last_name: str
    email: str
    phone: str
    status: str

    model_config = ConfigDict(from_attributes=True)
