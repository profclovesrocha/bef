from __future__ import annotations

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.db.models import PublicationRecord
from app.db.repository import DatabaseRepository, get_db_repo

router = APIRouter(prefix="/publications", tags=["publications"])


class PublicationItem(BaseModel):
    id: str
    title: str
    category: str
    summary: str
    content: str
    cover_image_url: str | None
    is_published: bool
    published_at: datetime | None
    created_at: datetime
    updated_at: datetime


class PublicPublicationsResponse(BaseModel):
    items: list[PublicationItem]


def to_publication_item(row: PublicationRecord) -> PublicationItem:
    return PublicationItem(
        id=row.id,
        title=row.title,
        category=row.category,
        summary=row.summary,
        content=row.content,
        cover_image_url=row.cover_image_url,
        is_published=row.is_published,
        published_at=row.published_at,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


@router.get("", response_model=PublicPublicationsResponse)
async def list_public_publications(
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> PublicPublicationsResponse:
    rows = await repo.list_publications(only_published=True)
    return PublicPublicationsResponse(items=[to_publication_item(row) for row in rows])
