
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from backend.app.security.permissions import require_advisor

from backend.app.dependencies import get_db, get_current_user

from backend.app.schemas.advisors import (
    AdvisorResponse,
    AdvisorCustomerResponse
)

from backend.app.services.advisors import (
    get_authenticated_advisor,
    get_advisor_customers,
    get_advisor_customer_by_id
)

from backend.models.users import User


router = APIRouter(
    prefix="/advisors",
    tags=["Advisors"]
)


@router.get(
    "/me",
    response_model=AdvisorResponse
)
def get_my_advisor_profile(
    current_user: User = Depends(require_advisor),
    db: Session = Depends(get_db)
):
    return get_authenticated_advisor(
        db=db,
        user=current_user
    )


@router.get(
    "/me/customers",
    response_model=list[AdvisorCustomerResponse]
)
def list_my_customers(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_advisor_customers(
        db=db,
        user=current_user,
        limit=limit,
        offset=offset
    )


@router.get(
    "/me/customers/{customer_id}",
    response_model=AdvisorCustomerResponse
)
def get_my_customer(
    customer_id: int,
    current_user: User = Depends(require_advisor),
    db: Session = Depends(get_db)
):
    return get_advisor_customer_by_id(
        db=db,
        user=current_user,
        customer_id=customer_id
    )
