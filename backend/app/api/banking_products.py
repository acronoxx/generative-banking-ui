
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.dependencies import get_db, get_current_user
from backend.app.schemas.banking_products import BankingProductResponse
from backend.app.services.banking_products import (
    get_banking_products,
    get_banking_product_by_id
)
from backend.models.users import User


router = APIRouter(
    prefix="/banking-products",
    tags=["Banking Products"]
)


@router.get(
    "",
    response_model=list[BankingProductResponse]
)
def list_banking_products(
    product_type: str | None = None,
    active_only: bool = True,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_banking_products(
        db=db,
        product_type=product_type,
        active_only=active_only,
        limit=limit,
        offset=offset
    )


@router.get(
    "/{product_id}",
    response_model=BankingProductResponse
)
def get_banking_product_details(
    product_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return get_banking_product_by_id(db, product_id)
