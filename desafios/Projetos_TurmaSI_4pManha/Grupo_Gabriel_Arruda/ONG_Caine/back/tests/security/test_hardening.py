# Responsabilidade da pasta: contém testes unitários, de integração e de segurança do back-end.
# Responsabilidade: verifica limites, headers e validação de entradas HTTP.
import importlib
import json
import sys
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.db.memory_repository import InMemoryRepository
from app.main import create_app


# _dummy_sa_json: função; não recebe argumentos externos; retorna str.
def _dummy_sa_json() -> str:
    return json.dumps(
        {
            "type": "service_account",
            "project_id": "ong-caine-prod",
            "client_email": "backend@ong-caine-prod.iam.gserviceaccount.com",
            "private_key": "dummy-key-material-for-unit-tests",
        }
    )


# test_production_safety_rejects_default_or_missing_secrets: função; não recebe argumentos
# externos; retorna None.
def test_production_safety_rejects_default_or_missing_secrets() -> None:
    with pytest.raises(RuntimeError, match="PII_HASH_SALT"):
        create_app(
            Settings(
                app_env="production",
                firebase_project_id="ong-caine-prod",
                firebase_service_account_json=_dummy_sa_json(),
                pii_hash_salt="dev-only-salt-change-in-production",
                admin_api_key="a-very-strong-admin-key-123456",
                asaas_api_key="dummy-asaas-key-for-test",
                asaas_webhook_token="dummy-webhook-token-for-test",
            )
        )

    with pytest.raises(RuntimeError, match="ADMIN_API_KEY"):
        create_app(
            Settings(
                app_env="production",
                firebase_project_id="ong-caine-prod",
                firebase_service_account_json=_dummy_sa_json(),
                pii_hash_salt="prod-random-salt-1234567890",
                admin_api_key="",
                asaas_api_key="dummy-asaas-key-for-test",
                asaas_webhook_token="dummy-webhook-token-for-test",
            )
        )


# test_request_size_limit_returns_413: função assíncrona; não recebe argumentos externos;
# retorna None.
async def test_request_size_limit_returns_413() -> None:
    settings = Settings(
        app_env="test",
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
        await app.state.db.close()


# test_rate_limit_is_actually_enforced_with_429: função assíncrona; não recebe argumentos
# externos; retorna None.
async def test_rate_limit_is_actually_enforced_with_429() -> None:
    settings = Settings(
        app_env="test",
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
        await app.state.db.close()


# test_admin_authentication_failures_are_rate_limited_across_routes: função assíncrona; não
# recebe argumentos externos; retorna None.
async def test_admin_authentication_failures_are_rate_limited_across_routes() -> None:
    settings = Settings(
        app_env="test",
        admin_api_key="test-admin-key-1234567890",
        pii_hash_salt="test-salt-1234567890",
    )
    app = create_app(settings=settings)
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            for _ in range(5):
                response = await client.get(
                    "/api/v1/admin/messages",
                    headers={"X-Admin-Key": "invalid"},
                )
                assert response.status_code == 401

            blocked = await client.get(
                "/api/v1/admin/donations",
                headers={"X-Admin-Key": settings.admin_api_key},
            )
            assert blocked.status_code == 429
            assert blocked.headers["Retry-After"] == "60"
    finally:
        await app.state.db.close()


# test_hsts_header_present_in_production_and_errors_sanitized: função assíncrona; não recebe
# argumentos externos;
# retorna None.
async def test_hsts_header_present_in_production_and_errors_sanitized() -> None:
    settings = Settings(
        app_env="production",
        firebase_project_id="ong-caine-prod",
        firebase_service_account_json=_dummy_sa_json(),
        pii_hash_salt="prod-salt-1234567890abcdef",
        admin_api_key="prod-admin-key-1234567890abcdef",
        payment_provider="static_pix",
        pix_key="00000000000",
    )
    app = create_app(settings=settings, db=InMemoryRepository())

# _boom: função assíncrona; não recebe argumentos externos; retorna None.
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
        await app.state.db.close()


# test_vercel_env_exports_app_with_firebase_settings: função; recebe o fixture monkeypatch;
# retorna None.
def test_vercel_env_exports_app_with_firebase_settings(monkeypatch) -> None:
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "ong-caine-prod")
    monkeypatch.setenv("FIREBASE_SERVICE_ACCOUNT_JSON", _dummy_sa_json())
    monkeypatch.setenv("PII_HASH_SALT", "prod-salt-1234567890abcdef")
    monkeypatch.setenv("ADMIN_API_KEY", "prod-admin-key-1234567890abcdef")
    monkeypatch.setenv("PAYMENT_PROVIDER", "static_pix")
    monkeypatch.setenv("PIX_KEY", "71696297478")

    from app.core.config import get_settings

    get_settings.cache_clear()
    sys.modules.pop("api.index", None)
    sys.modules.pop("app.main", None)

    try:
        repo_root = str(Path(__file__).resolve().parents[3])
        if repo_root not in sys.path:
            sys.path.insert(0, repo_root)
        mod = importlib.import_module("api.index")
        assert hasattr(mod, "app")
        assert mod.app.title == "ONG CAINE API"
    finally:
        for key in (
            "VERCEL",
            "APP_ENV",
            "FIREBASE_PROJECT_ID",
            "FIREBASE_SERVICE_ACCOUNT_JSON",
            "PII_HASH_SALT",
            "ADMIN_API_KEY",
            "PAYMENT_PROVIDER",
            "PIX_KEY",
        ):
            monkeypatch.delenv(key, raising=False)
        get_settings.cache_clear()
        sys.modules.pop("api.index", None)
        sys.modules.pop("app.main", None)
