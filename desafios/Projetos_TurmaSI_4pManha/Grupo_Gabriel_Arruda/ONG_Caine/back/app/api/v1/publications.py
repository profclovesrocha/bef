# Responsabilidade da pasta: define os endpoints HTTP da API, valida parâmetros e escolhe
# respostas.
# Responsabilidade deste arquivo: publica somente conteúdo editorial marcado como visível.
from __future__ import annotations

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.db.models import PublicationRecord
from app.db.repository import DatabaseRepository, get_db_repo

router = APIRouter(prefix="/publications", tags=["publications"])


# Representação HTTP completa de uma publicação e seus metadados editoriais.
# Contém id, title, category, summary, content, cover_image_url,
# is_published, published_at, ....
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


# Envelope JSON da lista pública de publicações.
class PublicPublicationsResponse(BaseModel):
    items: list[PublicationItem]


# Converte um registro editorial persistido para o esquema de resposta HTTP.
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


# Busca somente publicações publicadas e converte os registros para o formato da API.
# list_public_publications: função assíncrona; recebe repo (Annotated[DatabaseRepository,
# Depends(get_db_repo)]); retorna PublicPublicationsResponse.
@router.get("", response_model=PublicPublicationsResponse)
async def list_public_publications(
    repo: Annotated[DatabaseRepository, Depends(get_db_repo)],
) -> PublicPublicationsResponse:
    rows = await repo.list_publications(only_published=True)
    return PublicPublicationsResponse(items=[to_publication_item(row) for row in rows])
