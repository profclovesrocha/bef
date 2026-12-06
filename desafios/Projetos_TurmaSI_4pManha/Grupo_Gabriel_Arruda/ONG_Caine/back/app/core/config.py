# Responsabilidade da pasta: centraliza configuração, segurança, logging e regras transversais.
# Responsabilidade deste arquivo: lê, normaliza e valida configurações de execução da API.
from __future__ import annotations

import base64
import json
import os
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_DEFAULT_DEV_SALT = "dev-only-salt-change-in-production"
_BACK_ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


# Remove espaços e aspas externas de valores textuais de ambiente, preservando outros tipos.
def _clean_env_str(value: object) -> object:
    if not isinstance(value, str):
        return value
    cleaned = value.strip()
    if len(cleaned) >= 2 and cleaned[0] == cleaned[-1] and cleaned[0] in {"'", '"'}:
        cleaned = cleaned[1:-1].strip()
    return cleaned


# Centraliza valores tipados e regras de validação usados pelos módulos da aplicação.
# Inclui ambiente, acesso a serviços, segurança, limites de API e configurações de contato.
# firebase_project_id, firebase_database_id, firebase_service_account_json, ....
class Settings(BaseSettings):
    """Typed application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=(".env", str(_BACK_ENV_FILE)),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: Literal["development", "test", "production"] = "development"
    app_name: str = "ONG CAINE API"
    service_name: str = "ong-caine-api"
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    allowed_hosts: str = "*"

    firebase_project_id: str = ""
    firebase_database_id: str = "(default)"
    firebase_service_account_json: str = ""

    payment_provider: Literal["asaas", "static_pix"] = "asaas"
    asaas_api_key: str = ""
    asaas_webhook_token: str = ""
    asaas_base_url: str = ""
    asaas_user_agent: str = "ONG-CAINE-API/1.0"

    pix_key: str = ""
    pix_merchant_name: str = "ONG CAINE"
    pix_merchant_city: str = "JABOATAO DOS GUARARAPES"

    pii_hash_salt: str = _DEFAULT_DEV_SALT
    admin_api_key: str = ""
    max_donation_cents: int = Field(default=1000000, ge=500)
    min_donation_cents: int = Field(default=500, ge=500)
    max_request_body_bytes: int = Field(default=65536, ge=256, le=1048576)
    rate_limit_public: str = "60/minute"

    org_whatsapp_digits: str = "5581983223220"
    org_facebook_url: str = "https://www.facebook.com/ongcaineoficial"
    org_public_email: str = ""
    org_public_phone: str = "+55 81 98322-3220"

    email_provider: Literal["none", "resend", "smtp"] = "none"
    resend_api_key: str = ""
    email_from: str = "ONG CAINE <onboarding@resend.dev>"
    food_donation_notify_email: str = "g.caricchio.si@gmail.com"
    smtp_host: str = ""
    smtp_port: int = Field(default=587, ge=1, le=65535)
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_use_tls: bool = True

# Normaliza opções textuais case-insensitive antes da validação dos campos enumerados.
    @field_validator("app_env", "payment_provider", "email_provider", mode="before")
    @classmethod
    def normalize_enum_env(cls, value: object) -> object:
        cleaned = _clean_env_str(value)
        return cleaned.lower() if isinstance(cleaned, str) else cleaned

# Limpa aspas e espaços dos campos textuais de configuração antes de validá-los.
    @field_validator(
        "allowed_origins",
        "allowed_hosts",
        "firebase_project_id",
        "firebase_database_id",
        "firebase_service_account_json",
        "asaas_api_key",
        "asaas_webhook_token",
        "asaas_base_url",
        "asaas_user_agent",
        "pix_key",
        "pii_hash_salt",
        "admin_api_key",
        "org_whatsapp_digits",
        "org_facebook_url",
        "org_public_email",
        "org_public_phone",
        "resend_api_key",
        "email_from",
        "food_donation_notify_email",
        "smtp_host",
        "smtp_user",
        "smtp_password",
        mode="before",
    )
    @classmethod
    def strip_quotes_and_whitespace(cls, value: object) -> object:
        return _clean_env_str(value)

# Divide a lista configurada de origens CORS e remove entradas vazias/espaços periféricos.
    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

# Divide e normaliza os hosts autorizados pela proteção TrustedHostMiddleware.
    @property
    def trusted_hosts(self) -> list[str]:
        return [host.strip() for host in self.allowed_hosts.split(",") if host.strip()]

# Retorna URL-base explícita ou infere sandbox/produção a partir do prefixo da chave Asaas.
    @property
    def resolved_asaas_base_url(self) -> str:
        """Return explicit ASAAS_BASE_URL or infer production/sandbox URL from key prefix."""
        explicit = self.asaas_base_url.strip().rstrip("/")
        if explicit:
            return explicit
        if self.asaas_api_key.strip().startswith(("$aact_hmlg_", "$aact_sandbox_")):
            return "https://api-sandbox.asaas.com/v3"
        return "https://api.asaas.com/v3"

# Decodifica e valida credenciais Firebase JSON (diretas ou Base64), ou retorna None se ausentes.
    def parse_service_account_info(self) -> dict[str, Any] | None:
        """Decode FIREBASE_SERVICE_ACCOUNT_JSON from raw JSON or Base64 JSON."""
        raw = self.firebase_service_account_json.strip()
        if not raw:
            return None

        decoded_text = raw
        if not raw.startswith("{"):
            try:
                decoded_text = base64.b64decode(raw, validate=True).decode("utf-8")
            except Exception as exc:
                raise ValueError("FIREBASE_SERVICE_ACCOUNT_JSON invalido.") from exc

        try:
            data = json.loads(decoded_text)
        except json.JSONDecodeError as exc:
            raise ValueError("FIREBASE_SERVICE_ACCOUNT_JSON deve conter JSON valido.") from exc

        if not isinstance(data, dict):
            raise ValueError("FIREBASE_SERVICE_ACCOUNT_JSON deve ser um objeto JSON.")

        required_keys = ("project_id", "client_email", "private_key")
        if any(not isinstance(data.get(k), str) or not data[k].strip() for k in required_keys):
            raise ValueError("FIREBASE_SERVICE_ACCOUNT_JSON incompleto.")

        private_key = str(data["private_key"])
        if "\\n" in private_key and "\n" not in private_key:
            data["private_key"] = private_key.replace("\\n", "\n")
        return data

# Informa se GOOGLE_APPLICATION_CREDENTIALS aponta para um arquivo existente.
    @property
    def has_google_application_credentials_file(self) -> bool:
        gac_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
        return bool(gac_path) and Path(gac_path).is_file()

# Detecta se a variável de ambiente do emulador Firestore está configurada.
    @property
    def has_firestore_emulator(self) -> bool:
        return bool(os.getenv("FIRESTORE_EMULATOR_HOST", "").strip())

# Interrompe a inicialização de produção quando banco, segredos ou provedor não estão seguros.
    def validate_production_safety(self) -> None:
        if self.app_env != "production":
            return
        if not self.firebase_project_id.strip():
            raise RuntimeError("FIREBASE_PROJECT_ID obrigatorio em producao.")
        has_sa = bool(self.firebase_service_account_json.strip())
        if not has_sa and not self.has_google_application_credentials_file:
            raise RuntimeError(
                "FIREBASE_SERVICE_ACCOUNT_JSON ou GOOGLE_APPLICATION_CREDENTIALS "
                "obrigatorio em producao."
            )
        if has_sa:
            try:
                self.parse_service_account_info()
            except ValueError as exc:
                raise RuntimeError(f"FIREBASE_SERVICE_ACCOUNT_JSON invalido: {exc}") from exc

        if self.pii_hash_salt == _DEFAULT_DEV_SALT or len(self.pii_hash_salt.strip()) < 16:
            raise RuntimeError("PII_HASH_SALT inseguro ou ausente em producao.")
        if len(self.admin_api_key.strip()) < 16:
            raise RuntimeError("ADMIN_API_KEY insegura ou ausente em producao.")
        if self.payment_provider == "asaas":
            has_asaas = bool(self.asaas_api_key and self.asaas_webhook_token)
            if not has_asaas and not self.pix_key.strip():
                raise RuntimeError("Credenciais Asaas ou PIX_KEY obrigatorias em producao.")
        elif not self.pix_key.strip():
            raise RuntimeError("PIX_KEY obrigatoria em producao no modo static_pix.")


# Cria e reutiliza a instância tipada de configurações carregada do ambiente.
@lru_cache
def get_settings() -> Settings:
    return Settings()
