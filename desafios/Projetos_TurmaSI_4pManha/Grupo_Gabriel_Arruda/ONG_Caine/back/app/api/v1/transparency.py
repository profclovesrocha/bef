# Responsabilidade da pasta: define os endpoints HTTP da API, valida parâmetros e escolhe
# respostas.
# Responsabilidade deste arquivo: expõe o total agregado de doações confirmadas ao público.
from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.db.repository import DatabaseRepository, get_db_repo

router = APIRouter(prefix="/transparency", tags=["transparency"])


# Resposta agregada de transparência, sem expor registros ou dados pessoais de doadores.
# Inclui total_confirmed_donations, total_confirmed_cents e currency.
# currency.
class TransparencySummaryResponse(BaseModel):
    total_confirmed_donations: int
    total_confirmed_cents: int
    currency: str


# Consulta a agregação do repositório e devolve contagem e valor confirmado em BRL.
# get_transparency_summary: função assíncrona; recebe repo (Annotated[DatabaseRepository,
# Depends(get_db_repo)]); retorna TransparencySummaryResponse.
@router.get("/summary", response_model=TransparencySummaryResponse)
async def get_transparency_summary(
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> TransparencySummaryResponse:
    total_donations, total_cents = await repo.get_transparency_summary()
    return TransparencySummaryResponse(
        total_confirmed_donations=total_donations,
        total_confirmed_cents=total_cents,
        currency="brl",
    )
