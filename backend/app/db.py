from collections.abc import Iterator
from typing import Any

from sqlalchemy import Engine, event
from sqlmodel import Session, SQLModel, create_engine

from app.config import get_settings


def _enable_sqlite_fks(dbapi_conn: Any, _record: Any) -> None:
    # SQLite ignores ON DELETE CASCADE unless foreign keys are switched on per connection.
    cur = dbapi_conn.cursor()
    cur.execute("PRAGMA foreign_keys=ON")
    cur.close()


def make_engine(url: str, **kwargs: Any) -> Engine:
    if url.startswith("sqlite"):
        eng = create_engine(url, connect_args={"check_same_thread": False}, **kwargs)
        event.listen(eng, "connect", _enable_sqlite_fks)
        return eng
    # pool_pre_ping: Neon drops idle connections; re-validate before use.
    return create_engine(url, pool_pre_ping=True, pool_recycle=300, **kwargs)


engine = make_engine(get_settings().database_url)


def create_db_and_tables(eng: Engine) -> None:
    from app import models  # noqa: F401  (register tables on the metadata)

    SQLModel.metadata.create_all(eng)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
