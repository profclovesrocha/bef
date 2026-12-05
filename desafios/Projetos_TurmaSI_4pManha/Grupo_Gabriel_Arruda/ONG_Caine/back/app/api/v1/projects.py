from __future__ import annotations

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.db.models import ProjectRecord
from app.db.repository import DatabaseRepository, get_db_repo

router = APIRouter(prefix="/projects", tags=["projects"])


class ProjectItem(BaseModel):
    id: str
    title: str
    tag: str
    description: str
    status: str
    display_order: int
    created_at: datetime
    updated_at: datetime


class PublicProjectsResponse(BaseModel):
    items: list[ProjectItem]


def to_project_item(row: ProjectRecord) -> ProjectItem:
    return ProjectItem(
        id=row.id,
        title=row.title,
        tag=row.tag,
        description=row.description,
        status=row.status,
        display_order=row.display_order,
        created_at=row.created_at,
        updated_at=row.updated_at,
    )


@router.get("", response_model=PublicProjectsResponse)
async def list_public_projects(
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> PublicProjectsResponse:
    rows = await repo.list_projects(only_active=True)
    return PublicProjectsResponse(items=[to_project_item(row) for row in rows])
