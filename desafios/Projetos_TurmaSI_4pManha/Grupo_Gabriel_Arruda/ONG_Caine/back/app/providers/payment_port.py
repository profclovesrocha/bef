from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Protocol


@dataclass(frozen=True, slots=True)
class PixChargeRequest:
    amount_cents: int
    idempotency_key: str
    donor_name: str = ""
    donor_email: str = ""
    donor_tax_id: str = ""


@dataclass(frozen=True, slots=True)
class PixChargeResult:
    provider: str
    provider_payment_id: str
    pix_copy_paste: str
    qr_image_url: str | None
    expires_at: datetime | None


@dataclass(frozen=True, slots=True)
class VerifiedWebhookEvent:
    event_id: str
    event_type: str
    provider_payment_id: str | None
    alternate_payment_id: str | None = None


class PaymentGateway(Protocol):
    """Port implemented by Pix payment providers."""

    def create_pix_charge(self, request: PixChargeRequest) -> PixChargeResult: ...

    def verify_webhook(self, payload: bytes, signature: str) -> VerifiedWebhookEvent: ...

    def get_payment_status(self, provider_payment_id: str) -> str: ...
