import io

import docx  # python-docx, used only to build a real .docx fixture in-test
import pytest

from app.importer import title_from_filename
from tests.conftest import ClientFactory

URL = "/api/documents/import"


def upload(client, name: str, data: bytes):  # type: ignore[no-untyped-def]
    return client.post(URL, files={"file": (name, data, "application/octet-stream")})


def make_docx() -> bytes:
    d = docx.Document()
    d.add_heading("Quarterly plan", level=1)
    p = d.add_paragraph("Ship the ")
    p.add_run("editor").bold = True
    p.add_run(" by ")
    p.add_run("Friday").underline = True
    buf = io.BytesIO()
    d.save(buf)
    return buf.getvalue()


def test_markdown_import(client_for: ClientFactory) -> None:
    alice = client_for("alice")
    md = b"# Roadmap\n\nSome **bold** and *italic*.\n\n- one\n- two\n\n1. first\n2. second\n"
    res = upload(alice, "roadmap.md", md)
    assert res.status_code == 201, res.text
    doc = res.json()
    assert doc["title"] == "roadmap"
    assert doc["my_role"] == "owner"
    for tag in (
        "<h1>Roadmap</h1>",
        "<strong>bold</strong>",
        "<em>italic</em>",
        "<ul>",
        "<ol>",
        "<li>",
    ):
        assert tag in doc["content_html"]
    owned = alice.get("/api/documents").json()["owned"]
    assert doc["id"] in [d["id"] for d in owned]


def test_markdown_extension_alias_and_xss(client_for: ClientFactory) -> None:
    md = b"# Hi\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1)) <img src=x onerror=alert(1)>"
    res = upload(client_for("alice"), "notes.markdown", md)
    assert res.status_code == 201
    html = res.json()["content_html"]
    for bad in ("<script", "javascript:", "onerror", "<img"):
        assert bad not in html


def test_txt_import_paragraphs_and_escaping(client_for: ClientFactory) -> None:
    txt = b"Line one\nLine two\n\nSecond paragraph <b>not bold</b>\r\n\r\n\r\nThird"
    res = upload(client_for("bob"), "notes.txt", txt)
    assert res.status_code == 201
    assert res.json()["content_html"] == (
        "<p>Line one<br>Line two</p><p>Second paragraph &lt;b&gt;not bold&lt;/b&gt;</p><p>Third</p>"
    )


def test_txt_non_utf8_falls_back_to_latin1(client_for: ClientFactory) -> None:
    res = upload(client_for("alice"), "cafe.txt", "Café crème".encode("latin-1"))
    assert res.status_code == 201
    assert "Café crème" in res.json()["content_html"]


def test_docx_import(client_for: ClientFactory) -> None:
    res = upload(client_for("carol"), "Quarterly Plan.docx", make_docx())
    assert res.status_code == 201, res.text
    doc = res.json()
    assert doc["title"] == "Quarterly Plan"
    assert "<h1>Quarterly plan</h1>" in doc["content_html"]
    assert "<strong>editor</strong>" in doc["content_html"]
    assert "<u>Friday</u>" in doc["content_html"]


@pytest.mark.parametrize(
    ("name", "data", "status", "detail"),
    [
        ("scan.pdf", b"%PDF-1.4", 415, "Unsupported file type. Supported: .txt, .md, .docx"),
        ("photo.png", b"\x89PNG", 415, "Unsupported file type. Supported: .txt, .md, .docx"),
        ("noext", b"hello", 415, "Unsupported file type. Supported: .txt, .md, .docx"),
        ("empty.txt", b"", 400, "File is empty"),
        ("blank.md", b"  \n\n  ", 400, "File is empty"),
        ("fake.docx", b"this is not a zip", 422, "Couldn't read this .docx file"),
        ("broken.docx", b"PK\x03\x04garbage", 422, "Couldn't read this .docx file"),
    ],
)
def test_rejections(
    client_for: ClientFactory, name: str, data: bytes, status: int, detail: str
) -> None:
    res = upload(client_for("alice"), name, data)
    assert res.status_code == status
    assert res.json() == {"detail": detail}


def test_oversize_upload_is_413(client_for: ClientFactory) -> None:
    res = upload(client_for("alice"), "big.txt", b"a" * (5 * 1024 * 1024 + 1))
    assert res.status_code == 413
    assert res.json()["detail"] == "File is too large (max 5 MB)"


def test_import_requires_auth(client_for: ClientFactory) -> None:
    assert upload(client_for(None), "a.txt", b"hi").status_code == 401


@pytest.mark.parametrize(
    ("filename", "title"),
    [
        ("C:\\Users\\me\\Desktop\\Report.docx", "Report"),
        ("../../etc/passwd.md", "passwd"),
        ("  spaced   out  name .txt", "spaced out name"),
        (".md", "Imported document"),
        ("x" * 300 + ".txt", "x" * 200),
        ("tab\there\x00.md", "tabhere"),
    ],
)
def test_title_from_filename(filename: str, title: str) -> None:
    assert title_from_filename(filename) == title


def test_huge_upload_rejected_before_parsing(client_for: ClientFactory) -> None:
    res = upload(client_for("alice"), "huge.txt", b"a" * (7 * 1024 * 1024))
    assert res.status_code == 413
    assert res.json() == {"detail": "File is too large (max 5 MB)"}
