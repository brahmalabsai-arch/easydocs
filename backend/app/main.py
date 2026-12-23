import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlmodel import Session

from app.config import get_settings
from app.db import create_db_and_tables, engine, get_session
from app.errors import install_error_handlers
from app.limits import install_body_limit
from app.routers import auth, documents, imports, shares, users
from app.seed import seed

log = logging.getLogger("uvicorn.error")


def mount_frontend(app: FastAPI, dist: Path) -> None:
    """Serve the built SPA: /assets as static files, everything else → index.html."""
    index = dist / "index.html"
    assets = dist / "assets"
    if assets.is_dir():
        app.mount("/assets", StaticFiles(directory=assets), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def spa_fallback(full_path: str) -> FileResponse:
        if full_path.startswith("api/") or full_path == "api":
            raise HTTPException(status_code=404, detail="Not found")
        candidate = (dist / full_path).resolve()
        # Real top-level files (favicon etc.), never escaping dist.
        if full_path and candidate.is_file() and dist.resolve() in candidate.parents:
            return FileResponse(candidate)
        if not index.is_file():
            raise HTTPException(
                status_code=404,
                detail="Frontend not built. Run `npm run build` in frontend/.",
            )
        return FileResponse(index)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    url = engine.url
    log.info("Database: %s (host=%s, db=%s)", url.get_backend_name(), url.host or "-", url.database)
    if settings.cookie_secure and settings.secret_key.startswith("dev-insecure"):
        log.warning("SECRET_KEY is the insecure default; set it in the environment")
    create_db_and_tables(engine)
    with Session(engine) as session:
        seed(session)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="EasyDocs",
        version="0.1.0",
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
        lifespan=lifespan,
    )
    install_error_handlers(app)
    install_body_limit(app)

    @app.get("/api/health", tags=["health"])
    def health(session: Session = Depends(get_session)) -> dict[str, str]:
        session.connection().execute(text("SELECT 1"))
        return {"status": "ok"}

    for r in (auth.router, users.router, imports.router, documents.router, shares.router):
        app.include_router(r)

    # Must be registered last so /api routes win.
    mount_frontend(app, settings.frontend_dist)
    return app


app = create_app()
