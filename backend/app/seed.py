"""Idempotent demo data: upsert users by email; sample docs only if the user owns none."""

from sqlmodel import Session, select

from app.models import Document, DocumentShare, Role, User
from app.sanitize import sanitize_html

SEED_USERS = [
    ("alice@easydocs.test", "Alice"),
    ("bob@easydocs.test", "Bob"),
    ("carol@easydocs.test", "Carol"),
]

WELCOME_HTML = """
<h1>Welcome to EasyDocs</h1>
<p>This is a shared document. <strong>Alice</strong> owns it, <strong>Bob</strong> can
<em>edit</em> it and <strong>Carol</strong> can only <u>view</u> it.</p>
<h2>Try it out</h2>
<ul>
  <li>Format text with the toolbar or shortcuts (Ctrl/Cmd + B, I, U).</li>
  <li>Changes save automatically; refresh to see they persist.</li>
  <li>Switch users to see how access changes.</li>
</ul>
<h3>Things to know</h3>
<ol>
  <li>Only the owner can share or delete a document.</li>
  <li>Viewers get a read-only editor.</li>
</ol>
"""

BOB_NOTES_HTML = """
<h1>Meeting notes</h1>
<p><strong>Attendees:</strong> Bob</p>
<ul><li>Review the roadmap</li><li>Plan the next sprint</li></ul>
<p>This document is private to Bob.</p>
"""


def _upsert_user(session: Session, email: str, name: str) -> User:
    user = session.exec(select(User).where(User.email == email)).first()
    if user is None:
        user = User(email=email, name=name)
        session.add(user)
        session.flush()
    return user


def _owns_any(session: Session, user: User) -> bool:
    return session.exec(select(Document.id).where(Document.owner_id == user.id)).first() is not None


def seed(session: Session) -> None:
    alice, bob, _carol = (_upsert_user(session, email, name) for email, name in SEED_USERS)
    assert alice.id is not None and bob.id is not None and _carol.id is not None

    if not _owns_any(session, alice):
        welcome = Document(
            owner_id=alice.id,
            title="Welcome to EasyDocs",
            content_html=sanitize_html(WELCOME_HTML.strip()),
        )
        session.add(welcome)
        session.flush()
        assert welcome.id is not None
        session.add(DocumentShare(document_id=welcome.id, user_id=bob.id, role=Role.editor))
        session.add(DocumentShare(document_id=welcome.id, user_id=_carol.id, role=Role.viewer))

    if not _owns_any(session, bob):
        session.add(
            Document(
                owner_id=bob.id,
                title="Bob's meeting notes",
                content_html=sanitize_html(BOB_NOTES_HTML.strip()),
            )
        )
    session.commit()
