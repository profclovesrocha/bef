import ast
import importlib
import sys
from pathlib import Path

from httpx import ASGITransport, AsyncClient

from app.core.config import Settings


def test_settings_sanitizes_quotes_whitespace_and_postgres_url() -> None:
    cfg = Settings(
        app_env=' "production" ',  # type: ignore[arg-type]
        payment_provider=" 'static_pix' ",  # type: ignore[arg-type]
        database_url="postgres://user:pass@ep-cool.neon.tech/neondb?sslmode=require&channel_binding=require",
        pii_hash_salt=' "my-strong-production-salt-123456" ',
        admin_api_key=" my-strong-admin-key-123456 ",
        pix_key=" 71696297478 ",
    )
    assert cfg.app_env == "production"
    assert cfg.payment_provider == "static_pix"
    assert cfg.database_url == "postgresql+asyncpg://user:pass@ep-cool.neon.tech/neondb?ssl=require"
    assert cfg.pii_hash_salt == "my-strong-production-salt-123456"
    assert cfg.admin_api_key == "my-strong-admin-key-123456"
    assert cfg.pix_key == "71696297478"
    cfg.validate_production_safety()


def test_api_index_exports_top_level_app_for_vercel_scanner() -> None:
    api_index_path = Path(__file__).resolve().parents[3] / "api" / "index.py"
    tree = ast.parse(api_index_path.read_text(encoding="utf-8"))
    top_level_imports = [
        alias.name
        for node in tree.body
        if isinstance(node, ast.ImportFrom) and node.module == "app.main"
        for alias in node.names
    ]
    assert "app" in top_level_imports


async def test_api_index_exposes_diagnostic_app_instead_of_crashing_on_bad_env(
    monkeypatch,
) -> None:
    repo_root = str(Path(__file__).resolve().parents[3])
    if repo_root not in sys.path:
        sys.path.insert(0, repo_root)

    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("PII_HASH_SALT", "short")
    monkeypatch.setenv("ADMIN_API_KEY", "short")

    from app.core.config import get_settings

    get_settings.cache_clear()
    sys.modules.pop("api.index", None)
    sys.modules.pop("app.main", None)

    try:
        mod = importlib.import_module("api.index")
        async with AsyncClient(
            transport=ASGITransport(app=mod.app),
            base_url="https://ongcaine.vercel.app",
        ) as client:
            health = await client.get("/api/v1/health")
            assert health.status_code == 503
            assert "PII_HASH_SALT" in health.json()["detail"]

            transparency = await client.get("/api/v1/transparency/summary")
            assert transparency.status_code == 503
            assert "PII_HASH_SALT" in transparency.json()["detail"]
    finally:
        monkeypatch.delenv("VERCEL", raising=False)
        monkeypatch.delenv("APP_ENV", raising=False)
        monkeypatch.delenv("PII_HASH_SALT", raising=False)
        monkeypatch.delenv("ADMIN_API_KEY", raising=False)
        get_settings.cache_clear()
        sys.modules.pop("api.index", None)
        sys.modules.pop("app.main", None)
