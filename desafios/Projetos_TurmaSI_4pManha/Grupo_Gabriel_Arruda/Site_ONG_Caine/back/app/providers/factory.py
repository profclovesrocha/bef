from __future__ import annotations

import stripe

from app.core.config import Settings
from app.providers.payment_port import PaymentGateway
from app.providers.static_pix_brcode import StaticPixBrCodeProvider
from app.providers.stripe_pix import StripePixProvider


def build_payment_gateway(settings: Settings) -> PaymentGateway:
    """Instantiate the configured Pix payment provider."""
    if settings.payment_provider == "static_pix":
        return StaticPixBrCodeProvider(
            pix_key=settings.pix_key,
            merchant_name=settings.pix_merchant_name,
            merchant_city=settings.pix_merchant_city,
        )
    if not settings.stripe_secret_key:
        raise ValueError("STRIPE_SECRET_KEY nao configurada.")
    client = stripe.StripeClient(settings.stripe_secret_key)
    return StripePixProvider(
        client=client,
        webhook_secret=settings.stripe_webhook_secret,
        expires_seconds=settings.stripe_pix_expires_seconds,
    )
