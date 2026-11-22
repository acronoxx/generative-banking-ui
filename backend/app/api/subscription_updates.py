
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from backend.app.dependencies import get_db
from backend.app.security.permissions import (
    require_customer,
    require_advisor
)

from backend.app.schemas.subscriptions import SubscriptionResponse
from backend.app.schemas.subscription_updates import SubscriptionCreate

from backend.app.services.subscription_updates import (
    create_subscription,
    cancel_subscription
)

from backend.models.users import User


router = APIRouter(
    tags=["Subscription Management"]
)


@router.post(
    "/subscriptions",
    response_model=SubscriptionResponse,
    status_code=status.HTTP_201_CREATED
)
def subscribe_as_customer(
    payload: SubscriptionCreate,
    current_user: User = Depends(require_customer),
    db: Session = Depends(get_db)
):
    return create_subscription(
        db=db,
        user=current_user,
        product_id=payload.product_id
    )


@router.patch(
    "/subscriptions/{subscription_id}/cancel",
    response_model=SubscriptionResponse
)
def cancel_as_customer(
    subscription_id: int,
    current_user: User = Depends(require_customer),
    db: Session = Depends(get_db)
):
    return cancel_subscription(
        db=db,
        user=current_user,
        subscription_id=subscription_id
    )


@router.post(
    "/advisors/me/customers/{customer_id}/subscriptions",
    response_model=SubscriptionResponse,
    status_code=status.HTTP_201_CREATED
)
def subscribe_as_advisor(
    customer_id: int,
    payload: SubscriptionCreate,
    current_user: User = Depends(require_advisor),
    db: Session = Depends(get_db)
):
    return create_subscription(
        db=db,
        user=current_user,
        product_id=payload.product_id,
        customer_id=customer_id
    )


@router.patch(
    "/advisors/me/customers/{customer_id}/subscriptions/"
    "{subscription_id}/cancel",
    response_model=SubscriptionResponse
)
def cancel_as_advisor(
    customer_id: int,
    subscription_id: int,
    current_user: User = Depends(require_advisor),
    db: Session = Depends(get_db)
):
    return cancel_subscription(
        db=db,
        user=current_user,
        subscription_id=subscription_id,
        customer_id=customer_id
    )
