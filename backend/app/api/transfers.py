
from fastapi import APIRouter, Depends, Header
from sqlalchemy.orm import Session

from backend.app.dependencies import get_db
from backend.app.security.permissions import require_customer
from backend.app.schemas.transfers import (
    TransferCreate,
    TransferResponse
)
from backend.app.services.transfers import execute_transfer
from backend.models.users import User


router = APIRouter(
    prefix="/transfers",
    tags=["Transfers"]
)


@router.post(
    "",
    response_model=TransferResponse,
    status_code=201
)
def create_transfer(
    payload: TransferCreate,
    idempotency_key: str = Header(
        min_length=1,
        max_length=100,
        alias="Idempotency-Key"
    ),
    current_user: User = Depends(require_customer),
    db: Session = Depends(get_db)
):
    return execute_transfer(
        db=db,
        user=current_user,
        payload=payload,
        idempotency_key=idempotency_key
    )
