from __future__ import annotations

import os
from functools import lru_cache
from typing import Literal
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_DEFAULT_DEV_SALT = "dev-only-salt-change-in-production"
_DEFAULT_SQLITE_URL = "sqlite+aiosqlite:///./ong_caine.db"


def _clean_env_str(value: object) -> object:
    if not isinstance(value, str):
        return value
    cleaned = value.strip()
    if len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in {"'", '"'}:
        cleaned = cleaned[1:-1].strip()
    return cleaned


def _normalize_database_url(raw_url: str) -> str:
    url = str(_clean_env_str(raw_url))
    if url.startswith("postgres://"):
        url = "postgresql+asyncpg://" + url[len("postgres://") :]
    elif url.startswith("postgresql://"):
        url = "postgresql+asyncpg://" + url[len("postgresql://") :]

    if not url.startswith("postgresql+asyncpg://"):
        return url

    parts = urlsplit(url)
    if not parts.query:
        return url
    filtered_params: list[tuple[str, str]] = []
    has_ssl = False
    for key, val in parse_qsl(parts.query, keep_blank_values=True):
        lower = key.lower()
        if lower == "channel_binding":
            continue
        if lower == "sslmode":
            if not has_ssl:
                filtered_params.append(("ssl", val))
                has_ssl = True
            continue
        if lower == "ssl":
            has_ssl = True
        filtered_params.append((key, val))
    return urlunsplit(parts._replace(query=urlencode(filtered_params)))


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

    org_whatsapp_digits: str = "5581983223220"
    org_facebook_url: str = "https://www.facebook.com/ongcaineoficial"
    org_public_email: str = ""
    org_public_phone: str = "+55 81 98322-3220"

    @field_validator("app_env", "payment_provider", mode="before")
    @classmethod
    def normalize_enum_env(cls, value: object) -> object:
        cleaned = _clean_env_str(value)
        return cleaned.lower() if isinstance(cleaned, str) else cleaned

    @field_validator(
        "allowed_origins",
        "allowed_hosts",
        "stripe_secret_key",
        "stripe_webhook_secret",
        "pix_key",
        "pii_hash_salt",
        "admin_api_key",
        "org_whatsapp_digits",
        "org_facebook_url",
        "org_public_email",
        "org_public_phone",
        mode="before",
    )
    @classmethod
    def strip_quotes_and_whitespace(cls, value: object) -> object:
        return _clean_env_str(value)

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_db_url(cls, value: object) -> object:
        if not isinstance(value, str):
            return value
        return _normalize_database_url(value)

    @model_validator(mode="after")
    def use_tmp_sqlite_on_vercel(self) -> Settings:
        if os.getenv("VERCEL") == "1" and self.database_url == _DEFAULT_SQLITE_URL:
            self.database_url = "sqlite+aiosqlite:////tmp/ong_caine.db"
        return self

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
            has_stripe = bool(self.stripe_secret_key and self.stripe_webhook_secret)
            if not has_stripe and not self.pix_key.strip():
                raise RuntimeError("Credenciais Stripe ou PIX_KEY obrigatorias em producao.")
        elif not self.pix_key.strip():
            raise RuntimeError("PIX_KEY obrigatoria em producao no modo static_pix.")


@lru_cache
def get_settings() -> Settings:
    return Settings()
