# Responsabilidade da pasta: implementa integrações externas de pagamento e notificação.
# Responsabilidade: integra cobranças, status e webhooks com a API Asaas v3.
from __future__ import annotations

import hashlib
import hmac
import json
from datetime import UTC, datetime, timedelta, timezone
from typing import Any

import httpx

from app.providers.payment_port import PixChargeRequest, PixChargeResult, VerifiedWebhookEvent

_BRT = timezone(timedelta(hours=-3))
_ASAAS_PROD_URL = "https://api.asaas.com/v3"
_ASAAS_SANDBOX_URL = "https://api-sandbox.asaas.com/v3"
_MIN_DYNAMIC_PAYMENT_CENTS = 500

_ASAAS_STATUS_MAP = {
    "RECEIVED": "succeeded",
    "CONFIRMED": "succeeded",
    "RECEIVED_IN_CASH": "succeeded",
    "OVERDUE": "expired",
    "DELETED": "expired",
    "REFUNDED": "failed",
    "REFUND_REQUESTED": "failed",
    "REFUND_IN_PROGRESS": "failed",
    "CHARGEBACK_REQUESTED": "failed",
    "CHARGEBACK_DISPUTE": "failed",
    "AWAITING_CHARGEBACK_REVERSAL": "failed",
    "DUNNING_REQUESTED": "failed",
    "DUNNING_RECEIVED": "failed",
}


# Erro de domínio para falhas HTTP, JSON ou formato inesperado retornados pelo Asaas.
class AsaasApiError(RuntimeError):
    """Raised when the Asaas API rejects a request or returns an unexpected response."""


# Escolhe ambiente sandbox/produção pela chave, permitindo sobrescrita explícita da URL-base.
def resolve_asaas_base_url(api_key: str, explicit_base_url: str = "") -> str:
    """Resolve Asaas v3 base URL from explicit override or API key environment prefix."""
    cleaned = explicit_base_url.strip().rstrip("/")
    if cleaned:
        return cleaned
    normalized_key = api_key.strip()
    if normalized_key.startswith(("$aact_hmlg_", "$aact_sandbox_")):
        return _ASAAS_SANDBOX_URL
    return _ASAAS_PROD_URL


# Converte a expiração textual do Asaas para datetime UTC ou None se ausente/inválida.
def _parse_asaas_expiration(raw_value: Any) -> datetime | None:
    if not isinstance(raw_value, str) or not raw_value.strip():
        return None
    normalized = raw_value.strip().replace(" ", "T")
    try:
        parsed = datetime.fromisoformat(normalized)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=_BRT)
    return parsed.astimezone(UTC)


# Converte a imagem codificada pelo Asaas para data URL PNG, preservando data URLs existentes.
def _format_qr_image_url(raw_image: Any) -> str | None:
    encoded_image = str(raw_image or "").strip()
    if not encoded_image:
        return None
    if encoded_image.startswith("data:image/"):
        return encoded_image
    return f"data:image/png;base64,{encoded_image}"


# Extrai uma descrição legível do corpo de erro ou usa o código HTTP como fallback.
def _extract_asaas_error(response: httpx.Response) -> str:
    try:
        body = response.json()
    except ValueError:
        return f"HTTP {response.status_code}"
    errors = body.get("errors") if isinstance(body, dict) else None
    if isinstance(errors, list) and errors:
        first = errors[0]
        if isinstance(first, dict) and first.get("description"):
            return str(first["description"])
    return f"HTTP {response.status_code}"


# Adaptador da API Asaas v3 que cria cobranças BRL Pix e verifica eventos autenticados.
class AsaasPixProvider:
    """Asaas v3 adapter strictly restricted to BRL Pix charges."""

# Guarda credenciais e parâmetros de transporte sem iniciar uma conexão até a primeira requisição.
    def __init__(
        self,
        *,
        api_key: str,
        webhook_token: str,
        base_url: str = "",
        user_agent: str = "ONG-CAINE-API/1.0",
        timeout_seconds: float = 15.0,
        http_client: httpx.Client | None = None,
    ) -> None:
        self._api_key = api_key.strip()
        self._webhook_token = webhook_token.strip()
        self._base_url = resolve_asaas_base_url(self._api_key, base_url)
        self._user_agent = user_agent.strip() or "ONG-CAINE-API/1.0"
        self._timeout = timeout_seconds
        self._http_client = http_client

# Expõe a URL-base efetiva selecionada para este provedor.
    @property
    def base_url(self) -> str:
        return self._base_url

# Monta cabeçalhos JSON e credenciais exigidos pela API Asaas.
    def _headers(self) -> dict[str, str]:
        return {
            "access_token": self._api_key,
            "User-Agent": self._user_agent,
            "Accept": "application/json",
            "Content-Type": "application/json",
        }

# Executa chamada e valida status/formato JSON antes de retornar os dados.
# _request_json: função; recebe a própria instância (`self`), method (str), path (str); retorna
# dict[str,
# Any].
    def _request_json(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        json_body: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        if self._http_client is not None:
            response = self._execute(
                self._http_client, method, path, params=params, json_body=json_body
            )
        else:
            with httpx.Client(
                base_url=self._base_url,
                headers=self._headers(),
                timeout=self._timeout,
            ) as client:
                response = self._execute(client, method, path, params=params, json_body=json_body)

        if response.status_code >= 400:
            raise AsaasApiError(f"Erro na API Asaas ({_extract_asaas_error(response)}).")

        try:
            data = response.json()
        except ValueError as exc:
            raise AsaasApiError("Resposta JSON invalida da API Asaas.") from exc
        if not isinstance(data, dict):
            raise AsaasApiError("Formato inesperado na resposta da API Asaas.")
        return data

# Envia GET ou POST pelo cliente recebido e converte falhas HTTP em erro específico do provedor.
# _execute: função; recebe a própria instância (`self`), client (httpx.Client), method (str),
# path (str);
# retorna httpx.Response.
    def _execute(
        self,
        client: httpx.Client,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None,
        json_body: dict[str, Any] | None,
    ) -> httpx.Response:
        try:
            if method == "GET":
                return client.get(path, params=params)
            if method == "POST":
                return client.post(path, json=json_body)
            raise ValueError(f"Unsupported HTTP method: {method}")
        except httpx.HTTPError as exc:
            raise AsaasApiError(f"Falha de comunicacao com Asaas: {type(exc).__name__}") from exc

# Localiza ou cadastra o cliente Asaas pelo CPF e retorna seu identificador para a cobrança.
    def _ensure_customer(self, request: PixChargeRequest) -> str:
        if not request.donor_tax_id:
            raise ValueError("CPF obrigatorio para pagamento Pix via Asaas.")

        existing = self._request_json(
            "GET",
            "/customers",
            params={"cpfCnpj": request.donor_tax_id},
        )
        items = existing.get("data")
        if isinstance(items, list) and items:
            first_id = items[0].get("id") if isinstance(items[0], dict) else None
            if first_id:
                return str(first_id)

        payload: dict[str, Any] = {
            "name": request.donor_name or "Doador ONG CAINE",
            "cpfCnpj": request.donor_tax_id,
            "notificationDisabled": True,
        }
        if request.donor_email:
            payload["email"] = request.donor_email

        created = self._request_json("POST", "/customers", json_body=payload)
        customer_id = created.get("id")
        if not customer_id:
            raise AsaasApiError("Asaas nao retornou identificador do cliente.")
        return str(customer_id)

# Reutiliza uma chave Pix ativa ou solicita ao Asaas uma chave EVP para gerar QR estático.
    def _resolve_pix_address_key(self) -> str:
        listed = self._request_json("GET", "/pix/addressKeys")
        items = listed.get("data")
        if isinstance(items, list):
            for entry in items:
                if (
                    isinstance(entry, dict)
                    and entry.get("key")
                    and str(entry.get("status") or "").upper() in {"ACTIVE", ""}
                ):
                    return str(entry["key"])

        created = self._request_json("POST", "/pix/addressKeys", json_body={"type": "EVP"})
        key_val = created.get("key")
        if not key_val:
            raise AsaasApiError("Asaas nao retornou chave Pix para cobranca.")
        return str(key_val)

# Cria QR Pix estático para valores abaixo do mínimo da cobrança dinâmica e mapeia o resultado.
# _create_low_value_pix_qr: função; recebe a própria instância (`self`), request
# (PixChargeRequest); retorna
# PixChargeResult.
    def _create_low_value_pix_qr(self, request: PixChargeRequest) -> PixChargeResult:
        address_key = self._resolve_pix_address_key()
        qr_data = self._request_json(
            "POST",
            "/pix/qrCodes/static",
            json_body={
                "addressKey": address_key,
                "description": "Doacao ONG CAINE",
                "value": round(request.amount_cents / 100, 2),
                "format": "ALL",
                "externalReference": request.idempotency_key[:100],
                "allowsMultiplePayments": False,
            },
        )
        qr_id = str(qr_data.get("id") or "").strip()
        pix_payload = str(qr_data.get("payload") or "").strip()
        if not qr_id or not pix_payload:
            raise AsaasApiError("Asaas nao retornou QR Code Pix.")

        return PixChargeResult(
            provider="asaas",
            provider_payment_id=qr_id,
            pix_copy_paste=pix_payload,
            qr_image_url=_format_qr_image_url(qr_data.get("encodedImage")),
            expires_at=_parse_asaas_expiration(qr_data.get("expirationDate")),
        )

# Cria cobrança Pix dinâmica ou QR estático conforme o valor e retorna os dados de pagamento.
# create_pix_charge: função; recebe a própria instância (`self`), request (PixChargeRequest);
# retorna
# PixChargeResult.
    def create_pix_charge(self, request: PixChargeRequest) -> PixChargeResult:
        if not self._api_key:
            raise ValueError("ASAAS_API_KEY nao configurada.")

        # Asaas /v3/payments rejects values below R$ 5.00;
        # use /v3/pix/qrCodes/static for R$ 1.00-4.99.
        if request.amount_cents < _MIN_DYNAMIC_PAYMENT_CENTS:
            return self._create_low_value_pix_qr(request)

        customer_id = self._ensure_customer(request)
        due_date = datetime.now(_BRT).date().isoformat()
        payment = self._request_json(
            "POST",
            "/payments",
            json_body={
                "customer": customer_id,
                "billingType": "PIX",
                "value": round(request.amount_cents / 100, 2),
                "dueDate": due_date,
                "description": "Doacao ONG CAINE",
                "externalReference": request.idempotency_key[:100],
            },
        )
        payment_id = payment.get("id")
        if not payment_id:
            raise AsaasApiError("Asaas nao retornou identificador da cobranca Pix.")

        qr_data = self._request_json("GET", f"/payments/{payment_id}/pixQrCode")
        pix_payload = str(qr_data.get("payload") or "").strip()
        if not pix_payload:
            raise AsaasApiError("Asaas nao retornou codigo Pix Copia e Cola.")

        return PixChargeResult(
            provider="asaas",
            provider_payment_id=str(payment_id),
            pix_copy_paste=pix_payload,
            qr_image_url=_format_qr_image_url(qr_data.get("encodedImage")),
            expires_at=_parse_asaas_expiration(qr_data.get("expirationDate")),
        )

# Autentica o token do webhook, valida o JSON e extrai IDs/evento para processamento idempotente.
# verify_webhook: função; recebe a própria instância (`self`), payload (bytes), signature (str);
# retorna
# VerifiedWebhookEvent.
    def verify_webhook(self, payload: bytes, signature: str) -> VerifiedWebhookEvent:
        if not self._webhook_token:
            raise ValueError("ASAAS_WEBHOOK_TOKEN nao configurado.")
        if not signature or not hmac.compare_digest(signature.strip(), self._webhook_token):
            raise ValueError("Token webhook Asaas invalido.")

        try:
            decoded = json.loads(payload.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ValueError("Payload webhook Asaas invalido.") from exc

        if not isinstance(decoded, dict):
            raise ValueError("Payload webhook Asaas deve ser um objeto JSON.")

        event_type = str(decoded.get("event") or "").strip()
        if not event_type:
            raise ValueError("Evento webhook Asaas ausente.")

        payment_obj = decoded.get("payment")
        raw_payment_id = payment_obj.get("id") if isinstance(payment_obj, dict) else None
        raw_qr_id = payment_obj.get("pixQrCodeId") if isinstance(payment_obj, dict) else None
        provider_payment_id = str(raw_payment_id) if raw_payment_id else None
        alternate_payment_id = str(raw_qr_id) if raw_qr_id else None

        raw_event_id = str(decoded.get("id") or "").strip()
        event_id = raw_event_id or (
            f"{event_type}:{provider_payment_id or hashlib.sha256(payload).hexdigest()[:16]}"
        )

        return VerifiedWebhookEvent(
            event_id=event_id,
            event_type=event_type,
            provider_payment_id=provider_payment_id,
            alternate_payment_id=alternate_payment_id,
        )

# Consulta a cobrança ou QR no Asaas e traduz o status remoto para estados internos da aplicação.
    def get_payment_status(self, provider_payment_id: str) -> str:
        if provider_payment_id.startswith("pay_"):
            payment = self._request_json("GET", f"/payments/{provider_payment_id}")
            raw_status = str(payment.get("status") or "").strip().upper()
            return _ASAAS_STATUS_MAP.get(raw_status, "pending")

        listed = self._request_json("GET", "/payments", params={"pixQrCodeId": provider_payment_id})
        items = listed.get("data")
        if isinstance(items, list) and items and isinstance(items[0], dict):
            raw_status = str(items[0].get("status") or "").strip().upper()
            return _ASAAS_STATUS_MAP.get(raw_status, "pending")
        return "pending"
