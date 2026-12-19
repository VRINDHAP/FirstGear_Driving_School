from typing import Generic, TypeVar
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from shared.models import GenderType, UserRole

T = TypeVar("T")


class ApiResponse(BaseModel, Generic[T]):
    success: bool = True
    message: str = "OK"
    data: T | None = None


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    phone: str
    full_name: str
    role: UserRole
    gender: GenderType
    is_active: bool
