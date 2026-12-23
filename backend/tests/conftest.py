from collections.abc import Callable, Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, select

from app.db import create_db_and_tables, get_session, make_engine
from app.main import app
from app.models import Document, User
from app.seed import seed

ClientFactory = Callable[[str | None], TestClient]


@pytest.fixture
def engine() -> Engine:
    """Fresh in-memory SQLite per test, seeded, plus a stranger 'Dave' with no access."""
    eng = make_engine("sqlite://", poolclass=StaticPool)
    create_db_and_tables(eng)
    with Session(eng) as s:
        seed(s)
        s.add(User(email="dave@easydocs.test", name="Dave"))
        s.commit()
    return eng


@pytest.fixture
def db(engine: Engine) -> Iterator[Session]:
    with Session(engine) as s:
        yield s


@pytest.fixture
def client_for(engine: Engine) -> Iterator[ClientFactory]:
    """client_for("alice") → TestClient logged in as Alice; client_for(None) → anonymous.

    TestClient is used without `with`, so the app's real startup (file DB) never runs.
    """

    def _session() -> Iterator[Session]:
        with Session(engine) as s:
            yield s

    app.dependency_overrides[get_session] = _session

    def make(name: str | None) -> TestClient:
        c = TestClient(app)
        if name is not None:
            with Session(engine) as s:
                user = s.exec(select(User).where(User.name == name.capitalize())).one()
            res = c.post("/api/auth/login", json={"user_id": user.id})
            assert res.status_code == 200, res.text
        return c

    yield make
    app.dependency_overrides.clear()


def doc_id_by_title(db: Session, title: str) -> int:
    doc = db.exec(select(Document).where(Document.title == title)).one()
    assert doc.id is not None
    return doc.id


def user_id(db: Session, name: str) -> int:
    u = db.exec(select(User).where(User.name == name)).one()
    assert u.id is not None
    return u.id
