# Responsabilidade da pasta: define os endpoints HTTP da API, valida parâmetros e escolhe
# respostas.
# Responsabilidade: autentica eventos Asaas e atualiza doações sem duplicação.
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request

from app.core.config import Settings
from app.db.repository import DatabaseRepository, get_db_repo
from app.providers.factory import build_payment_gateway
from app.providers.payment_port import PaymentGateway

router = APIRouter(prefix="/webhooks", tags=["webhooks"])

_STATUS_MAP = {
    "PAYMENT_RECEIVED": "succeeded",
    "PAYMENT_CONFIRMED": "succeeded",
    "PAYMENT_OVERDUE": "expired",
    "PAYMENT_DELETED": "expired",
    "PAYMENT_REFUNDED": "failed",
    "PAYMENT_PARTIALLY_REFUNDED": "failed",
    "PAYMENT_CHARGEBACK_REQUESTED": "failed",
    "PAYMENT_REPROVED_BY_RISK_ANALYSIS": "failed",
}


# Constrói o gateway responsável pela validação de assinatura/token do provedor.
def get_payment_gateway(settings: Settings) -> PaymentGateway:
    return build_payment_gateway(settings)


# Valida o cabeçalho secreto, deduplica o evento e atualiza o status da doação correspondente.
# Recebe o corpo bruto e o repositório, retornando se o evento foi processado ou duplicado.
# handle_asaas_webhook: função assíncrona; recebe request (Request), repo
# (Annotated[DatabaseRepository, Depends(get_db_repo)]), asaas_access_token (Annotated[str | None,
# Header(alias='asaas-access-token')]); retorna dict[str, bool].
@router.post("/asaas")
async def handle_asaas_webhook(
    request: Request,
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
    asaas_access_token: Annotated[str | None, Header(alias="asaas-access-token")] = None,
) -> dict[str, bool]:
    if not asaas_access_token:
        raise HTTPException(status_code=401, detail="Cabecalho asaas-access-token ausente.")

    payload = await request.body()
    settings: Settings = request.app.state.settings
    gateway = get_payment_gateway(settings)

    try:
        event = gateway.verify_webhook(payload, asaas_access_token)
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Token webhook Asaas invalido.") from exc

    is_new = await repo.record_webhook_event_if_new(event.event_id, event.event_type)
    if not is_new:
        return {"processed": False, "duplicate": True}

    new_status = _STATUS_MAP.get(event.event_type)
    if new_status and (event.provider_payment_id or event.alternate_payment_id):
        donation = None
        if event.provider_payment_id:
            donation = await repo.get_donation_by_provider_payment_id(event.provider_payment_id)
        if donation is None and event.alternate_payment_id:
            donation = await repo.get_donation_by_provider_payment_id(event.alternate_payment_id)
        if donation is not None:
            await repo.update_donation_status(donation.id, new_status)

    return {"processed": True, "duplicate": False}
