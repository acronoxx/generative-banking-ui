
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.advisors import Advisor
from backend.models.customers import Customer
from backend.models.users import User
from backend.app.services.audit_logs import record_security_event

def get_authenticated_advisor(
    db: Session,
    user: User
) -> Advisor:

    if user.role != "advisor" or user.advisor_id is None:
        raise HTTPException(
            status_code=403,
            detail="Only advisors can access this resource"
        )

    advisor = db.get(Advisor, user.advisor_id)

    if advisor is None:
        raise HTTPException(
            status_code=404,
            detail="Advisor not found"
        )

    if advisor.status != "active":
        raise HTTPException(
            status_code=403,
            detail="Advisor account is not active"
        )

    return advisor


def get_advisor_customers(
    db: Session,
    user: User,
    limit: int = 50,
    offset: int = 0
):
    advisor = get_authenticated_advisor(db, user)

    stmt = (
        select(Customer)
        .where(Customer.advisor_id == advisor.id)
        .order_by(Customer.id)
        .offset(offset)
        .limit(limit)
    )

    return db.scalars(stmt).all()


def get_advisor_customer_by_id(
    db: Session,
    user: User,
    customer_id: int
):
    advisor = get_authenticated_advisor(db, user)

    stmt = (
        select(Customer)
        .where(
            Customer.id == customer_id,
            Customer.advisor_id == advisor.id
        )
    )

    customer = db.scalar(stmt)

    if customer is None:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )
    record_security_event(
    event_type="advisor_customer_access",
    user_id=user.id,
    description=f"Customer ID: {customer_id}"
)
    return customer

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from backend.models.users import User
from backend.models.customers import Customer
from backend.models.advisors import Advisor


def require_assigned_customer(
    db: Session,
    user: User,
    customer_id: int
) -> Customer:

    # Seuls les conseillers peuvent accéder à cette fonction
    if user.role != "advisor" or user.advisor_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Advisor access required"
        )

    # Vérifier que le conseiller est actif
    advisor = db.get(Advisor, user.advisor_id)

    if advisor is None or advisor.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Advisor is not active"
        )

    # Vérifier que le client appartient au conseiller connecté
    customer = (
        db.query(Customer)
        .filter(
            Customer.id == customer_id,
            Customer.advisor_id == advisor.id
        )
        .first()
    )

    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found"
        )

    return customer
