
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.app.dependencies import get_db, get_current_user
from backend.app.services.cards import (
    get_customer_cards,
    get_customer_card,
    get_card_transactions
)
from backend.app.schemas.cards import (
    CardSummaryResponse,
    CardDetailResponse
)
from backend.app.schemas.transactions import TransactionResponse
from backend.models.users import User


router = APIRouter(
    prefix="/cards",
    tags=["Cards"]
)


@router.get("", response_model=list[CardSummaryResponse])
def list_cards(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_customer_cards(db, current_user)


@router.get(
    "/{card_id}",
    response_model=CardDetailResponse
)
def get_card_details(
    card_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_customer_card(
        db,
        current_user,
        card_id
    )


@router.get(
    "/{card_id}/transactions",
    response_model=list[TransactionResponse]
)
def list_card_transactions(
    card_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_card_transactions(
        db,
        current_user,
        card_id
    )
