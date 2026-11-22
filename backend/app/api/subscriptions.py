
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.dependencies import get_db, get_current_user
from backend.app.schemas.subscriptions import SubscriptionResponse
from backend.app.services.subscriptions import (
    get_customer_subscriptions,
    get_customer_subscription_by_id
)
from backend.models.users import User


router = APIRouter(
    prefix="/subscriptions",
    tags=["Subscriptions"]
)


@router.get(
    "",
    response_model=list[SubscriptionResponse]
)
def list_subscriptions(
    status: str | None = None,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_customer_subscriptions(
        db=db,
        user=current_user,
        subscription_status=status,
        limit=limit,
        offset=offset
    )


@router.get(
    "/{subscription_id}",
    response_model=SubscriptionResponse
)
def get_subscription_details(
    subscription_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_customer_subscription_by_id(
        db=db,
        user=current_user,
        subscription_id=subscription_id
    )
