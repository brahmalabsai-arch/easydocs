from sqlmodel import Session, select

from app.models import DocumentShare
from tests.conftest import ClientFactory, user_id


def test_share_lifecycle(client_for: ClientFactory, db: Session) -> None:
    """Alice creates → shares with Bob as viewer → Bob read-only → upgrade → edit → revoke → 404."""
    alice, bob = client_for("alice"), client_for("bob")
    bob_id = user_id(db, "Bob")

    doc = alice.post("/api/documents", json={"title": "Plan"}).json()
    doc_id = doc["id"]
    assert bob.get(f"/api/documents/{doc_id}").status_code == 404

    res = alice.put(f"/api/documents/{doc_id}/shares", json={"user_id": bob_id, "role": "viewer"})
    assert res.status_code == 200
    assert res.json()["role"] == "viewer"

    shared = bob.get("/api/documents").json()["shared"]
    entry = next(d for d in shared if d["id"] == doc_id)
    assert entry["my_role"] == "viewer"
    assert entry["owner"]["name"] == "Alice"

    assert (
        bob.patch(
            f"/api/documents/{doc_id}", json={"version": 1, "content_html": "<p>x</p>"}
        ).status_code
        == 403
    )

    alice.put(f"/api/documents/{doc_id}/shares", json={"user_id": bob_id, "role": "editor"})
    res = bob.patch(
        f"/api/documents/{doc_id}", json={"version": 1, "content_html": "<p>Bob was here</p>"}
    )
    assert res.status_code == 200
    assert res.json()["my_role"] == "editor"

    assert alice.delete(f"/api/documents/{doc_id}/shares/{bob_id}").status_code == 204
    assert bob.get(f"/api/documents/{doc_id}").status_code == 404
    assert all(d["id"] != doc_id for d in bob.get("/api/documents").json()["shared"])


def test_reshare_upserts_without_duplicates(client_for: ClientFactory, db: Session) -> None:
    alice = client_for("alice")
    doc_id = alice.post("/api/documents").json()["id"]
    carol_id = user_id(db, "Carol")
    for role in ("viewer", "editor", "viewer"):
        assert (
            alice.put(
                f"/api/documents/{doc_id}/shares", json={"user_id": carol_id, "role": role}
            ).status_code
            == 200
        )
    shares = alice.get(f"/api/documents/{doc_id}/shares").json()
    assert shares == [
        {
            "user": {"id": carol_id, "name": "Carol", "email": "carol@easydocs.test"},
            "role": "viewer",
        }
    ]
    rows = db.exec(select(DocumentShare).where(DocumentShare.document_id == doc_id)).all()
    assert len(rows) == 1


def test_share_validation(client_for: ClientFactory, db: Session) -> None:
    alice = client_for("alice")
    doc_id = alice.post("/api/documents").json()["id"]
    url = f"/api/documents/{doc_id}/shares"

    res = alice.put(url, json={"user_id": user_id(db, "Alice"), "role": "editor"})
    assert (res.status_code, res.json()["detail"]) == (400, "Owner already has full access")

    res = alice.put(url, json={"user_id": 987654, "role": "editor"})
    assert (res.status_code, res.json()["detail"]) == (404, "User not found")

    res = alice.put(url, json={"user_id": user_id(db, "Bob"), "role": "admin"})
    assert res.status_code == 422
    assert isinstance(res.json()["detail"], str)


def test_owner_delete_cascades_shares(client_for: ClientFactory, db: Session) -> None:
    alice, bob = client_for("alice"), client_for("bob")
    doc_id = alice.post("/api/documents").json()["id"]
    alice.put(
        f"/api/documents/{doc_id}/shares", json={"user_id": user_id(db, "Bob"), "role": "editor"}
    )

    assert alice.delete(f"/api/documents/{doc_id}").status_code == 204
    assert bob.get(f"/api/documents/{doc_id}").status_code == 404
    assert db.exec(select(DocumentShare).where(DocumentShare.document_id == doc_id)).all() == []


def test_share_count_and_user_picker(client_for: ClientFactory) -> None:
    alice = client_for("alice")
    owned = alice.get("/api/documents").json()["owned"]
    welcome = next(d for d in owned if d["title"] == "Welcome to EasyDocs")
    assert welcome["share_count"] == 2
    names = [u["name"] for u in alice.get("/api/users").json()]
    assert "Alice" not in names and {"Bob", "Carol"} <= set(names)
