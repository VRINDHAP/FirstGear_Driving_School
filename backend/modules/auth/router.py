from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from core.dependencies import get_current_user
from database import get_db
from modules.auth.schemas import LoginRequest, RegisterRequest, TokenResponse
from modules.auth.service import authenticate_user, register_user
from shared.models import User
from shared.schemas import ApiResponse, UserPublic

router = APIRouter()


@router.post("/login", response_model=ApiResponse[TokenResponse])
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> ApiResponse[TokenResponse]:
    data = authenticate_user(db, payload)
    return ApiResponse(message="Login successful", data=data)


@router.post("/register", response_model=ApiResponse[TokenResponse], status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> ApiResponse[TokenResponse]:
    data = register_user(db, payload)
    return ApiResponse(message="Account created", data=data)


@router.get("/me", response_model=ApiResponse[UserPublic])
def me(current_user: User = Depends(get_current_user)) -> ApiResponse[UserPublic]:
    return ApiResponse(data=UserPublic.model_validate(current_user))
