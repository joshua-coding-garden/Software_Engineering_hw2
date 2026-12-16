from fastapi import APIRouter, HTTPException
from app.models import LoginRequest, UserOut
from app.repositories import user_repo

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=UserOut)
def login(payload: LoginRequest):
    user = user_repo.find_user(payload.username.strip(), payload.password)
    if not user:
        raise HTTPException(status_code=401, detail="帳號或密碼錯誤")
    return user
