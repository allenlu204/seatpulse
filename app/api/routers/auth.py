from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import app.services.auth as auth_svc
from app.api.deps import get_current_user
from app.db import get_db
from app.models.user import User
from app.rate_limit.dependencies import login_rate_limit, register_rate_limit
from app.schemas.user import TokenResponse, UserCreate, UserRead

router = APIRouter(prefix="/auth", tags=["auth"])

_401_credentials = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Invalid email or password",
    headers={"WWW-Authenticate": "Bearer"},
)


@router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(register_rate_limit)],
)
def register(body: UserCreate, db: Session = Depends(get_db)):
    try:
        user = auth_svc.register_user(db, body.email, body.password)
    except auth_svc.DuplicateEmailError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        )
    return user


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(login_rate_limit)],
)
def login(body: UserCreate, db: Session = Depends(get_db)):
    try:
        token, expires_in = auth_svc.login_user(db, body.email, body.password)
    except auth_svc.InvalidCredentialsError:
        raise _401_credentials
    except auth_svc.InactiveUserError:
        raise _401_credentials
    return TokenResponse(access_token=token, expires_in=expires_in)


@router.get("/me", response_model=UserRead)
def me(current_user: User = Depends(get_current_user)):
    return current_user
