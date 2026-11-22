
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.audit_log import AuditLog
from backend.models.users import User


def create_audit_log(
    db: Session,
    event_type: str,
    user_id: int | None = None,
    description: str | None = None,
):
    if len(event_type) > 50:
        raise ValueError("event_type exceeds 50 characters")

    audit_log = AuditLog(
        user_id=user_id,
        event_type=event_type,
        description=description,
        created_at=datetime.now(timezone.utc)
    )

    db.add(audit_log)
    db.flush()

    return audit_log


def get_audit_logs(
    db: Session,
    user: User,
    event_type: str | None = None,
    target_user_id: int | None = None,
    limit: int = 50,
    offset: int = 0
):
    if user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Only administrators can access audit logs"
        )

    stmt = select(AuditLog)

    if event_type is not None:
        stmt = stmt.where(
            AuditLog.event_type == event_type
        )

    if target_user_id is not None:
        stmt = stmt.where(
            AuditLog.user_id == target_user_id
        )

    stmt = (
        stmt.order_by(
            AuditLog.created_at.desc(),
            AuditLog.id.desc()
        )
        .offset(offset)
        .limit(limit)
    )

    return db.scalars(stmt).all()

from backend.database import SessionLocal


def record_security_event(
    event_type: str,
    user_id: int | None = None,
    description: str | None = None
):
    with SessionLocal() as db:
        create_audit_log(
            db=db,
            event_type=event_type,
            user_id=user_id,
            description=description
        )
        db.commit()
