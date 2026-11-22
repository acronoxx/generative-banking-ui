
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.banking_products import BankingProduct


def get_banking_products(
    db: Session,
    product_type: str | None = None,
    active_only: bool = True,
    limit: int = 50,
    offset: int = 0
):
    stmt = select(BankingProduct)

    if active_only:
        stmt = stmt.where(BankingProduct.status == "active")

    if product_type is not None:
        stmt = stmt.where(
            BankingProduct.product_type == product_type
        )

    stmt = (
        stmt.order_by(BankingProduct.id)
        .offset(offset)
        .limit(limit)
    )

    return db.scalars(stmt).all()


def get_banking_product_by_id(
    db: Session,
    product_id: int
):
    product = db.get(BankingProduct, product_id)

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Banking product not found"
        )

    return product
