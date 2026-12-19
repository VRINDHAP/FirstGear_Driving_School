from collections.abc import Callable

from fastapi import Depends, HTTPException, status

from core.dependencies import get_current_user
from shared.models import User, UserRole


def require_roles(*allowed_roles: UserRole) -> Callable[[User], User]:
    """RBAC dependency factory enforcing portal-level access control."""

    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{current_user.role.value}' is not authorized for this resource",
            )
        return current_user

    return role_checker
