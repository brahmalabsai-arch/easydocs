from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import Column, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlmodel import Field, SQLModel

TITLE_MAX = 200
DEFAULT_TITLE = "Untitled document"


def utcnow() -> datetime:
    """Naive UTC timestamp (stored the same way on SQLite and Postgres)."""
    return datetime.now(UTC).replace(tzinfo=None)


class Role(StrEnum):
    viewer = "viewer"
    editor = "editor"


class User(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True, max_length=255)
    name: str = Field(max_length=100)
    created_at: datetime = Field(default_factory=utcnow)


class Document(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    owner_id: int = Field(foreign_key="user.id", index=True)
    title: str = Field(default=DEFAULT_TITLE, max_length=TITLE_MAX)
    content_html: str = Field(default="", sa_column=Column(Text, nullable=False, default=""))
    version: int = Field(default=1)
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow, index=True)


class DocumentShare(SQLModel, table=True):
    __tablename__ = "document_share"
    __table_args__ = (UniqueConstraint("document_id", "user_id", name="uq_share_doc_user"),)

    id: int | None = Field(default=None, primary_key=True)
    document_id: int = Field(
        sa_column=Column(
            Integer, ForeignKey("document.id", ondelete="CASCADE"), nullable=False, index=True
        )
    )
    user_id: int = Field(foreign_key="user.id", index=True)
    # Plain string column (not a native PG enum) so the schema stays portable.
    role: Role = Field(sa_column=Column(String(10), nullable=False))
    created_at: datetime = Field(default_factory=utcnow)
