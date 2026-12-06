# Responsabilidade da pasta: define os endpoints HTTP da API, valida parâmetros e escolhe
# respostas.
# Responsabilidade: expõe projetos ativos e define seus esquemas de resposta.
from __future__ import annotations

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.db.models import ProjectRecord
from app.db.repository import DatabaseRepository, get_db_repo

router = APIRouter(prefix="/projects", tags=["projects"])


# Representação HTTP de um projeto e de suas datas, usada nas respostas pública e administrativa.
# Contém id, title, tag, description, status, display_order, created_at,
# updated_at.
class ProjectItem(BaseModel):
    id: str
    title: str
    tag: str
    description: str
    status: str
    display_order: int
    created_at: datetime
    updated_at: datetime


# Envelope JSON que mantém a coleção de projetos sob a propriedade items.
class PublicProjectsResponse(BaseModel):
    items: list[ProjectItem]


# Converte o registro de persistência para o esquema estável exposto pela API.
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


# Lista somente projetos ativos e converte cada registro para a resposta pública.
# list_public_projects: função assíncrona; recebe repo (Annotated[DatabaseRepository,
# Depends(get_db_repo)]); retorna PublicProjectsResponse.
@router.get("", response_model=PublicProjectsResponse)
async def list_public_projects(
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> PublicProjectsResponse:
    rows = await repo.list_projects(only_active=True)
    return PublicProjectsResponse(items=[to_project_item(row) for row in rows])
