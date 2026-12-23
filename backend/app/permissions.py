"""The ONE place that decides who may do what with a document.

Rules: no access → 404 (don't leak existence); access but insufficient role → 403.
"""

from typing import Literal

from fastapi import HTTPException
from sqlmodel import Session, select

from app.models import Document, DocumentShare, Role, User

EffectiveRole = Literal["owner", "editor", "viewer"]

_RANK: dict[EffectiveRole, int] = {"viewer": 1, "editor": 2, "owner": 3}
_FORBIDDEN_MESSAGE: dict[EffectiveRole, str] = {
    "editor": "You have view access only",
    "owner": "Only the owner can do this",
    "viewer": "You don't have access to this document",
}
NOT_FOUND = "Document not found or you don't have access"


def get_role(session: Session, doc: Document, user: User) -> EffectiveRole | None:
    if doc.owner_id == user.id:
        return "owner"
    share = session.exec(
        select(DocumentShare).where(
            DocumentShare.document_id == doc.id, DocumentShare.user_id == user.id
        )
    ).first()
    if share is None:
        return None
    return "editor" if Role(share.role) is Role.editor else "viewer"


def require_role(
    session: Session, doc_id: int, user: User, minimum: EffectiveRole
) -> tuple[Document, EffectiveRole]:
    """Load the document if `user` has at least `minimum` role, else raise 404/403."""
    doc = session.get(Document, doc_id)
    role = get_role(session, doc, user) if doc else None
    if doc is None or role is None:
        raise HTTPException(status_code=404, detail=NOT_FOUND)
    if _RANK[role] < _RANK[minimum]:
        raise HTTPException(status_code=403, detail=_FORBIDDEN_MESSAGE[minimum])
    return doc, role
