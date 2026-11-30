from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

import stripe

from app.providers.payment_port import PixChargeRequest, PixChargeResult, VerifiedWebhookEvent


class StripePixProvider:
    """Stripe adapter strictly restricted to BRL Pix PaymentIntents."""

    def __init__(
        self,
        *,
        client: stripe.StripeClient,
        webhook_secret: str,
        expires_seconds: int = 3600,
    ) -> None:
        self._client = client
        self._webhook_secret = webhook_secret
        self._expires_seconds = expires_seconds

    def create_pix_charge(self, request: PixChargeRequest) -> PixChargeResult:
        billing_details: dict[str, Any] = {
            "name": request.donor_name or "Doador ONG CAINE",
        }
        if request.donor_email:
            billing_details["email"] = request.donor_email

        payment_method_data: dict[str, Any] = {
            "type": "pix",
            "billing_details": billing_details,
        }
        params: dict[str, Any] = {
            "amount": request.amount_cents,
            "currency": "brl",
            "payment_method_types": ["pix"],
            "confirm": True,
            "payment_method_data": payment_method_data,
            "payment_method_options": {
                "pix": {"expires_after_seconds": self._expires_seconds},
            },
            "metadata": {"source": "ong-caine-web"},
        }
        if request.donor_tax_id:
            params["payment_method_data"]["billing_details"]["tax_id"] = request.donor_tax_id

        pi = self._client.v1.payment_intents.create(
            params=params,  # type: ignore[arg-type]
            options={"idempotency_key": request.idempotency_key},
        )
        qr_info = pi.next_action.pix_display_qr_code if pi.next_action else None
        if qr_info is None or not qr_info.data:
            raise RuntimeError("Stripe nao retornou QR Code Pix.")

        expires_at = (
            datetime.fromtimestamp(qr_info.expires_at, tz=UTC)
            if qr_info.expires_at
            else None
        )
        return PixChargeResult(
            provider="stripe",
            provider_payment_id=pi.id,
            pix_copy_paste=qr_info.data,
            qr_image_url=qr_info.image_url_png,
            expires_at=expires_at,
        )

    def verify_webhook(self, payload: bytes, signature: str) -> VerifiedWebhookEvent:
        if not self._webhook_secret:
            raise ValueError("STRIPE_WEBHOOK_SECRET nao configurado.")
        event = stripe.Webhook.construct_event(payload, signature, self._webhook_secret)
        data_obj = event.get("data", {}).get("object", {})
        return VerifiedWebhookEvent(
            event_id=str(event["id"]),
            event_type=str(event["type"]),
            provider_payment_id=data_obj.get("id"),
        )
