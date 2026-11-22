
from fastapi import HTTPException
from sqlalchemy.orm import Session

from backend.models.users import User
from backend.app.schemas.customer_updates import CustomerUpdate
from backend.app.services.advisors import require_assigned_customer
from backend.app.services.audit_logs import create_audit_log


def update_assigned_customer(
    db: Session,
    user: User,
    customer_id: int,
    payload: CustomerUpdate
):
    customer = require_assigned_customer(
        db=db,
        user=user,
        customer_id=customer_id
    )

    updates = payload.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=422,
            detail="No fields provided"
        )

    if "country" in updates and not updates["country"]:
        raise HTTPException(
            status_code=422,
            detail="Country cannot be null or empty"
        )

    changed_fields = []

    for field, value in updates.items():
        if getattr(customer, field) != value:
            setattr(customer, field, value)
            changed_fields.append(field)

    if not changed_fields:
        return customer

    create_audit_log(
        db=db,
        event_type="customer_updated",
        user_id=user.id,
        description=(
            f"Customer ID: {customer_id}; "
            f"Fields: {', '.join(changed_fields)}"
        )
    )

    db.commit()
    db.refresh(customer)

    return customer
