from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Request, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.security import hash_pii
from app.db.models import ContactMessage
from app.db.session import get_db_session

router = APIRouter(prefix="/contact", tags=["contact"])


def _mask_contact(raw: str) -> str:
    clean = raw.strip()
    if "@" in clean:
        local, domain = clean.split("@", 1)
        prefix = local[:2] if len(local) >= 2 else "*"
        return f"{prefix}***@{domain}"
    if len(clean) <= 4:
        return "****"
    return f"{'*' * (len(clean) - 4)}{clean[-4:]}"


class CreateContactRequest(BaseModel):
    category: Literal["alimentos", "voluntariado", "duvidas"]
    sender_name: str = Field(min_length=2, max_length=120)
    sender_contact: str = Field(min_length=5, max_length=120)
    message: str = Field(min_length=10, max_length=2000)
    lgpd_consent: bool

    @field_validator("lgpd_consent")
    @classmethod
    def must_consent(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Consentimento LGPD obrigatorio.")
        return value


class ContactResponse(BaseModel):
    message_id: str
    category: str
    status: str


@router.post("", response_model=ContactResponse, status_code=status.HTTP_201_CREATED)
async def submit_contact(
    payload: CreateContactRequest,
    request: Request,
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> ContactResponse:
    settings: Settings = request.app.state.settings
    normalized_contact = payload.sender_contact.strip().lower()
    record = ContactMessage(
        category=payload.category,
        sender_name=payload.sender_name.strip(),
        sender_contact_masked=_mask_contact(normalized_contact),
        sender_contact_hash=hash_pii(normalized_contact, salt=settings.pii_hash_salt),
        message=payload.message.strip(),
        lgpd_consent=True,
    )
    session.add(record)
    await session.commit()
    await session.refresh(record)
    return ContactResponse(
        message_id=record.id,
        category=record.category,
        status="received",
    )
