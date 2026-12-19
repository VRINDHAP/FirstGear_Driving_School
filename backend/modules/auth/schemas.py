from pydantic import BaseModel, EmailStr

from shared.models import GenderType, UserRole
from shared.schemas import UserPublic


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RegisterRequest(BaseModel):
    email: EmailStr
    phone: str
    password: str
    full_name: str
    role: UserRole = UserRole.LEARNER
    gender: GenderType = GenderType.OTHER


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserPublic
