
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.app.dependencies import get_db
from backend.app.security.permissions import require_advisor

from backend.app.schemas.customer_updates import (
    CustomerUpdate,
    CustomerUpdateResponse
)

from backend.app.services.customer_updates import (
    update_assigned_customer
)

from backend.models.users import User


router = APIRouter(
    prefix="/advisors/me/customers",
    tags=["Advisor Customer Updates"]
)


@router.patch(
    "/{customer_id}",
    response_model=CustomerUpdateResponse
)
def update_customer(
    customer_id: int,
    payload: CustomerUpdate,
    current_user: User = Depends(require_advisor),
    db: Session = Depends(get_db)
):
    return update_assigned_customer(
        db=db,
        user=current_user,
        customer_id=customer_id,
        payload=payload
    )
