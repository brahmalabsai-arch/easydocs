"""Mock auth: pick a seeded user → signed, httpOnly session cookie."""

from fastapi import Depends, HTTPException, Request, Response
from itsdangerous import BadSignature, URLSafeTimedSerializer
from sqlmodel import Session

from app.config import get_settings
from app.db import get_session
from app.models import User

COOKIE_NAME = "easydocs_session"
MAX_AGE_SECONDS = 7 * 24 * 3600
_CLEAR_COOKIE = f'{COOKIE_NAME}=""; Max-Age=0; Path=/; HttpOnly; SameSite=Lax'


def _serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(get_settings().secret_key, salt="easydocs-session")


def set_session_cookie(response: Response, user_id: int) -> None:
    response.set_cookie(
        COOKIE_NAME,
        _serializer().dumps({"uid": user_id}),
        max_age=MAX_AGE_SECONDS,
        httponly=True,
        samesite="lax",
        secure=get_settings().cookie_secure,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/")


def _unauthorized(detail: str, clear: bool = False) -> HTTPException:
    headers = {"set-cookie": _CLEAR_COOKIE} if clear else None
    return HTTPException(status_code=401, detail=detail, headers=headers)


def get_current_user(request: Request, session: Session = Depends(get_session)) -> User:
    token = request.cookies.get(COOKIE_NAME)
    if not token:
        raise _unauthorized("Please sign in")
    try:
        data = _serializer().loads(token, max_age=MAX_AGE_SECONDS)
        user_id = int(data["uid"])
    except (BadSignature, KeyError, TypeError, ValueError):
        raise _unauthorized(
            "Your session is invalid or expired. Please sign in again", clear=True
        ) from None
    user = session.get(User, user_id)
    if user is None:
        raise _unauthorized("Your account no longer exists. Please sign in again", clear=True)
    return user
