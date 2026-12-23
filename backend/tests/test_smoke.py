from app.config import normalize_database_url
from tests.conftest import ClientFactory


def test_health_ok(client_for: ClientFactory) -> None:
    res = client_for(None).get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_unknown_api_route_is_json_404(client_for: ClientFactory) -> None:
    res = client_for(None).get("/api/nope")
    assert res.status_code == 404
    assert "detail" in res.json()


def test_database_url_normalization() -> None:
    neon = "postgres://u:p@ep-x.neon.tech/db?sslmode=require"
    assert (
        normalize_database_url(neon) == "postgresql+psycopg://u:p@ep-x.neon.tech/db?sslmode=require"
    )
    assert normalize_database_url("postgresql://u@h/db").startswith("postgresql+psycopg://")
    assert normalize_database_url("sqlite:///./x.db") == "sqlite:///./x.db"
