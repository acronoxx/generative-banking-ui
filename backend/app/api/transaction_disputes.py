
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.dependencies import get_db
from backend.app.security.permissions import (
    require_customer,
    require_advisor
)

from backend.app.schemas.transaction_disputes import (
    DisputeCreate,
    DisputeReview,
    DisputeResponse
)

from backend.app.services.transaction_disputes import (
    create_dispute,
    get_customer_disputes,
    get_customer_dispute,
    get_advisor_disputes,
    review_dispute
)

from backend.models.users import User


router = APIRouter(tags=["Transaction Disputes"])


@router.post(
    "/transactions/{transaction_id}/disputes",
    response_model=DisputeResponse,
    status_code=201
)
def report_transaction(
    transaction_id: int,
    payload: DisputeCreate,
    current_user: User = Depends(require_customer),
    db: Session = Depends(get_db)
):
    return create_dispute(
        db, current_user, transaction_id, payload
    )


@router.get(
    "/disputes",
    response_model=list[DisputeResponse]
)
def list_my_disputes(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(require_customer),
    db: Session = Depends(get_db)
):
    return get_customer_disputes(
        db, current_user, limit, offset
    )


@router.get(
    "/disputes/{dispute_id}",
    response_model=DisputeResponse
)
def read_my_dispute(
    dispute_id: int,
    current_user: User = Depends(require_customer),
    db: Session = Depends(get_db)
):
    return get_customer_dispute(
        db, current_user, dispute_id
    )


@router.get(
    "/advisors/me/customers/{customer_id}/disputes",
    response_model=list[DisputeResponse]
)
def list_customer_disputes(
    customer_id: int,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(require_advisor),
    db: Session = Depends(get_db)
):
    return get_advisor_disputes(
        db, current_user, customer_id, limit, offset
    )


@router.patch(
    "/advisors/me/customers/{customer_id}/disputes/{dispute_id}",
    response_model=DisputeResponse
)
def update_dispute_status(
    customer_id: int,
    dispute_id: int,
    payload: DisputeReview,
    current_user: User = Depends(require_advisor),
    db: Session = Depends(get_db)
):
    return review_dispute(
        db, current_user, customer_id, dispute_id, payload
    )
