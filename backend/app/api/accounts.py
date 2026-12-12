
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
            "account_type": account.account_type,
            "masked_iban": f"**** {account.iban[-4:]}",
            "balance": str(account.balance),
            "currency": account.currency,
            "status": account.status
        }
        for account in accounts
    ]

@router.get('/{account_id}/rib')
def get_rib(account_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from fastapi import HTTPException
    account = next((a for a in get_customer_accounts(db, current_user) if a.id == account_id), None)
    if account is None:
        raise HTTPException(404, 'Account not found')
    return {'iban': account.iban, 'holder': f'{account.customer.first_name} {account.customer.last_name}', 'currency': account.currency}
