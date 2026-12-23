"""Role matrix on the seeded doc: Alice=owner, Bob=editor, Carol=viewer, Dave=stranger."""

import pytest
from sqlmodel import Session

from tests.conftest import ClientFactory, doc_id_by_title, user_id

WELCOME = "Welcome to EasyDocs"

# action → expected status for (alice, bob, carol, dave)
MATRIX = {
    "get": (200, 200, 200, 404),
    "patch": (200, 200, 403, 404),
    "delete": (204, 403, 403, 404),
    "list_shares": (200, 403, 403, 404),
    "put_share": (200, 403, 403, 404),
    "revoke_share": (204, 403, 403, 404),
}
ACTORS = ("alice", "bob", "carol", "dave")


@pytest.mark.parametrize(
    ("action", "actor", "expected"),
    [(a, who, MATRIX[a][i]) for a in MATRIX for i, who in enumerate(ACTORS)],
)
def test_role_matrix(
    client_for: ClientFactory, db: Session, action: str, actor: str, expected: int
) -> None:
    doc = doc_id_by_title(db, WELCOME)
    dave = user_id(db, "Dave")
    carol = user_id(db, "Carol")
    c = client_for(actor)
    calls = {
        "get": lambda: c.get(f"/api/documents/{doc}"),
        "patch": lambda: c.patch(f"/api/documents/{doc}", json={"version": 1, "title": "Renamed"}),
        "delete": lambda: c.delete(f"/api/documents/{doc}"),
        "list_shares": lambda: c.get(f"/api/documents/{doc}/shares"),
        "put_share": lambda: c.put(
            f"/api/documents/{doc}/shares", json={"user_id": dave, "role": "viewer"}
        ),
        "revoke_share": lambda: c.delete(f"/api/documents/{doc}/shares/{carol}"),
    }
    res = calls[action]()
    assert res.status_code == expected, res.text
    if expected >= 400:
        assert isinstance(res.json()["detail"], str)


def test_my_role_reported(client_for: ClientFactory, db: Session) -> None:
    doc = doc_id_by_title(db, WELCOME)
    roles = {
        who: client_for(who).get(f"/api/documents/{doc}").json()["my_role"] for who in ACTORS[:3]
    }
    assert roles == {"alice": "owner", "bob": "editor", "carol": "viewer"}


def test_unauthenticated_is_401(client_for: ClientFactory, db: Session) -> None:
    anon = client_for(None)
    assert anon.get("/api/documents").status_code == 401
    assert anon.get(f"/api/documents/{doc_id_by_title(db, WELCOME)}").status_code == 401
    assert anon.get("/api/auth/me").status_code == 401
    assert anon.get("/api/users").status_code == 401


def test_tampered_cookie_is_401_and_cleared(client_for: ClientFactory) -> None:
    c = client_for(None)
    c.cookies.set("easydocs_session", "forged.value.here")
    res = c.get("/api/auth/me")
    assert res.status_code == 401
    assert "easydocs_session" in res.headers.get("set-cookie", "")


def test_cookie_for_deleted_user_is_401(client_for: ClientFactory, db: Session) -> None:
    from app.models import User

    c = client_for("dave")
    db.delete(db.get(User, user_id(db, "Dave")))
    db.commit()
    res = c.get("/api/auth/me")
    assert res.status_code == 401
    assert "easydocs_session" in res.headers.get("set-cookie", "")


@pytest.mark.parametrize("bad_id", ["abc", "999999"])
def test_bad_or_unknown_id_is_404(client_for: ClientFactory, bad_id: str) -> None:
    res = client_for("alice").get(f"/api/documents/{bad_id}")
    assert res.status_code == 404
    assert res.json()["detail"] == "Document not found or you don't have access"
