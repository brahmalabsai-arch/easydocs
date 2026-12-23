from typing import BinaryIO

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlmodel import Session

from app import importer, services
from app.config import get_settings
from app.db import get_session
from app.models import User
from app.schemas import DocOut
from app.security import get_current_user

router = APIRouter(prefix="/api/documents", tags=["import"])

_CHUNK = 64 * 1024


def _read_capped(stream: BinaryIO, max_bytes: int) -> bytes:
    """Read at most max_bytes + 1 so an oversize upload is rejected without loading it all."""
    buf = bytearray()
    while chunk := stream.read(_CHUNK):
        buf.extend(chunk)
        if len(buf) > max_bytes:
            raise importer.ImportRejected(
                413, f"File is too large (max {max_bytes // (1024 * 1024)} MB)"
            )
    return bytes(buf)


@router.post("/import", response_model=DocOut, status_code=status.HTTP_201_CREATED)
def import_document(
    file: UploadFile = File(...),
    me: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> DocOut:
    """Plain `def`: FastAPI runs it in a worker thread, so file + DB I/O don't block the loop."""
    filename = file.filename or ""
    try:
        importer.check_extension(filename)
        data = _read_capped(file.file, get_settings().max_upload_mb * 1024 * 1024)
        title, html = importer.convert(filename, data)
    except importer.ImportRejected as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from None
    doc = services.create_document(session, me, title=title, content_html=html)
    return services.to_doc_out(session, doc, "owner")
