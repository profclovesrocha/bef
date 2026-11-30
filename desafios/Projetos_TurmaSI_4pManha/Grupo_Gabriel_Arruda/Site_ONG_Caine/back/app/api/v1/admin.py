from __future__ import annotations

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import require_admin_key
from app.db.models import ContactMessage, Donation
from app.db.session import get_db_session

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin_key)],
)


class AdminMessageItem(BaseModel):
    id: str
    category: str
    sender_name: str
    sender_contact_masked: str
    message: str
    created_at: datetime


class AdminMessagesResponse(BaseModel):
    items: list[AdminMessageItem]


class AdminDonationItem(BaseModel):
    id: str
    amount_cents: int
    currency: str
    provider: str
    status: str
    donor_name: str | None
    donor_doc_masked: str | None
    created_at: datetime


class AdminDonationsResponse(BaseModel):
    items: list[AdminDonationItem]


class AdminConfirmDonationResponse(BaseModel):
    donation_id: str
    status: str


@router.get("/messages", response_model=AdminMessagesResponse)
async def list_contact_messages(
    session: Annotated[AsyncSession, Depends(get_db_session)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> AdminMessagesResponse:
    rows = (
        await session.scalars(
            select(ContactMessage).order_by(desc(ContactMessage.created_at)).limit(limit)
        )
    ).all()
    return AdminMessagesResponse(
        items=[
            AdminMessageItem(
                id=row.id,
                category=row.category,
                sender_name=row.sender_name,
                sender_contact_masked=row.sender_contact_masked,
                message=row.message,
                created_at=row.created_at,
            )
            for row in rows
        ]
    )


@router.get("/donations", response_model=AdminDonationsResponse)
async def list_donations(
    session: Annotated[AsyncSession, Depends(get_db_session)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> AdminDonationsResponse:
    rows = (
        await session.scalars(
            select(Donation).order_by(desc(Donation.created_at)).limit(limit)
        )
    ).all()
    return AdminDonationsResponse(
        items=[
            AdminDonationItem(
                id=row.id,
                amount_cents=row.amount_cents,
                currency=row.currency,
                provider=row.provider,
                status=row.status,
                donor_name=row.donor_name,
                donor_doc_masked=row.donor_doc_masked,
                created_at=row.created_at,
            )
            for row in rows
        ]
    )


@router.patch("/donations/{donation_id}/confirm", response_model=AdminConfirmDonationResponse)
async def confirm_static_pix_donation(
    donation_id: str,
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> AdminConfirmDonationResponse:
    donation = await session.get(Donation, donation_id)
    if donation is None:
        raise HTTPException(status_code=404, detail="Doacao nao encontrada.")
    if donation.provider != "static_pix":
        raise HTTPException(
            status_code=409,
            detail="Doacoes Stripe sao confirmadas exclusivamente via webhook assinado.",
        )
    donation.status = "succeeded"
    await session.commit()
    return AdminConfirmDonationResponse(donation_id=donation.id, status=donation.status)
