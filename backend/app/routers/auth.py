from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlmodel import Session

from app.db import get_session
from app.models import User
from app.schemas import LoginIn, UserOut
from app.security import clear_session_cookie, get_current_user, set_session_cookie

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _out(user: User) -> UserOut:
    assert user.id is not None
    return UserOut(id=user.id, name=user.name, email=user.email)


@router.post("/login", response_model=UserOut)
def login(body: LoginIn, response: Response, session: Session = Depends(get_session)) -> UserOut:
    user = session.get(User, body.user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    set_session_cookie(response, body.user_id)
    return _out(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response) -> None:
    clear_session_cookie(response)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> UserOut:
    return _out(user)
