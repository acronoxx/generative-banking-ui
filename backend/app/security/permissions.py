
from fastapi import Depends, HTTPException, status

from backend.app.dependencies import get_current_user
from backend.models.users import User


def require_roles(*allowed_roles: str):
    def checker(
        current_user: User = Depends(get_current_user)
    ) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions"
            )

        return current_user

    return checker


require_customer = require_roles("customer")
require_advisor = require_roles("advisor")
require_admin = require_roles("admin")
