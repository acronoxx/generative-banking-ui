
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.app.dependencies import get_db, get_current_user

from backend.app.schemas.card_updates import (
    CardStatusUpdate,
    CardLimitsUpdate,
    CardUpdateResponse
)

from backend.app.services.card_updates import (
    update_card_status,
    update_card_limits
)

from backend.models.users import User


router = APIRouter(
    prefix="/cards",
    tags=["Card Management"]
)


@router.patch(
    "/{card_id}/status",
    response_model=CardUpdateResponse
)
def change_card_status(
    card_id: int,
    payload: CardStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return update_card_status(
        db, current_user, card_id, payload
    )


@router.patch(
    "/{card_id}/limits",
    response_model=CardUpdateResponse
)
def change_card_limits(
    card_id: int,
    payload: CardLimitsUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return update_card_limits(
        db, current_user, card_id, payload
    )
