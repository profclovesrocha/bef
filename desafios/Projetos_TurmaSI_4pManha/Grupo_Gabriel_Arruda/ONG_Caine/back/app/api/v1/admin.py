from __future__ import annotations

import logging
from datetime import UTC, datetime
from typing import Annotated, Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field, field_validator

from app.api.v1.projects import ProjectItem, PublicProjectsResponse, to_project_item
from app.api.v1.publications import (
    PublicationItem,
    PublicPublicationsResponse,
    to_publication_item,
)
from app.core.config import Settings
from app.core.security import require_admin_key
from app.db.models import ProjectRecord, PublicationRecord
from app.db.repository import DatabaseRepository, get_db_repo
from app.providers.asaas_pix import AsaasApiError
from app.providers.email_notifier import ConfiguredEmailNotifier
from app.providers.factory import build_payment_gateway
from app.providers.payment_port import PaymentGateway

logger = logging.getLogger(__name__)
router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin_key)],
)

_SYNCABLE_STATUSES = {"succeeded", "failed", "expired"}


def get_payment_gateway(settings: Settings) -> PaymentGateway:
    return build_payment_gateway(settings)


def _validate_https_image_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not cleaned.startswith("https://"):
        raise ValueError("cover_image_url deve iniciar com https://.")
    return cleaned


class AdminMessageItem(BaseModel):
    id: str
    category: str
    sender_name: str
    sender_contact_masked: str
    message: str
    email_notified: bool = False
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


class AdminDonationActionResponse(BaseModel):
    donation_id: str
    status: str


class AdminSystemStatusResponse(BaseModel):
    database_mode: str
    payment_provider: str
    asaas_configured: bool
    pix_key_configured: bool
    email_configured: bool


class AdminDeleteResponse(BaseModel):
    deleted: bool
    id: str


class AdminProjectCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=160)
    tag: str = Field(min_length=2, max_length=80)
    description: str = Field(min_length=5, max_length=2000)
    status: Literal["active", "archived"] = "active"
    display_order: int = Field(default=0, ge=0, le=1000)


class AdminProjectUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    tag: str | None = Field(default=None, min_length=2, max_length=80)
    description: str | None = Field(default=None, min_length=5, max_length=2000)
    status: Literal["active", "archived"] | None = None
    display_order: int | None = Field(default=None, ge=0, le=1000)


class AdminPublicationCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    category: str = Field(min_length=2, max_length=60)
    summary: str = Field(min_length=5, max_length=400)
    content: str = Field(min_length=10, max_length=10000)
    cover_image_url: str | None = Field(default=None, max_length=500)
    is_published: bool = True

    @field_validator("cover_image_url")
    @classmethod
    def check_cover_image_url(cls, value: str | None) -> str | None:
        return _validate_https_image_url(value)


class AdminPublicationUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=180)
    category: str | None = Field(default=None, min_length=2, max_length=60)
    summary: str | None = Field(default=None, min_length=5, max_length=400)
    content: str | None = Field(default=None, min_length=10, max_length=10000)
    cover_image_url: str | None = Field(default=None, max_length=500)
    is_published: bool | None = None

    @field_validator("cover_image_url")
    @classmethod
    def check_cover_image_url(cls, value: str | None) -> str | None:
        return _validate_https_image_url(value)


@router.get("/system-status", response_model=AdminSystemStatusResponse)
async def get_system_status(request: Request) -> AdminSystemStatusResponse:
    settings: Settings = request.app.state.settings
    return AdminSystemStatusResponse(
        database_mode="persistent",
        payment_provider=settings.payment_provider,
        asaas_configured=bool(
            settings.asaas_api_key.strip() and settings.asaas_webhook_token.strip()
        ),
        pix_key_configured=bool(settings.pix_key.strip()),
        email_configured=ConfiguredEmailNotifier(settings).is_configured,
    )


@router.get("/messages", response_model=AdminMessagesResponse)
async def list_contact_messages(
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> AdminMessagesResponse:
    rows = await repo.list_contact_messages(limit=limit)
    return AdminMessagesResponse(
        items=[
            AdminMessageItem(
                id=row.id,
                category=row.category,
                sender_name=row.sender_name,
                sender_contact_masked=row.sender_contact_masked,
                message=row.message,
                email_notified=bool(row.email_notified),
                created_at=row.created_at,
            )
            for row in rows
        ]
    )


@router.get("/donations", response_model=AdminDonationsResponse)
async def list_donations(
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> AdminDonationsResponse:
    rows = await repo.list_donations(limit=limit)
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


@router.patch("/donations/{donation_id}/confirm", response_model=AdminDonationActionResponse)
async def confirm_static_pix_donation(
    donation_id: str,
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> AdminDonationActionResponse:
    donation = await repo.get_donation(donation_id)
    if donation is None:
        raise HTTPException(status_code=404, detail="Doacao nao encontrada.")
    if donation.provider != "static_pix":
        raise HTTPException(
            status_code=409,
            detail="Doacoes Asaas sao confirmadas exclusivamente via webhook autenticado.",
        )
    updated = await repo.update_donation_status(donation.id, "succeeded")
    final_status = updated.status if updated is not None else "succeeded"
    return AdminDonationActionResponse(donation_id=donation.id, status=final_status)


@router.patch("/donations/{donation_id}/reject", response_model=AdminDonationActionResponse)
async def reject_static_pix_donation(
    donation_id: str,
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> AdminDonationActionResponse:
    donation = await repo.get_donation(donation_id)
    if donation is None:
        raise HTTPException(status_code=404, detail="Doacao nao encontrada.")
    if donation.provider != "static_pix":
        raise HTTPException(
            status_code=409,
            detail="Doacoes Asaas sao gerenciadas exclusivamente pelo Asaas.",
        )
    if donation.status != "pending":
        raise HTTPException(
            status_code=409,
            detail="Apenas doacoes Pix pendentes podem ser rejeitadas.",
        )
    updated = await repo.update_donation_status(donation.id, "expired")
    final_status = updated.status if updated is not None else "expired"
    return AdminDonationActionResponse(donation_id=donation.id, status=final_status)


@router.post("/donations/{donation_id}/sync", response_model=AdminDonationActionResponse)
async def sync_asaas_donation(
    donation_id: str,
    request: Request,
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> AdminDonationActionResponse:
    donation = await repo.get_donation(donation_id)
    if donation is None:
        raise HTTPException(status_code=404, detail="Doacao nao encontrada.")
    if donation.provider != "asaas" or not donation.provider_payment_id:
        raise HTTPException(
            status_code=409,
            detail="Sincronizacao Asaas disponivel apenas para doacoes Asaas.",
        )
    settings: Settings = request.app.state.settings
    try:
        gateway = get_payment_gateway(settings)
        remote_status = gateway.get_payment_status(donation.provider_payment_id)
    except (AsaasApiError, httpx.HTTPError, ValueError) as exc:
        logger.warning("Admin Asaas sync failed (%s).", type(exc).__name__)
        raise HTTPException(
            status_code=502,
            detail="Nao foi possivel consultar o status do pagamento no Asaas.",
        ) from exc

    current_status = donation.status
    if remote_status in _SYNCABLE_STATUSES and remote_status != donation.status:
        updated = await repo.update_donation_status(donation.id, remote_status)
        if updated is not None:
            current_status = updated.status
    return AdminDonationActionResponse(donation_id=donation.id, status=current_status)


@router.get("/projects", response_model=PublicProjectsResponse)
async def list_admin_projects(
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> PublicProjectsResponse:
    rows = await repo.list_projects(only_active=False)
    return PublicProjectsResponse(items=[to_project_item(row) for row in rows])


@router.post("/projects", response_model=ProjectItem, status_code=status.HTTP_201_CREATED)
async def create_project(
    payload: AdminProjectCreateRequest,
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> ProjectItem:
    project = await repo.create_project(
        ProjectRecord(
            title=payload.title.strip(),
            tag=payload.tag.strip(),
            description=payload.description.strip(),
            status=payload.status,
            display_order=payload.display_order,
        )
    )
    return to_project_item(project)


@router.patch("/projects/{project_id}", response_model=ProjectItem)
async def update_project(
    project_id: str,
    payload: AdminProjectUpdateRequest,
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> ProjectItem:
    updates = {
        k: (v.strip() if isinstance(v, str) else v)
        for k, v in payload.model_dump(exclude_unset=True).items()
    }
    project = await repo.update_project(project_id, updates)
    if project is None:
        raise HTTPException(status_code=404, detail="Projeto nao encontrado.")
    return to_project_item(project)


@router.delete("/projects/{project_id}", response_model=AdminDeleteResponse)
async def delete_project(
    project_id: str,
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> AdminDeleteResponse:
    deleted = await repo.delete_project(project_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Projeto nao encontrado.")
    return AdminDeleteResponse(deleted=True, id=project_id)


@router.get("/publications", response_model=PublicPublicationsResponse)
async def list_admin_publications(
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> PublicPublicationsResponse:
    rows = await repo.list_publications(only_published=False)
    return PublicPublicationsResponse(items=[to_publication_item(row) for row in rows])


@router.post("/publications", response_model=PublicationItem, status_code=status.HTTP_201_CREATED)
async def create_publication(
    payload: AdminPublicationCreateRequest,
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> PublicationItem:
    publication = await repo.create_publication(
        PublicationRecord(
            title=payload.title.strip(),
            category=payload.category.strip(),
            summary=payload.summary.strip(),
            content=payload.content.strip(),
            cover_image_url=payload.cover_image_url,
            is_published=payload.is_published,
            published_at=datetime.now(UTC) if payload.is_published else None,
        )
    )
    return to_publication_item(publication)


@router.patch("/publications/{publication_id}", response_model=PublicationItem)
async def update_publication(
    publication_id: str,
    payload: AdminPublicationUpdateRequest,
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> PublicationItem:
    updates = {
        k: (v.strip() if isinstance(v, str) else v)
        for k, v in payload.model_dump(exclude_unset=True).items()
    }
    publication = await repo.update_publication(publication_id, updates)
    if publication is None:
        raise HTTPException(status_code=404, detail="Publicacao nao encontrada.")
    return to_publication_item(publication)


@router.delete("/publications/{publication_id}", response_model=AdminDeleteResponse)
async def delete_publication(
    publication_id: str,
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> AdminDeleteResponse:
    deleted = await repo.delete_publication(publication_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Publicacao nao encontrada.")
    return AdminDeleteResponse(deleted=True, id=publication_id)
