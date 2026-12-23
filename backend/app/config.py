from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = BACKEND_DIR.parent


def normalize_database_url(url: str) -> str:
    """Make Neon/Heroku-style URLs usable by SQLAlchemy + psycopg 3.

    `postgres://` and `postgresql://` → `postgresql+psycopg://`. Query params
    such as `sslmode=require` are left untouched.
    """
    url = url.strip()
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix) :]
    return url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(REPO_DIR / ".env", BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = "sqlite:///./easydocs.db"
    secret_key: str = "dev-insecure-secret-change-me"
    cookie_secure: bool = False
    max_upload_mb: int = 5
    frontend_dist: Path = REPO_DIR / "frontend" / "dist"

    @field_validator("database_url")
    @classmethod
    def _normalize_db_url(cls, v: str) -> str:
        return normalize_database_url(v)

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    return Settings()
