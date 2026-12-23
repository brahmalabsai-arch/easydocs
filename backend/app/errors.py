"""Consistent error bodies: always {"detail": "<human-readable message>"}."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.permissions import NOT_FOUND


class VersionConflict(Exception):
    def __init__(self, current_version: int) -> None:
        self.current_version = current_version


def _humanize(exc: RequestValidationError) -> str:
    err = exc.errors()[0]
    field = ".".join(str(p) for p in err.get("loc", ()) if p != "body")
    msg = str(err.get("msg", "Invalid request")).removeprefix("Value error, ")
    return f"{field}: {msg}" if field else msg


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        # A malformed path id (e.g. /api/documents/abc) is "not found", not a 422.
        if any(e.get("loc", ("",))[0] == "path" for e in exc.errors()):
            return JSONResponse(status_code=404, content={"detail": NOT_FOUND})
        return JSONResponse(status_code=422, content={"detail": _humanize(exc)})

    @app.exception_handler(VersionConflict)
    async def _conflict(_: Request, exc: VersionConflict) -> JSONResponse:
        return JSONResponse(
            status_code=409,
            content={
                "detail": "This document was changed by someone else. Reload to see the latest.",
                "current_version": exc.current_version,
            },
        )
