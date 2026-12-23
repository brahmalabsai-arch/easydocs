from fastapi import APIRouter, Depends
from sqlmodel import Session, col, select

from app.db import get_session
from app.models import User
from app.schemas import UserOut
from app.security import get_current_user

router = APIRouter(prefix="/api/users", tags=["users"])


def _all_users(session: Session) -> list[UserOut]:
    users = session.exec(select(User).order_by(col(User.id))).all()
    return [UserOut(id=u.id, name=u.name, email=u.email) for u in users]  # type: ignore[arg-type]


@router.get("/seeded", response_model=list[UserOut])
def seeded_users(session: Session = Depends(get_session)) -> list[UserOut]:
    """Public: the demo accounts shown on the login screen."""
    return _all_users(session)


@router.get("", response_model=list[UserOut])
def other_users(
    me: User = Depends(get_current_user), session: Session = Depends(get_session)
) -> list[UserOut]:
    """Everyone except me — options for the share picker."""
    return [u for u in _all_users(session) if u.id != me.id]
