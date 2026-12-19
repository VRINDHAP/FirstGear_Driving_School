from fastapi import HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from core.security import (
    create_access_token,
    create_refresh_token,
    hash_password,
    verify_password,
)
from modules.auth.schemas import LoginRequest, RegisterRequest, TokenResponse
from shared.models import Learner, User, UserRole
from shared.schemas import UserPublic


def authenticate_user(db: Session, payload: LoginRequest) -> TokenResponse:
    user = db.execute(select(User).where(User.email == payload.email)).scalar_one_or_none()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    access_token = create_access_token(subject=str(user.id), role=user.role.value)
    refresh_token = create_refresh_token(subject=str(user.id), role=user.role.value)
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserPublic.model_validate(user),
    )


def register_user(db: Session, payload: RegisterRequest) -> TokenResponse:
    existing = db.execute(
        select(User).where(or_(User.email == payload.email, User.phone == payload.phone))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email or phone already exists",
        )

    user = User(
        email=payload.email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name,
        role=payload.role,
        gender=payload.gender,
    )
    db.add(user)
    db.flush()

    if user.role == UserRole.LEARNER:
        db.add(Learner(user_id=user.id))

    db.commit()
    db.refresh(user)

    access_token = create_access_token(subject=str(user.id), role=user.role.value)
    refresh_token = create_refresh_token(subject=str(user.id), role=user.role.value)
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=UserPublic.model_validate(user),
    )
