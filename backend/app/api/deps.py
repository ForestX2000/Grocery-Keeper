from typing import Optional, List
from fastapi import Depends, HTTPException, status, Query
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from redis.asyncio import Redis

from app.core.config import settings
from app.core.database import get_db, async_session_maker
from app.core.security import decode_access_token
from app.core.exceptions import UnauthorizedError, ForbiddenError
from app.models.user import User, RoleEnum


oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_PREFIX}/auth/login")


async def get_redis() -> Redis:
    from redis.asyncio import from_url
    redis = from_url(settings.redis_url, encoding="utf-8", decode_responses=True)
    try:
        yield redis
    finally:
        await redis.close()


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    try:
        payload = decode_access_token(token)
        user_id = int(payload["sub"])
    except ValueError:
        raise UnauthorizedError("Invalid token")

    result = await db.execute(select(User).where(User.id == user_id, User.is_active == True))
    user = result.scalar_one_or_none()

    if not user:
        raise UnauthorizedError("User not found or inactive")

    return user


async def get_current_user_optional(
    token: Optional[str] = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> Optional[User]:
    if not token:
        return None
    try:
        return await get_current_user(token, db)
    except (UnauthorizedError, ValueError):
        return None


def require_roles(allowed_roles: List[RoleEnum]):
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles and not current_user.is_superuser:
            raise ForbiddenError(f"Required roles: {[r.value for r in allowed_roles]}")
        return current_user
    return role_checker


def require_permissions(permissions: List[str]):
    def permission_checker(current_user: User = Depends(get_current_user)) -> User:
        user_permissions = get_user_permissions(current_user.role)
        if not all(p in user_permissions for p in permissions) and not current_user.is_superuser:
            raise ForbiddenError(f"Required permissions: {permissions}")
        return current_user
    return permission_checker


def get_user_permissions(role: RoleEnum) -> List[str]:
    permission_map = {
        RoleEnum.ADMIN: ["*"],
        RoleEnum.MANAGER: [
            "products:read", "products:write",
            "batches:read", "batches:write",
            "dishes:read", "dishes:write",
            "stock:read", "stock:write",
            "stop_list:read", "stop_list:write",
            "recommendations:read",
            "reports:read", "users:read",
        ],
        RoleEnum.STOREKEEPER: [
            "products:read",
            "batches:read", "batches:write",
            "stock:read", "stock:write",
            "recommendations:read",
        ],
        RoleEnum.COOK: [
            "dishes:read",
            "stock:read",
            "stop_list:read",
            "recommendations:read",
        ],
    }
    return permission_map.get(role, [])