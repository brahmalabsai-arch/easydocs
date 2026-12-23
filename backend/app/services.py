"""Document & share operations. Routers authorize via permissions.require_role, then call these."""

from fastapi import HTTPException
from sqlalchemy import delete, func, update
from sqlmodel import Session, col, select

from app.errors import VersionConflict
from app.models import DEFAULT_TITLE, Document, DocumentShare, Role, User, utcnow
from app.permissions import EffectiveRole
from app.sanitize import sanitize_html
from app.schemas import DocList, DocOut, DocPatch, DocSummary, ShareOut, UserOut, UserRef

MAX_CONTENT_BYTES = 1_000_000


# ---------- serialization ----------
def _owner_ref(session: Session, doc: Document) -> UserRef:
    owner = session.get(User, doc.owner_id)
    assert owner is not None and owner.id is not None
    return UserRef(id=owner.id, name=owner.name)


def to_doc_out(session: Session, doc: Document, role: EffectiveRole) -> DocOut:
    assert doc.id is not None
    return DocOut(
        id=doc.id,
        title=doc.title,
        content_html=doc.content_html,
        version=doc.version,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
        my_role=role,
        owner=_owner_ref(session, doc),
    )


# ---------- documents ----------
def check_content_size(html: str) -> None:
    if len(html.encode("utf-8")) > MAX_CONTENT_BYTES:
        raise HTTPException(status_code=413, detail="Document too large (max 1 MB)")


def create_document(
    session: Session, owner: User, title: str | None = None, content_html: str = ""
) -> Document:
    assert owner.id is not None
    check_content_size(content_html)
    doc = Document(
        owner_id=owner.id,
        title=title or DEFAULT_TITLE,
        content_html=sanitize_html(content_html),
    )
    session.add(doc)
    session.commit()
    session.refresh(doc)
    return doc


def list_documents(session: Session, me: User) -> DocList:
    assert me.id is not None
    owned = session.exec(
        select(Document).where(Document.owner_id == me.id).order_by(col(Document.updated_at).desc())
    ).all()
    counts: dict[int, int] = dict(
        session.exec(  # type: ignore[arg-type]
            select(DocumentShare.document_id, func.count())
            .where(col(DocumentShare.document_id).in_([d.id for d in owned]))
            .group_by(DocumentShare.document_id)
        ).all()
    )
    me_ref = UserRef(id=me.id, name=me.name)
    owned_out = [
        DocSummary(
            id=d.id,  # type: ignore[arg-type]
            title=d.title,
            updated_at=d.updated_at,
            my_role="owner",
            owner=me_ref,
            share_count=counts.get(d.id, 0),  # type: ignore[arg-type]
        )
        for d in owned
    ]

    shared_rows = session.exec(
        select(Document, DocumentShare.role, User)
        .join(DocumentShare, col(DocumentShare.document_id) == Document.id)
        .join(User, col(User.id) == Document.owner_id)
        .where(DocumentShare.user_id == me.id)
        .order_by(col(Document.updated_at).desc())
    ).all()
    shared_out = [
        DocSummary(
            id=d.id,  # type: ignore[arg-type]
            title=d.title,
            updated_at=d.updated_at,
            my_role=Role(role).value,  # type: ignore[arg-type]
            owner=UserRef(id=owner.id, name=owner.name),  # type: ignore[arg-type]
        )
        for d, role, owner in shared_rows
    ]
    return DocList(owned=owned_out, shared=shared_out)


def update_document(session: Session, doc: Document, patch: DocPatch) -> Document:
    """Apply a PATCH with optimistic concurrency: only succeeds if `patch.version` is current."""
    if patch.version != doc.version:
        raise VersionConflict(doc.version)

    values: dict[str, object] = {}
    if patch.title is not None:
        values["title"] = patch.title
    if patch.content_html is not None:
        check_content_size(patch.content_html)
        values["content_html"] = sanitize_html(patch.content_html)
    if not values:
        return doc

    # Conditional UPDATE closes the race between the check above and the write.
    result = session.connection().execute(
        update(Document)
        .where(col(Document.id) == doc.id, col(Document.version) == patch.version)
        .values(**values, version=Document.version + 1, updated_at=utcnow())
    )
    if result.rowcount == 0:
        session.rollback()
        current = session.get(Document, doc.id)
        if current is None:
            raise HTTPException(
                status_code=404, detail="Document not found or you don't have access"
            )
        raise VersionConflict(current.version)
    session.commit()
    session.refresh(doc)
    return doc


def delete_document(session: Session, doc: Document) -> None:
    # Explicit share cleanup as well as ON DELETE CASCADE, so it works on any backend.
    session.connection().execute(
        delete(DocumentShare).where(col(DocumentShare.document_id) == doc.id)
    )
    session.delete(doc)
    session.commit()


# ---------- shares ----------
def list_shares(session: Session, doc: Document) -> list[ShareOut]:
    rows = session.exec(
        select(DocumentShare, User)
        .join(User, col(User.id) == DocumentShare.user_id)
        .where(DocumentShare.document_id == doc.id)
        .order_by(col(User.name))
    ).all()
    return [
        ShareOut(user=UserOut(id=u.id, name=u.name, email=u.email), role=Role(s.role))  # type: ignore[arg-type]
        for s, u in rows
    ]


def upsert_share(session: Session, doc: Document, user_id: int, role: Role) -> ShareOut:
    if user_id == doc.owner_id:
        raise HTTPException(status_code=400, detail="Owner already has full access")
    target = session.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="User not found")
    share = session.exec(
        select(DocumentShare).where(
            DocumentShare.document_id == doc.id, DocumentShare.user_id == user_id
        )
    ).first()
    if share is None:
        share = DocumentShare(document_id=doc.id, user_id=user_id, role=role)  # type: ignore[arg-type]
        session.add(share)
    else:
        share.role = role
    session.commit()
    return ShareOut(user=UserOut(id=user_id, name=target.name, email=target.email), role=role)


def revoke_share(session: Session, doc: Document, user_id: int) -> None:
    """Idempotent: revoking a user who has no share is a no-op."""
    session.connection().execute(
        delete(DocumentShare).where(
            col(DocumentShare.document_id) == doc.id, col(DocumentShare.user_id) == user_id
        )
    )
    session.commit()
