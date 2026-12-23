from fastapi import APIRouter, Depends, status
from sqlmodel import Session

from app import services
from app.db import get_session
from app.models import User
from app.permissions import require_role
from app.schemas import DocCreate, DocList, DocOut, DocPatch
from app.security import get_current_user

router = APIRouter(prefix="/api/documents", tags=["documents"])


@router.get("", response_model=DocList)
def list_documents(
    me: User = Depends(get_current_user), session: Session = Depends(get_session)
) -> DocList:
    return services.list_documents(session, me)


@router.post("", response_model=DocOut, status_code=status.HTTP_201_CREATED)
def create_document(
    body: DocCreate | None = None,
    me: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> DocOut:
    doc = services.create_document(session, me, title=body.title if body else None)
    return services.to_doc_out(session, doc, "owner")


@router.get("/{doc_id}", response_model=DocOut)
def get_document(
    doc_id: int, me: User = Depends(get_current_user), session: Session = Depends(get_session)
) -> DocOut:
    doc, role = require_role(session, doc_id, me, "viewer")
    return services.to_doc_out(session, doc, role)


@router.patch("/{doc_id}", response_model=DocOut)
def patch_document(
    doc_id: int,
    body: DocPatch,
    me: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> DocOut:
    doc, role = require_role(session, doc_id, me, "editor")
    doc = services.update_document(session, doc, body)
    return services.to_doc_out(session, doc, role)


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    doc_id: int, me: User = Depends(get_current_user), session: Session = Depends(get_session)
) -> None:
    doc, _ = require_role(session, doc_id, me, "owner")
    services.delete_document(session, doc)
