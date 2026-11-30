from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Donation
from app.db.session import get_db_session

router = APIRouter(prefix="/transparency", tags=["transparency"])


class TransparencySummaryResponse(BaseModel):
    total_confirmed_donations: int
    total_confirmed_cents: int
    currency: str


@router.get("/summary", response_model=TransparencySummaryResponse)
async def get_transparency_summary(
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> TransparencySummaryResponse:
    stmt = select(
        func.count(Donation.id),
        func.coalesce(func.sum(Donation.amount_cents), 0),
    ).where(Donation.status == "succeeded")
    row = (await session.execute(stmt)).one()
    return TransparencySummaryResponse(
        total_confirmed_donations=int(row[0] or 0),
        total_confirmed_cents=int(row[1] or 0),
        currency="brl",
    )
