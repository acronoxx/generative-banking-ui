
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.app.dependencies import get_db, get_current_user
from backend.app.services.transactions import (
    get_account_transactions,
    get_transaction_by_id
)
from backend.app.schemas.transactions import TransactionResponse
from backend.models.users import User


router = APIRouter(tags=["Transactions"])


@router.get(
    "/accounts/{account_id}/transactions",
    response_model=list[TransactionResponse]
)
def list_account_transactions(
    account_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_account_transactions(
        db=db,
        user=current_user,
        account_id=account_id
    )


@router.get(
    "/transactions/{transaction_id}",
    response_model=TransactionResponse
)
def get_transaction_details(
    transaction_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_transaction_by_id(
        db=db,
        user=current_user,
        transaction_id=transaction_id
    )
