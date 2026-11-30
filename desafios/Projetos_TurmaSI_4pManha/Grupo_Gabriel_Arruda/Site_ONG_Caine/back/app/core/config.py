from __future__ import annotations

import os
from functools import lru_cache
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_DEFAULT_DEV_SALT = "dev-only-salt-change-in-production"
_DEFAULT_SQLITE_URL = "sqlite+aiosqlite:///./ong_caine.db"


class Settings(BaseSettings):
    """Typed application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: Literal["development", "test", "production"] = "development"
    app_name: str = "ONG CAINE API"
    service_name: str = "ong-caine-api"
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    allowed_hosts: str = "*"
    database_url: str = _DEFAULT_SQLITE_URL

    @model_validator(mode="after")
    def use_tmp_sqlite_on_vercel(self) -> Settings:
        if os.getenv("VERCEL") == "1" and self.database_url == _DEFAULT_SQLITE_URL:
            self.database_url = "sqlite+aiosqlite:////tmp/ong_caine.db"
        return self

    payment_provider: Literal["stripe", "static_pix"] = "stripe"
    stripe_secret_key: str = ""
    stripe_webhook_secret: str = ""
    stripe_pix_expires_seconds: int = Field(default=3600, ge=60, le=1209600)

    pix_key: str = ""
    pix_merchant_name: str = "ONG CAINE"
    pix_merchant_city: str = "JABOATAO DOS GUARARAPES"

    pii_hash_salt: str = _DEFAULT_DEV_SALT
    admin_api_key: str = ""
    max_donation_cents: int = Field(default=1000000, ge=100)
    min_donation_cents: int = Field(default=100, ge=100)
    max_request_body_bytes: int = Field(default=65536, ge=256, le=1048576)
    rate_limit_public: str = "60/minute"

    org_whatsapp_digits: str = ""
    org_facebook_url: str = ""
    org_public_email: str = ""
    org_public_phone: str = ""

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

    @property
    def trusted_hosts(self) -> list[str]:
        return [host.strip() for host in self.allowed_hosts.split(",") if host.strip()]

    def validate_production_safety(self) -> None:
        if self.app_env != "production":
            return
        if self.pii_hash_salt == _DEFAULT_DEV_SALT or len(self.pii_hash_salt.strip()) < 16:
            raise RuntimeError("PII_HASH_SALT inseguro ou ausente em producao.")
        if len(self.admin_api_key.strip()) < 16:
            raise RuntimeError("ADMIN_API_KEY insegura ou ausente em producao.")
        if self.payment_provider == "stripe":
            if not self.stripe_secret_key or not self.stripe_webhook_secret:
                raise RuntimeError("Credenciais Stripe obrigatorias em producao.")
        elif not self.pix_key.strip():
            raise RuntimeError("PIX_KEY obrigatoria em producao no modo static_pix.")


@lru_cache
def get_settings() -> Settings:
    return Settings()
