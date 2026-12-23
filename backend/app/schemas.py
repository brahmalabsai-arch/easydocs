from datetime import UTC, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, PlainSerializer, field_validator

from app.models import TITLE_MAX, Role


def _iso_utc(dt: datetime) -> str:
    return (dt if dt.tzinfo else dt.replace(tzinfo=UTC)).isoformat()


UTCDateTime = Annotated[datetime, PlainSerializer(_iso_utc, return_type=str)]
MyRole = Literal["owner", "editor", "viewer"]


def clean_title(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    if not value:
        raise ValueError("Title cannot be empty")
    if len(value) > TITLE_MAX:
        raise ValueError(f"Title must be {TITLE_MAX} characters or fewer")
    return value


# ---- users / auth ----
class UserOut(BaseModel):
    id: int
    name: str
    email: str


class UserRef(BaseModel):
    id: int
    name: str


class LoginIn(BaseModel):
    user_id: int


# ---- documents ----
class DocCreate(BaseModel):
    title: str | None = None

    _title = field_validator("title")(clean_title)


class DocPatch(BaseModel):
    version: int
    title: str | None = None
    content_html: str | None = None

    _title = field_validator("title")(clean_title)


class DocOut(BaseModel):
    id: int
    title: str
    content_html: str
    version: int
    created_at: UTCDateTime
    updated_at: UTCDateTime
    my_role: MyRole
    owner: UserRef


class DocSummary(BaseModel):
    id: int
    title: str
    updated_at: UTCDateTime
    my_role: MyRole
    owner: UserRef
    share_count: int | None = Field(default=None, description="Only set for documents you own")


class DocList(BaseModel):
    owned: list[DocSummary]
    shared: list[DocSummary]


# ---- shares ----
class ShareIn(BaseModel):
    user_id: int
    role: Role


class ShareOut(BaseModel):
    user: UserOut
    role: Role
