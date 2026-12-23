from fastapi import APIRouter, Depends, status
from sqlmodel import Session

from app import services
from app.db import get_session
from app.models import User
from app.permissions import require_role
from app.schemas import ShareIn, ShareOut
from app.security import get_current_user

router = APIRouter(prefix="/api/documents/{doc_id}/shares", tags=["shares"])


@router.get("", response_model=list[ShareOut])
def list_shares(
    doc_id: int, me: User = Depends(get_current_user), session: Session = Depends(get_session)
) -> list[ShareOut]:
    doc, _ = require_role(session, doc_id, me, "owner")
    return services.list_shares(session, doc)


@router.put("", response_model=ShareOut)
def upsert_share(
    doc_id: int,
    body: ShareIn,
    me: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> ShareOut:
    doc, _ = require_role(session, doc_id, me, "owner")
    return services.upsert_share(session, doc, body.user_id, body.role)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_share(
    doc_id: int,
    user_id: int,
    me: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> None:
    doc, _ = require_role(session, doc_id, me, "owner")
    services.revoke_share(session, doc, user_id)
