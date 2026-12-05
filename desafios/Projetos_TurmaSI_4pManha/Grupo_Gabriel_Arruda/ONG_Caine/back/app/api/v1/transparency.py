from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.db.repository import DatabaseRepository, get_db_repo

router = APIRouter(prefix="/transparency", tags=["transparency"])


class TransparencySummaryResponse(BaseModel):
    total_confirmed_donations: int
    total_confirmed_cents: int
    currency: str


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
