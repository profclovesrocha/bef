from __future__ import annotations

import re

from fastapi import APIRouter, Request
from pydantic import BaseModel

from app.core.config import Settings

router = APIRouter(prefix="/org", tags=["org"])
_DIGITS_RE = re.compile(r"\D+")


class OrgInfoResponse(BaseModel):
    name: str
    tagline: str
    slogan: str
    location: str
    instagram_url: str
    whatsapp_url: str
    facebook_url: str
    public_email: str
    public_phone: str
    pix_only: bool
    payment_provider: str
    pix_key: str = ""


@router.get("/info", response_model=OrgInfoResponse)
async def get_org_info(request: Request) -> OrgInfoResponse:
    settings: Settings = request.app.state.settings
    wa_digits = _DIGITS_RE.sub("", settings.org_whatsapp_digits)
    return OrgInfoResponse(
        name="ONG CAINE",
        tagline="ONG CAINE | PCD E TEA",
        slogan="Inclusão, acolhimento e oportunidades.",
        location="Jaboatão dos Guararapes – PE",
        instagram_url="https://www.instagram.com/ongcaine/",
        whatsapp_url=f"https://wa.me/{wa_digits}" if wa_digits else "",
        facebook_url=settings.org_facebook_url.strip(),
        public_email=settings.org_public_email.strip(),
        public_phone=settings.org_public_phone.strip(),
        pix_only=True,
        payment_provider=settings.payment_provider,
        pix_key=settings.pix_key.strip(),
    )
