"""Konfigurasi produksi: URL Neon/PostgreSQL, penjaga secret, cookie Secure, error tanpa detail internal."""

import pytest
from httpx import ASGITransport, AsyncClient
from starlette.requests import Request

from app.core.config import DEV_JWT_SECRET, Settings
from app.main import app

STRONG = "x" * 48
NEON = "postgresql://kartesia_owner:pw-rahasia@ep-cool-name-123.ap-southeast-1.aws.neon.tech/kartesia"


def make(**kw: object) -> Settings:
    return Settings(_env_file=None, **kw)  # type: ignore[call-arg]


def test_neon_url_becomes_asyncpg_with_ssl() -> None:
    s = make(database_url=NEON + "?sslmode=require&channel_binding=require")
    assert s.sqlalchemy_url == NEON.replace("postgresql://", "postgresql+asyncpg://")
    assert s.db_connect_args == {"ssl": "require"}


def test_render_style_postgres_prefix_and_extra_params_kept() -> None:
    s = make(database_url="postgres://u:p@db.example.com:5432/app?application_name=kartesia")
    assert s.sqlalchemy_url == "postgresql+asyncpg://u:p@db.example.com:5432/app?application_name=kartesia"
    assert s.db_connect_args == {}


def test_neon_pooler_disables_prepared_statement_cache() -> None:
    s = make(database_url="postgresql://u:p@ep-x-123-pooler.eu-central-1.aws.neon.tech/db?sslmode=require")
    assert "prepared_statement_cache_size=0" in s.sqlalchemy_url
    assert s.db_connect_args == {"ssl": "require", "statement_cache_size": 0}


def test_sqlite_and_explicit_drivers_untouched() -> None:
    assert make(database_url="sqlite+aiosqlite:///./dev.db").sqlalchemy_url == "sqlite+aiosqlite:///./dev.db"
    url = "postgresql+psycopg://u@localhost/db"
    assert make(database_url=url).sqlalchemy_url == url
    assert make(database_url=url).db_connect_args == {}


def test_development_has_no_production_problems() -> None:
    s = make(app_env="development", jwt_secret=DEV_JWT_SECRET)
    assert s.production_problems() == [] and s.cookie_secure is False


def test_production_rejects_weak_secret_sqlite_and_wildcard_cors() -> None:
    s = make(app_env="production", jwt_secret=DEV_JWT_SECRET, database_url="sqlite+aiosqlite:///x.db", cors_origins="*")
    problems = s.production_problems()
    assert len(problems) == 3
    joined = " ".join(problems)
    assert "JWT_SECRET" in joined and "DATABASE_URL" in joined and "CORS_ORIGINS" in joined
    assert DEV_JWT_SECRET not in joined  # nilai secret tidak pernah ditampilkan
    assert make(app_env="production", jwt_secret="pendek", database_url=NEON).production_problems()


def test_production_ok_and_cookie_forced_secure() -> None:
    s = make(app_env="production", jwt_secret=STRONG, database_url=NEON, cookie_secure=False)
    assert s.production_problems() == []
    assert s.cookie_secure is True


async def test_unexpected_error_returns_generic_json() -> None:
    async def boom() -> None:
        raise RuntimeError("detail internal: password=rahasia")

    app.add_api_route("/__uji_galat", boom, methods=["POST"])
    try:
        transport = ASGITransport(app=app, raise_app_exceptions=False)
        async with AsyncClient(transport=transport, base_url="http://test") as c:
            r = await c.post("/__uji_galat")
        assert r.status_code == 500
        assert r.json() == {
            "detail": {"code": "INTERNAL_ERROR", "message": "Terjadi kesalahan pada server. Coba lagi nanti."}
        }
        assert "rahasia" not in r.text
    finally:
        app.router.routes = [rt for rt in app.router.routes if getattr(rt, "path", "") != "/__uji_galat"]


def _request(headers: dict[str, str], client: tuple[str, int] = ("10.0.0.9", 5000)) -> Request:

    raw = [(k.lower().encode(), v.encode()) for k, v in headers.items()]
    return Request({"type": "http", "method": "POST", "path": "/", "headers": raw, "client": client})


def test_serverless_flag_from_vercel_env() -> None:
    assert make(vercel="1").is_serverless is True
    assert make().is_serverless is False


def test_client_ip_trusts_forwarded_for_only_on_vercel(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.core import ratelimit

    req = _request({"X-Forwarded-For": "198.51.100.7, 10.1.1.1"})
    monkeypatch.setattr(ratelimit, "get_settings", lambda: make())
    assert ratelimit.client_ip(req) == "10.0.0.9"  # di luar Vercel: header diabaikan (bisa dipalsukan)
    monkeypatch.setattr(ratelimit, "get_settings", lambda: make(vercel="1"))
    assert ratelimit.client_ip(req) == "198.51.100.7"  # Vercel menimpa header ini dengan IP asli
    assert ratelimit.client_ip(_request({})) == "10.0.0.9"
