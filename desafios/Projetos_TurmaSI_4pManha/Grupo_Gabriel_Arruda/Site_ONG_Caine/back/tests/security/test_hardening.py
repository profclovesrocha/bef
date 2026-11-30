import importlib
import sys
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.main import create_app


def test_production_safety_rejects_default_or_missing_secrets() -> None:
    with pytest.raises(RuntimeError, match="PII_HASH_SALT"):
        create_app(
            Settings(
                app_env="production",
                pii_hash_salt="dev-only-salt-change-in-production",
                admin_api_key="a-very-strong-admin-key-123456",
                stripe_secret_key="dummy-stripe-key-for-test",
                stripe_webhook_secret="dummy-webhook-secret-for-test",
            )
        )

    with pytest.raises(RuntimeError, match="ADMIN_API_KEY"):
        create_app(
            Settings(
                app_env="production",
                pii_hash_salt="prod-random-salt-1234567890",
                admin_api_key="",
                stripe_secret_key="dummy-stripe-key-for-test",
                stripe_webhook_secret="dummy-webhook-secret-for-test",
            )
        )


async def test_request_size_limit_returns_413(tmp_path) -> None:
    settings = Settings(
        app_env="test",
        database_url=f"sqlite+aiosqlite:///{tmp_path / 'size.db'}",
        max_request_body_bytes=256,
        pii_hash_salt="test-salt-1234567890",
    )
    app = create_app(settings=settings)
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            oversized = {"message": "x" * 600}
            resp = await client.post("/api/v1/contact", json=oversized)
            assert resp.status_code == 413
    finally:
        await app.state.db.dispose()


async def test_rate_limit_is_actually_enforced_with_429(tmp_path) -> None:
    settings = Settings(
        app_env="test",
        database_url=f"sqlite+aiosqlite:///{tmp_path / 'rate.db'}",
        rate_limit_public="2/minute",
        pii_hash_salt="test-salt-1234567890",
    )
    app = create_app(settings=settings)
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            r1 = await client.get("/api/v1/health")
            r2 = await client.get("/api/v1/health")
            r3 = await client.get("/api/v1/health")
            assert r1.status_code == 200
            assert r2.status_code == 200
            assert r3.status_code == 429
    finally:
        await app.state.db.dispose()


async def test_hsts_header_present_in_production_and_errors_sanitized(tmp_path) -> None:
    settings = Settings(
        app_env="production",
        database_url=f"sqlite+aiosqlite:///{tmp_path / 'prod.db'}",
        pii_hash_salt="prod-salt-1234567890abcdef",
        admin_api_key="prod-admin-key-1234567890abcdef",
        payment_provider="static_pix",
        pix_key="00000000000",
    )
    app = create_app(settings=settings)

    @app.get("/api/v1/_boom_test")
    async def _boom() -> None:
        raise RuntimeError("sensitive internal stack trace")

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app, raise_app_exceptions=False),
            base_url="https://ongcaine.org",
        ) as client:
            health = await client.get("/api/v1/health")
            assert health.status_code == 200
            assert "strict-transport-security" in health.headers

            boom = await client.get("/api/v1/_boom_test")
            assert boom.status_code == 500
            assert boom.json() == {"detail": "Erro interno inesperado."}
    finally:
        await app.state.db.dispose()


def test_vercel_env_uses_tmp_sqlite_and_api_entrypoint_exports_app(monkeypatch) -> None:
    monkeypatch.setenv("VERCEL", "1")
    cfg = Settings()
    assert cfg.database_url == "sqlite+aiosqlite:////tmp/ong_caine.db"

    repo_root = str(Path(__file__).resolve().parents[3])
    if repo_root not in sys.path:
        sys.path.insert(0, repo_root)
    mod = importlib.import_module("api.index")
    assert hasattr(mod, "app")
