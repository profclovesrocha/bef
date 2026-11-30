from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.db.models import Donation, WebhookEvent
from app.db.session import get_db_session
from app.providers.factory import build_payment_gateway
from app.providers.payment_port import PaymentGateway

router = APIRouter(prefix="/webhooks", tags=["webhooks"])

_STATUS_MAP = {
    "payment_intent.succeeded": "succeeded",
    "payment_intent.payment_failed": "failed",
    "payment_intent.canceled": "expired",
}


def get_payment_gateway(settings: Settings) -> PaymentGateway:
    return build_payment_gateway(settings)


@router.post("/stripe")
async def handle_stripe_webhook(
    request: Request,
    session: Annotated[AsyncSession, Depends(get_db_session)],
    stripe_signature: Annotated[str | None, Header(alias="Stripe-Signature")] = None,
) -> dict[str, bool]:
    if not stripe_signature:
        raise HTTPException(status_code=400, detail="Cabecalho Stripe-Signature ausente.")

    payload = await request.body()
    settings: Settings = request.app.state.settings
    gateway = get_payment_gateway(settings)

    try:
        event = gateway.verify_webhook(payload, stripe_signature)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Assinatura webhook invalida.") from exc

    already_processed = await session.get(WebhookEvent, event.event_id)
    if already_processed is not None:
        return {"processed": False, "duplicate": True}

    session.add(WebhookEvent(event_id=event.event_id, event_type=event.event_type))

    new_status = _STATUS_MAP.get(event.event_type)
    if new_status and event.provider_payment_id:
        donation = await session.scalar(
            select(Donation).where(Donation.provider_payment_id == event.provider_payment_id)
        )
        if donation is not None:
            donation.status = new_status

    await session.commit()
    return {"processed": True, "duplicate": False}
