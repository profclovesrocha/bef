# Responsabilidade da pasta: implementa integrações externas de pagamento e notificação.
# Responsabilidade deste arquivo: define os dados e operações comuns aos provedores de cobrança
# Pix.
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Protocol


# Dados necessários para solicitar uma cobrança Pix, incluindo referência idempotente do pedido.
# Contém amount_cents, idempotency_key, donor_name, donor_email,
# donor_tax_id.
@dataclass(frozen=True, slots=True)
class PixChargeRequest:
    amount_cents: int
    idempotency_key: str
    donor_name: str = ""
    donor_email: str = ""
    donor_tax_id: str = ""


# Resultado normalizado para a interface, independente do formato da resposta do provedor.
# Contém provider, provider_payment_id, pix_copy_paste, qr_image_url,
# expires_at.
@dataclass(frozen=True, slots=True)
class PixChargeResult:
    provider: str
    provider_payment_id: str
    pix_copy_paste: str
    qr_image_url: str | None
    expires_at: datetime | None


# Evento remoto autenticado normalizado para reconciliar uma cobrança e deduplicar notificações.
# Contém event_id, event_type, provider_payment_id,
# alternate_payment_id.
@dataclass(frozen=True, slots=True)
class VerifiedWebhookEvent:
    event_id: str
    event_type: str
    provider_payment_id: str | None
    alternate_payment_id: str | None = None


# Contrato que cada integração implementa para cobrar, autenticar webhooks e consultar pagamentos.
class PaymentGateway(Protocol):
    """Port implemented by Pix payment providers."""

# Solicita uma cobrança Pix com os dados do pedido e retorna o resultado normalizado do provedor.
# create_pix_charge: função; recebe a própria instância (`self`), request (PixChargeRequest);
# retorna
# PixChargeResult.
    def create_pix_charge(self, request: PixChargeRequest) -> PixChargeResult: ...

# Valida a autenticidade do webhook e retorna os campos necessários para processá-lo.
# verify_webhook: função; recebe a própria instância (`self`), payload (bytes), signature (str);
# retorna
# VerifiedWebhookEvent.
    def verify_webhook(self, payload: bytes, signature: str) -> VerifiedWebhookEvent: ...

# Consulta o identificador remoto e traduz o pagamento para um status interno.
    def get_payment_status(self, provider_payment_id: str) -> str: ...
