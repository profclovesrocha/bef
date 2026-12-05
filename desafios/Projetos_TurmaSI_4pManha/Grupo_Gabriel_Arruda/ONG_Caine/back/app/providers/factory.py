from __future__ import annotations

from app.core.config import Settings
from app.providers.asaas_pix import AsaasPixProvider
from app.providers.payment_port import PaymentGateway
from app.providers.static_pix_brcode import StaticPixBrCodeProvider


def build_static_pix_gateway(settings: Settings) -> StaticPixBrCodeProvider:
    """Instantiate the EMV BR Code fallback provider from PIX_KEY."""
    return StaticPixBrCodeProvider(
        pix_key=settings.pix_key,
        merchant_name=settings.pix_merchant_name,
        merchant_city=settings.pix_merchant_city,
    )


def build_payment_gateway(settings: Settings) -> PaymentGateway:
    """Instantiate the configured Pix payment provider, falling back to PIX_KEY if set."""
    if settings.payment_provider == "static_pix":
        return build_static_pix_gateway(settings)
    if settings.asaas_api_key.strip():
        return AsaasPixProvider(
            api_key=settings.asaas_api_key,
            webhook_token=settings.asaas_webhook_token,
            base_url=settings.resolved_asaas_base_url,
            user_agent=settings.asaas_user_agent,
        )
    if settings.pix_key.strip():
        return build_static_pix_gateway(settings)
    raise ValueError("Pagamento Pix nao configurado: defina ASAAS_API_KEY ou PIX_KEY.")
