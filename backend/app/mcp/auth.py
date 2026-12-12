from contextlib import contextmanager
from typing import Iterator

from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from mcp.server.fastmcp import Context
from mcp.server.fastmcp.exceptions import ToolError

from sqlalchemy.orm import Session

from backend.database import SessionLocal
from backend.models.users import User
from backend.app.dependencies import get_current_user


@contextmanager
def authenticated_customer(
    ctx: Context,
) -> Iterator[tuple[Session, User]]:
    """
    Authenticate an MCP request and provide
    a database session and its associated customer.
    """

    request = ctx.request_context.request

    if request is None:
        raise ToolError("Authentication required")

    authorization = request.headers.get("Authorization", "")

    scheme, _, token = authorization.partition(" ")

    if scheme.lower() != "bearer" or not token.strip():
        raise ToolError("Authentication required")

    credentials = HTTPAuthorizationCredentials(
        scheme="Bearer",
        credentials=token.strip(),
    )

    with SessionLocal() as db:
        try:
            user = get_current_user(
                credentials=credentials,
                db=db,
            )

            if user.role != "customer" or user.customer_id is None:
                raise HTTPException(
                    status_code=403,
                    detail="Customer access required",
                )

            yield db, user

        except HTTPException as exc:
            db.rollback()
            raise ToolError(str(exc.detail)) from exc

        except Exception:
            db.rollback()
            raise