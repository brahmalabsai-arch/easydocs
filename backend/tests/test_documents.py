from sqlmodel import Session

from app.models import User
from app.seed import seed
from tests.conftest import ClientFactory

RICH = "<h1>Title</h1><p><strong>b</strong> <em>i</em> <u>u</u></p><ul><li><p>one</p></li></ul><ol><li><p>two</p></li></ol>"


def test_create_defaults_and_lists(client_for: ClientFactory) -> None:
    carol = client_for("carol")
    before = carol.get("/api/documents").json()
    assert before["owned"] == []
    assert [(d["title"], d["my_role"]) for d in before["shared"]] == [
        ("Welcome to EasyDocs", "viewer")
    ]
    res = carol.post("/api/documents")
    assert res.status_code == 201
    doc = res.json()
    assert (doc["title"], doc["version"], doc["my_role"], doc["content_html"]) == (
        "Untitled document",
        1,
        "owner",
        "",
    )
    assert doc["updated_at"].endswith("+00:00")
    assert [d["id"] for d in carol.get("/api/documents").json()["owned"]] == [doc["id"]]


def test_save_roundtrip_preserves_formatting(client_for: ClientFactory) -> None:
    alice = client_for("alice")
    doc_id = alice.post("/api/documents").json()["id"]
    res = alice.patch(
        f"/api/documents/{doc_id}", json={"version": 1, "title": "  Notes  ", "content_html": RICH}
    )
    assert res.status_code == 200
    body = res.json()
    assert body["version"] == 2
    assert body["title"] == "Notes"
    reopened = alice.get(f"/api/documents/{doc_id}").json()
    for tag in ("<h1>", "<strong>", "<em>", "<u>", "<ul>", "<ol>", "<li>"):
        assert tag in reopened["content_html"]


def test_stale_version_conflict(client_for: ClientFactory) -> None:
    alice = client_for("alice")
    doc_id = alice.post("/api/documents").json()["id"]
    assert (
        alice.patch(
            f"/api/documents/{doc_id}", json={"version": 1, "content_html": "<p>a</p>"}
        ).status_code
        == 200
    )
    res = alice.patch(f"/api/documents/{doc_id}", json={"version": 1, "content_html": "<p>b</p>"})
    assert res.status_code == 409
    assert res.json()["current_version"] == 2
    assert "changed by someone else" in res.json()["detail"]
    assert alice.get(f"/api/documents/{doc_id}").json()["content_html"] == "<p>a</p>"


def test_patch_requires_version(client_for: ClientFactory) -> None:
    alice = client_for("alice")
    doc_id = alice.post("/api/documents").json()["id"]
    res = alice.patch(f"/api/documents/{doc_id}", json={"title": "x"})
    assert res.status_code == 422
    assert res.json()["detail"].startswith("version")


def test_xss_is_stripped(client_for: ClientFactory) -> None:
    alice = client_for("alice")
    doc_id = alice.post("/api/documents").json()["id"]
    evil = (
        '<p onclick="steal()">hi<script>alert(1)</script></p>'
        '<iframe src="https://evil.test"></iframe>'
        '<a href="javascript:alert(1)">bad</a><a href="https://ok.test" target="_blank">ok</a>'
        '<img src=x onerror="alert(1)">'
    )
    html = alice.patch(
        f"/api/documents/{doc_id}", json={"version": 1, "content_html": evil}
    ).json()["content_html"]
    for bad in ("script", "onclick", "iframe", "javascript:", "onerror", "<img", "alert(1)"):
        assert bad not in html
    assert "<p>hi</p>" in html
    assert 'href="https://ok.test"' in html


def test_title_validation(client_for: ClientFactory) -> None:
    alice = client_for("alice")
    doc_id = alice.post("/api/documents").json()["id"]
    for bad, msg in (("   ", "Title cannot be empty"), ("x" * 201, "200 characters")):
        res = alice.patch(f"/api/documents/{doc_id}", json={"version": 1, "title": bad})
        assert res.status_code == 422
        assert msg in res.json()["detail"]
    assert alice.post("/api/documents", json={"title": ""}).status_code == 422
    assert alice.get(f"/api/documents/{doc_id}").json()["title"] == "Untitled document"


def test_content_too_large(client_for: ClientFactory) -> None:
    alice = client_for("alice")
    doc_id = alice.post("/api/documents").json()["id"]
    big = "<p>" + "a" * 1_000_001 + "</p>"
    res = alice.patch(f"/api/documents/{doc_id}", json={"version": 1, "content_html": big})
    assert res.status_code == 413
    assert res.json()["detail"] == "Document too large (max 1 MB)"


def test_seed_is_idempotent(client_for: ClientFactory, db: Session) -> None:
    seed(db)
    seed(db)
    from sqlmodel import select

    assert len(db.exec(select(User)).all()) == 4  # 3 seeded + Dave from the fixture
    alice = client_for("alice").get("/api/documents").json()
    assert [d["title"] for d in alice["owned"]] == ["Welcome to EasyDocs"]
    bob = client_for("bob").get("/api/documents").json()
    assert [d["title"] for d in bob["owned"]] == ["Bob's meeting notes"]
    assert [d["title"] for d in bob["shared"]] == ["Welcome to EasyDocs"]


def test_oversized_json_body_rejected(client_for: ClientFactory) -> None:
    alice = client_for("alice")
    doc_id = alice.post("/api/documents").json()["id"]
    huge = "<p>" + "a" * (3 * 1024 * 1024) + "</p>"
    res = alice.patch(f"/api/documents/{doc_id}", json={"version": 1, "content_html": huge})
    assert res.status_code == 413
    assert res.json() == {"detail": "Request is too large"}
