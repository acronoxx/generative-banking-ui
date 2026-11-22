
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.app.dependencies import get_db, get_current_user
from backend.app.services.accounts import get_customer_accounts
from backend.models.users import User


router = APIRouter(
    prefix="/accounts",
    tags=["Accounts"]
)


@router.get("")
def list_accounts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    accounts = get_customer_accounts(db, current_user)

    return [
        {
            "id": account.id,
            "balance": str(account.balance),
        }
        for account in accounts
    ]
