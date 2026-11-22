
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.dependencies import get_db

from backend.app.security.permissions import require_admin

from backend.app.schemas.audit_logs import AuditLogResponse

from backend.app.services.audit_logs import get_audit_logs

from backend.models.users import User


router = APIRouter(
    prefix="/admin/audit-logs",
    tags=["Audit Logs"]
)


@router.get(
    "",
    response_model=list[AuditLogResponse]
)
def list_audit_logs(
    event_type: str | None = None,
    user_id: int | None = None,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    return get_audit_logs(
        db=db,
        user=current_user,
        event_type=event_type,
        target_user_id=user_id,
        limit=limit,
        offset=offset
    )
