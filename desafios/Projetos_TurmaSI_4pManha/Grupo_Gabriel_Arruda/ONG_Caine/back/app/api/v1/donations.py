from __future__ import annotations

import logging
from datetime import datetime
from typing import Annotated
from uuid import uuid4

import stripe
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.security import hash_pii, mask_document, validate_cpf
from app.db.models import Donation
from app.db.session import get_db_session
from app.providers.factory import build_payment_gateway, build_static_pix_gateway
from app.providers.payment_port import PaymentGateway, PixChargeRequest

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/donations", tags=["donations"])


def get_payment_gateway(settings: Settings) -> PaymentGateway:
    return build_payment_gateway(settings)


class CreatePixDonationRequest(BaseModel):
    amount_cents: int = Field(ge=100, le=1_000_000)
    donor_name: str = Field(default="", max_length=120)
    donor_email: str = Field(default="", max_length=160)
    donor_cpf: str = Field(default="", max_length=18)

    @field_validator("donor_cpf")
    @classmethod
    def check_cpf(cls, value: str) -> str:
        if not value.strip():
            return ""
        return validate_cpf(value)


class PixDonationResponse(BaseModel):
    donation_id: str
    status: str
    amount_cents: int
    currency: str
    provider: str
    pix_copy_paste: str
    pix_key: str | None = None
    qr_image_url: str | None
    expires_at: datetime | None


class DonationStatusResponse(BaseModel):
    donation_id: str
    status: str
    amount_cents: int
    currency: str
    expires_at: datetime | None


@router.post("/pix", response_model=PixDonationResponse, status_code=status.HTTP_201_CREATED)
async def create_pix_donation(
    payload: CreatePixDonationRequest,
    request: Request,
    session: Annotated[AsyncSession, Depends(get_db_session)],
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key")] = None,
) -> PixDonationResponse:
    settings: Settings = request.app.state.settings
    if not (settings.min_donation_cents <= payload.amount_cents <= settings.max_donation_cents):
        raise HTTPException(status_code=422, detail="Valor fora dos limites permitidos.")

    if settings.payment_provider == "stripe" and not payload.donor_cpf:
        raise HTTPException(
            status_code=422,
            detail="CPF obrigatorio para pagamento Pix via Stripe.",
        )

    idem = (idempotency_key or str(uuid4()))[:128]
    existing = await session.scalar(select(Donation).where(Donation.idempotency_key == idem))
    if existing is not None:
        return PixDonationResponse(
            donation_id=existing.id,
            status=existing.status,
            amount_cents=existing.amount_cents,
            currency=existing.currency,
            provider=existing.provider,
            pix_copy_paste=existing.pix_copy_paste,
            pix_key=settings.pix_key.strip() or None,
            qr_image_url=existing.qr_image_url,
            expires_at=existing.expires_at,
        )

    charge_req = PixChargeRequest(
        amount_cents=payload.amount_cents,
        idempotency_key=idem,
        donor_name=payload.donor_name.strip(),
        donor_email=payload.donor_email.strip().lower(),
        donor_tax_id=payload.donor_cpf,
    )

    try:
        gateway = get_payment_gateway(settings)
        charge = gateway.create_pix_charge(charge_req)
    except stripe.StripeError as exc:
        if not settings.pix_key.strip():
            logger.warning(
                "Stripe Pix unavailable (%s) and no PIX_KEY configured.",
                type(exc).__name__,
            )
            raise HTTPException(
                status_code=502,
                detail="Nao foi possivel gerar a cobranca Pix via Stripe no momento.",
            ) from exc
        logger.warning("Stripe Pix failed (%s); falling back to static_pix.", type(exc).__name__)
        charge = build_static_pix_gateway(settings).create_pix_charge(charge_req)
    except ValueError as exc:
        raise HTTPException(
            status_code=503,
            detail=(
                "Pagamento Pix indisponivel: "
                "configure STRIPE_SECRET_KEY ou PIX_KEY no ambiente."
            ),
        ) from exc

    donation = Donation(
        amount_cents=payload.amount_cents,
        currency="brl",
        provider=charge.provider,
        provider_payment_id=charge.provider_payment_id,
        idempotency_key=idem,
        status="pending",
        donor_name=payload.donor_name.strip() or None,
        donor_doc_hash=(
            hash_pii(payload.donor_cpf, salt=settings.pii_hash_salt) if payload.donor_cpf else None
        ),
        donor_doc_masked=mask_document(payload.donor_cpf) if payload.donor_cpf else None,
        donor_email_hash=(
            hash_pii(payload.donor_email.strip().lower(), salt=settings.pii_hash_salt)
            if payload.donor_email.strip()
            else None
        ),
        pix_copy_paste=charge.pix_copy_paste,
        qr_image_url=charge.qr_image_url,
        expires_at=charge.expires_at,
    )
    session.add(donation)
    await session.commit()
    await session.refresh(donation)

    return PixDonationResponse(
        donation_id=donation.id,
        status=donation.status,
        amount_cents=donation.amount_cents,
        currency=donation.currency,
        provider=donation.provider,
        pix_copy_paste=donation.pix_copy_paste,
        pix_key=settings.pix_key.strip() or None,
        qr_image_url=donation.qr_image_url,
        expires_at=donation.expires_at,
    )


@router.get("/{donation_id}/status", response_model=DonationStatusResponse)
async def get_donation_status(
    donation_id: str,
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> DonationStatusResponse:
    donation = await session.get(Donation, donation_id)
    if donation is None:
        raise HTTPException(status_code=404, detail="Doacao nao encontrada.")
    return DonationStatusResponse(
        donation_id=donation.id,
        status=donation.status,
        amount_cents=donation.amount_cents,
        currency=donation.currency,
        expires_at=donation.expires_at,
    )
