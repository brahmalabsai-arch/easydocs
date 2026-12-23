"""Reject oversized requests up front, from the Content-Length header.

The import endpoint and the 1 MB content check enforce the real limits, but only
after the body has been received; this stops obviously huge uploads early.
"""

from collections.abc import Awaitable, Callable

from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse

from app.config import get_settings

IMPORT_PATH = "/api/documents/import"
JSON_BODY_LIMIT = 2 * 1024 * 1024  # PATCH content is capped at 1 MB; leave room for JSON escaping
MULTIPART_OVERHEAD = 64 * 1024


def install_body_limit(app: FastAPI) -> None:
    @app.middleware("http")
    async def _limit(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        length = request.headers.get("content-length")
        if length and length.isdigit():
            if request.url.path == IMPORT_PATH:
                max_mb = get_settings().max_upload_mb
                if int(length) > max_mb * 1024 * 1024 + MULTIPART_OVERHEAD:
                    return JSONResponse(
                        status_code=413, content={"detail": f"File is too large (max {max_mb} MB)"}
                    )
            elif int(length) > JSON_BODY_LIMIT:
                return JSONResponse(status_code=413, content={"detail": "Request is too large"})
        return await call_next(request)
