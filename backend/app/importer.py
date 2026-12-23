"""File import: .txt / .md / .markdown / .docx → sanitized HTML + title.

See docs/02_ARCHITECTURE.md §7 (import pipeline).
"""

import html
import io
import re
import unicodedata
from pathlib import PurePosixPath

import mammoth
import markdown

from app.models import TITLE_MAX
from app.sanitize import sanitize_html

ALLOWED_EXTENSIONS = (".txt", ".md", ".markdown", ".docx")
SUPPORTED_LABEL = ".txt, .md, .docx"
FALLBACK_TITLE = "Imported document"


class ImportRejected(Exception):
    """Raised for any file we refuse; carries the HTTP status and a user-facing message."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def _basename(filename: str) -> str:
    # Browsers may send "C:\fakepath\x.md" or "dir/x.md"; keep only the last segment.
    return PurePosixPath(filename.replace("\\", "/")).name


def _split_ext(filename: str) -> tuple[str, str]:
    """('report', '.md') — unlike pathlib, '.md' alone counts as an extension, not a dotfile."""
    name = _basename(filename)
    stem, dot, ext = name.rpartition(".")
    return (stem, f".{ext.lower()}") if dot else (name, "")


def extension_of(filename: str) -> str:
    return _split_ext(filename)[1]


def title_from_filename(filename: str) -> str:
    stem = _split_ext(filename)[0]
    stem = "".join(ch for ch in stem if unicodedata.category(ch)[0] != "C")  # drop control chars
    stem = re.sub(r"\s+", " ", stem).strip()
    return stem[:TITLE_MAX].strip() or FALLBACK_TITLE


def check_extension(filename: str) -> str:
    ext = extension_of(filename)
    if ext not in ALLOWED_EXTENSIONS:
        raise ImportRejected(415, f"Unsupported file type. Supported: {SUPPORTED_LABEL}")
    return ext


def decode_text(data: bytes) -> str:
    """UTF-8 (BOM tolerated), falling back to latin-1, which can decode any byte sequence."""
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("latin-1")
    return text.replace("\r\n", "\n").replace("\r", "\n")


def txt_to_html(text: str) -> str:
    blocks = [b.strip("\n") for b in re.split(r"\n[ \t]*\n", text)]
    paragraphs = [
        "<p>" + "<br>".join(html.escape(line) for line in block.split("\n")) + "</p>"
        for block in blocks
        if block.strip()
    ]
    return "".join(paragraphs)


def md_to_html(text: str) -> str:
    return markdown.markdown(text, extensions=["extra", "sane_lists"])


def docx_to_html(data: bytes) -> str:
    if not data.startswith(b"PK"):  # .docx is a zip container
        raise ImportRejected(422, "Couldn't read this .docx file")
    try:
        # mammoth drops underline by default ("u => u" keeps it; the editor supports <u>).
        return str(mammoth.convert_to_html(io.BytesIO(data), style_map="u => u").value)
    except Exception as exc:  # mammoth raises a variety of zip/xml errors on bad input
        raise ImportRejected(422, "Couldn't read this .docx file") from exc


def convert(filename: str, data: bytes) -> tuple[str, str]:
    """Return (title, sanitized_html). Raises ImportRejected for anything we can't accept."""
    ext = check_extension(filename)
    if not data:
        raise ImportRejected(400, "File is empty")

    if ext == ".docx":
        raw_html = docx_to_html(data)
    else:
        text = decode_text(data)
        if not text.strip():
            raise ImportRejected(400, "File is empty")
        raw_html = txt_to_html(text) if ext == ".txt" else md_to_html(text)

    return title_from_filename(filename), sanitize_html(raw_html)
