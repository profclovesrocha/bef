# Responsabilidade da pasta: define modelos, contratos de persistência e implementação do
# repositório.
# Responsabilidade: define o contrato e a implementação de persistência Firestore.
from __future__ import annotations

import asyncio
from typing import Any, Protocol

from fastapi import Request
from google.api_core.exceptions import AlreadyExists
from google.cloud import firestore
from google.cloud.firestore_v1.base_query import FieldFilter
from google.oauth2 import service_account

from app.core.config import Settings
from app.db.models import (
    COLLECTION_CONTACT_MESSAGES,
    COLLECTION_DONATIONS,
    COLLECTION_PROJECTS,
    COLLECTION_PUBLICATIONS,
    COLLECTION_SYSTEM_STATE,
    COLLECTION_WEBHOOK_EVENTS,
    INITIAL_PROJECTS,
    ContactMessageRecord,
    DonationRecord,
    ProjectRecord,
    PublicationRecord,
    WebhookEventRecord,
    utcnow,
)


# Contrato assíncrono que padroniza acesso a doações, eventos, contatos, projetos e publicações.
class DatabaseRepository(Protocol):
    """Persistence contract implemented by Cloud Firestore and test repositories."""

# Prepara o armazenamento e garante que dados iniciais estejam disponíveis.
    async def ensure_ready(self) -> None: ...

# Libera conexões e recursos mantidos pelo repositório.
    async def close(self) -> None: ...

# Busca doação pelo identificador local e retorna None quando não existe.
# get_donation: função assíncrona; recebe a própria instância (`self`), donation_id (str); retorna
# DonationRecord | None.
    async def get_donation(self, donation_id: str) -> DonationRecord | None: ...

# Evita cobranças duplicadas localizando a doação associada à chave idempotente.
# get_donation_by_idempotency_key: função assíncrona; recebe a própria instância (`self`),
# idempotency_key
# (str); retorna DonationRecord | None.
    async def get_donation_by_idempotency_key(
        self, idempotency_key: str
    ) -> DonationRecord | None: ...

# Relaciona um identificador do provedor externo à doação correspondente.
# get_donation_by_provider_payment_id: função assíncrona; recebe a própria instância (`self`),
# provider_payment_id (str); retorna DonationRecord | None.
    async def get_donation_by_provider_payment_id(
        self, provider_payment_id: str
    ) -> DonationRecord | None: ...

# Persiste uma nova doação e devolve o registro armazenado.
# create_donation: função assíncrona; recebe a própria instância (`self`), record
# (DonationRecord); retorna
# DonationRecord.
    async def create_donation(self, record: DonationRecord) -> DonationRecord: ...

# Atualiza o estado de pagamento da doação; retorna None se o identificador não for encontrado.
# update_donation_status: função assíncrona; recebe a própria instância (`self`), donation_id
# (str),
# new_status (str); retorna DonationRecord | None.
    async def update_donation_status(
        self, donation_id: str, new_status: str
    ) -> DonationRecord | None: ...

# Lista as doações mais recentes até o limite solicitado.
# list_donations: função assíncrona; recebe a própria instância (`self`), limit (int); retorna
# list[DonationRecord].
    async def list_donations(self, limit: int = 50) -> list[DonationRecord]: ...

# Agrega quantidade e valor confirmado para divulgar o resumo de transparência.
    async def get_transparency_summary(self) -> tuple[int, int]: ...

# Registra evento uma única vez para tornar o processamento de webhook idempotente.
# record_webhook_event_if_new: função assíncrona; recebe a própria instância (`self`), event_id
# (str),
# event_type (str); retorna bool.
    async def record_webhook_event_if_new(self, event_id: str, event_type: str) -> bool: ...

# Persiste mensagem de contato já validada e minimizada.
# create_contact_message: função assíncrona; recebe a própria instância (`self`), record
# (ContactMessageRecord); retorna ContactMessageRecord.
    async def create_contact_message(
        self, record: ContactMessageRecord
    ) -> ContactMessageRecord: ...

# Lista mensagens recentes para leitura no painel administrativo.
# list_contact_messages: função assíncrona; recebe a própria instância (`self`), limit (int);
# retorna
# list[ContactMessageRecord].
    async def list_contact_messages(self, limit: int = 50) -> list[ContactMessageRecord]: ...

# Lista projetos ordenados e permite filtrar os arquivados.
    async def list_projects(self, *, only_active: bool) -> list[ProjectRecord]: ...

# Busca projeto por ID e retorna None quando ele não existe.
# get_project: função assíncrona; recebe a própria instância (`self`), project_id (str); retorna
# ProjectRecord | None.
    async def get_project(self, project_id: str) -> ProjectRecord | None: ...

# Cria e devolve um registro de projeto persistido.
# create_project: função assíncrona; recebe a própria instância (`self`), record
# (ProjectRecord); retorna
# ProjectRecord.
    async def create_project(self, record: ProjectRecord) -> ProjectRecord: ...

# Aplica atualização parcial ao projeto e retorna None se o ID não existir.
# update_project: função assíncrona; recebe a própria instância (`self`), project_id (str),
# updates
# (dict[str, Any]); retorna ProjectRecord | None.
    async def update_project(
        self, project_id: str, updates: dict[str, Any]
    ) -> ProjectRecord | None: ...

# Exclui projeto pelo ID e informa se encontrou o registro.
    async def delete_project(self, project_id: str) -> bool: ...

# Lista publicações visíveis ao público ou todas para o painel administrativo.
# list_publications: função assíncrona; recebe a própria instância (`self`); retorna
# list[PublicationRecord].
    async def list_publications(self, *, only_published: bool) -> list[PublicationRecord]: ...

# Busca publicação pelo ID e retorna None quando ela não existe.
# get_publication: função assíncrona; recebe a própria instância (`self`), publication_id (str);
# retorna
# PublicationRecord | None.
    async def get_publication(self, publication_id: str) -> PublicationRecord | None: ...

# Persiste uma publicação e retorna o registro criado.
# create_publication: função assíncrona; recebe a própria instância (`self`), record
# (PublicationRecord);
# retorna PublicationRecord.
    async def create_publication(self, record: PublicationRecord) -> PublicationRecord: ...

# Atualiza campos editoriais e retorna None se a publicação não existir.
# update_publication: função assíncrona; recebe a própria instância (`self`), publication_id
# (str), updates
# (dict[str, Any]); retorna PublicationRecord | None.
    async def update_publication(
        self, publication_id: str, updates: dict[str, Any]
    ) -> PublicationRecord | None: ...

# Remove publicação pelo ID e informa se ela foi encontrada.
# delete_publication: função assíncrona; recebe a própria instância (`self`), publication_id
# (str); retorna
# bool.
    async def delete_publication(self, publication_id: str) -> bool: ...


# Adapta as operações de domínio a coleções Firestore e mantém o cliente associado ao loop ativo.
class FirestoreRepository:
    """Async Cloud Firestore repository bound to FastAPI app state."""

# Armazena configurações e inicializa estado do cliente, sem conectar antes da primeira operação.
    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._client: firestore.AsyncClient | None = None
        self._client_loop: asyncio.AbstractEventLoop | None = None
        self._seeded = False
        self._lock = asyncio.Lock()

# Cria cliente Firestore com credenciais ou falha se a autenticação não estiver válida.
    def _build_client(self) -> firestore.AsyncClient:
        sa_info = self._settings.parse_service_account_info()
        project_id = (
            self._settings.firebase_project_id.strip()
            or (str(sa_info["project_id"]) if sa_info else "")
        )
        database_id = self._settings.firebase_database_id.strip() or "(default)"

        if sa_info is not None:
            creds = service_account.Credentials.from_service_account_info(sa_info)  # type: ignore[no-untyped-call]
            return firestore.AsyncClient(
                project=project_id,
                database=database_id,
                credentials=creds,
            )

        if (
            self._settings.has_google_application_credentials_file
            or self._settings.has_firestore_emulator
        ):
            return firestore.AsyncClient(
                project=project_id or None,
                database=database_id,
            )

        raise RuntimeError(
            "Configuracao Firebase Firestore ausente: defina FIREBASE_PROJECT_ID e "
            "FIREBASE_SERVICE_ACCOUNT_JSON (ou FIRESTORE_EMULATOR_HOST)."
        )

# Reutiliza cliente do loop atual ou recria a conexão quando o event loop mudou.
    def _get_client(self) -> firestore.AsyncClient:
        current_loop = asyncio.get_running_loop()
        if self._client is None or self._client_loop is not current_loop:
            if self._client is not None:
                self._client.close()  # type: ignore[no-untyped-call]
            self._client = self._build_client()
            self._client_loop = current_loop
        return self._client

# Insere projetos iniciais uma única vez usando marcador e lote atômico no Firestore.
    async def ensure_ready(self) -> None:
        if self._seeded:
            return
        async with self._lock:
            if self._seeded:
                return
            client = self._get_client()
            marker_ref = client.collection(COLLECTION_SYSTEM_STATE).document("projects_seeded")
            marker_snap = await marker_ref.get()
            if marker_snap.exists:
                self._seeded = True
                return

            batch = client.batch()
            batch.create(marker_ref, {"value": "1", "seeded_at": utcnow()})
            for item in INITIAL_PROJECTS:
                proj = ProjectRecord(
                    title=str(item["title"]),
                    tag=str(item["tag"]),
                    description=str(item["description"]),
                    status=str(item["status"]),
                    display_order=int(item["display_order"]),
                )
                batch.set(client.collection(COLLECTION_PROJECTS).document(proj.id), proj.to_dict())
            try:
                await batch.commit()
            except AlreadyExists:
                pass
            self._seeded = True

# Fecha o cliente Firestore e remove referências locais aos recursos fechados.
    async def close(self) -> None:
        if self._client is not None:
            self._client.close()  # type: ignore[no-untyped-call]
            self._client = None
            self._client_loop = None

# Lê e converte o documento de doação pelo ID, retornando None se não estiver presente.
# get_donation: função assíncrona; recebe a própria instância (`self`), donation_id (str); retorna
# DonationRecord | None.
    async def get_donation(self, donation_id: str) -> DonationRecord | None:
        snap = await self._get_client().collection(COLLECTION_DONATIONS).document(donation_id).get()
        if not snap.exists:
            return None
        data = snap.to_dict() or {}
        return DonationRecord.from_dict(snap.id, data)

# Consulta pela chave idempotente para reutilizar cobranças já criadas.
# get_donation_by_idempotency_key: função assíncrona; recebe a própria instância (`self`),
# idempotency_key
# (str); retorna DonationRecord | None.
    async def get_donation_by_idempotency_key(
        self, idempotency_key: str
    ) -> DonationRecord | None:
        query = (
            self._get_client()
            .collection(COLLECTION_DONATIONS)
            .where(filter=FieldFilter("idempotency_key", "==", idempotency_key))
            .limit(1)
        )
        docs = [doc async for doc in query.stream()]
        if not docs:
            return None
        return DonationRecord.from_dict(docs[0].id, docs[0].to_dict() or {})

# Localiza a doação vinculada ao identificador retornado pelo provedor de pagamentos.
# get_donation_by_provider_payment_id: função assíncrona; recebe a própria instância (`self`),
# provider_payment_id (str); retorna DonationRecord | None.
    async def get_donation_by_provider_payment_id(
        self, provider_payment_id: str
    ) -> DonationRecord | None:
        query = (
            self._get_client()
            .collection(COLLECTION_DONATIONS)
            .where(filter=FieldFilter("provider_payment_id", "==", provider_payment_id))
            .limit(1)
        )
        docs = [doc async for doc in query.stream()]
        if not docs:
            return None
        return DonationRecord.from_dict(docs[0].id, docs[0].to_dict() or {})

# Grava os campos da doação no documento cujo ID pertence ao registro.
# create_donation: função assíncrona; recebe a própria instância (`self`), record
# (DonationRecord); retorna
# DonationRecord.
    async def create_donation(self, record: DonationRecord) -> DonationRecord:
        await (
            self._get_client()
            .collection(COLLECTION_DONATIONS)
            .document(record.id)
            .set(record.to_dict())
        )
        return record

# Atualiza status e timestamp da doação e devolve o modelo atualizado ou None.
# update_donation_status: função assíncrona; recebe a própria instância (`self`), donation_id
# (str),
# new_status (str); retorna DonationRecord | None.
    async def update_donation_status(
        self, donation_id: str, new_status: str
    ) -> DonationRecord | None:
        doc_ref = self._get_client().collection(COLLECTION_DONATIONS).document(donation_id)
        snap = await doc_ref.get()
        if not snap.exists:
            return None
        now = utcnow()
        await doc_ref.update({"status": new_status, "updated_at": now})
        updated = DonationRecord.from_dict(snap.id, snap.to_dict() or {})
        updated.status = new_status
        updated.updated_at = now
        return updated

# Retorna doações ordenadas da mais recente à mais antiga com limite de resultados.
# list_donations: função assíncrona; recebe a própria instância (`self`), limit (int); retorna
# list[DonationRecord].
    async def list_donations(self, limit: int = 50) -> list[DonationRecord]:
        query = (
            self._get_client()
            .collection(COLLECTION_DONATIONS)
            .order_by("created_at", direction=firestore.Query.DESCENDING)
            .limit(limit)
        )
        return [
            DonationRecord.from_dict(doc.id, doc.to_dict() or {}) async for doc in query.stream()
        ]

# Calcula no Firestore a quantidade e o total em centavos das doações bem-sucedidas.
    async def get_transparency_summary(self) -> tuple[int, int]:
        filtered_query: Any = self._get_client().collection(COLLECTION_DONATIONS).where(
            filter=FieldFilter("status", "==", "succeeded")
        )
        agg_query: Any = filtered_query.count(alias="total_count").sum(
            "amount_cents", alias="total_cents"
        )
        rows = await agg_query.get()
        if not rows or not rows[0]:
            return (0, 0)
        values = {entry.alias: int(entry.value or 0) for entry in rows[0]}
        return (values.get("total_count", 0), values.get("total_cents", 0))

# Cria marcador de evento atomicamente e retorna False se o identificador já foi processado.
# record_webhook_event_if_new: função assíncrona; recebe a própria instância (`self`), event_id
# (str),
# event_type (str); retorna bool.
    async def record_webhook_event_if_new(self, event_id: str, event_type: str) -> bool:
        event = WebhookEventRecord(event_id=event_id, event_type=event_type)
        doc_ref = self._get_client().collection(COLLECTION_WEBHOOK_EVENTS).document(event_id)
        try:
            await doc_ref.create(event.to_dict())
        except AlreadyExists:
            return False
        return True

# Grava a mensagem minimizada em sua coleção e retorna o registro fornecido.
# create_contact_message: função assíncrona; recebe a própria instância (`self`), record
# (ContactMessageRecord); retorna ContactMessageRecord.
    async def create_contact_message(
        self, record: ContactMessageRecord
    ) -> ContactMessageRecord:
        await (
            self._get_client()
            .collection(COLLECTION_CONTACT_MESSAGES)
            .document(record.id)
            .set(record.to_dict())
        )
        return record

# Lista mensagens recentes para consumo pelo painel administrativo.
# list_contact_messages: função assíncrona; recebe a própria instância (`self`), limit (int);
# retorna
# list[ContactMessageRecord].
    async def list_contact_messages(self, limit: int = 50) -> list[ContactMessageRecord]:
        query = (
            self._get_client()
            .collection(COLLECTION_CONTACT_MESSAGES)
            .order_by("created_at", direction=firestore.Query.DESCENDING)
            .limit(limit)
        )
        return [
            ContactMessageRecord.from_dict(doc.id, doc.to_dict() or {})
            async for doc in query.stream()
        ]

# Lista projetos em ordem de exibição e filtra arquivados quando solicitado.
    async def list_projects(self, *, only_active: bool) -> list[ProjectRecord]:
        base = self._get_client().collection(COLLECTION_PROJECTS)
        query: Any = (
            base.where(filter=FieldFilter("status", "==", "active")) if only_active else base
        )
        query = query.order_by("display_order", direction=firestore.Query.ASCENDING).order_by(
            "created_at", direction=firestore.Query.ASCENDING
        )
        return [
            ProjectRecord.from_dict(doc.id, doc.to_dict() or {}) async for doc in query.stream()
        ]

# Recupera e converte um documento de projeto, ou retorna None quando ausente.
# get_project: função assíncrona; recebe a própria instância (`self`), project_id (str); retorna
# ProjectRecord | None.
    async def get_project(self, project_id: str) -> ProjectRecord | None:
        snap = await self._get_client().collection(COLLECTION_PROJECTS).document(project_id).get()
        if not snap.exists:
            return None
        return ProjectRecord.from_dict(snap.id, snap.to_dict() or {})

# Persiste um projeto com o ID definido pelo registro e o devolve ao chamador.
# create_project: função assíncrona; recebe a própria instância (`self`), record
# (ProjectRecord); retorna
# ProjectRecord.
    async def create_project(self, record: ProjectRecord) -> ProjectRecord:
        await (
            self._get_client()
            .collection(COLLECTION_PROJECTS)
            .document(record.id)
            .set(record.to_dict())
        )
        return record

# Atualiza os campos enviados e timestamp, devolvendo o documento combinado ou None.
# update_project: função assíncrona; recebe a própria instância (`self`), project_id (str),
# updates
# (dict[str, Any]); retorna ProjectRecord | None.
    async def update_project(
        self, project_id: str, updates: dict[str, Any]
    ) -> ProjectRecord | None:
        doc_ref = self._get_client().collection(COLLECTION_PROJECTS).document(project_id)
        snap = await doc_ref.get()
        if not snap.exists:
            return None
        payload = {**updates, "updated_at": utcnow()}
        await doc_ref.update(payload)
        merged = {**(snap.to_dict() or {}), **payload}
        return ProjectRecord.from_dict(snap.id, merged)

# Exclui o documento do projeto e retorna False quando ele não existia.
    async def delete_project(self, project_id: str) -> bool:
        doc_ref = self._get_client().collection(COLLECTION_PROJECTS).document(project_id)
        snap = await doc_ref.get()
        if not snap.exists:
            return False
        await doc_ref.delete()
        return True

# Lista conteúdo publicado por data ou todas as publicações por data de criação.
# list_publications: função assíncrona; recebe a própria instância (`self`); retorna
# list[PublicationRecord].
    async def list_publications(self, *, only_published: bool) -> list[PublicationRecord]:
        base = self._get_client().collection(COLLECTION_PUBLICATIONS)
        if only_published:
            query: Any = (
                base.where(filter=FieldFilter("is_published", "==", True))
                .order_by("published_at", direction=firestore.Query.DESCENDING)
                .order_by("created_at", direction=firestore.Query.DESCENDING)
            )
        else:
            query = base.order_by("created_at", direction=firestore.Query.DESCENDING)
        return [
            PublicationRecord.from_dict(doc.id, doc.to_dict() or {})
            async for doc in query.stream()
        ]

# Recupera uma publicação específica e retorna None se o documento estiver ausente.
# get_publication: função assíncrona; recebe a própria instância (`self`), publication_id (str);
# retorna
# PublicationRecord | None.
    async def get_publication(self, publication_id: str) -> PublicationRecord | None:
        snap = (
            await self._get_client()
            .collection(COLLECTION_PUBLICATIONS)
            .document(publication_id)
            .get()
        )
        if not snap.exists:
            return None
        return PublicationRecord.from_dict(snap.id, snap.to_dict() or {})

# Persiste o conteúdo editorial e devolve o registro criado.
# create_publication: função assíncrona; recebe a própria instância (`self`), record
# (PublicationRecord);
# retorna PublicationRecord.
    async def create_publication(self, record: PublicationRecord) -> PublicationRecord:
        await (
            self._get_client()
            .collection(COLLECTION_PUBLICATIONS)
            .document(record.id)
            .set(record.to_dict())
        )
        return record

# Atualiza conteúdo/visibilidade e registra published_at na primeira publicação.
# update_publication: função assíncrona; recebe a própria instância (`self`), publication_id
# (str), updates
# (dict[str, Any]); retorna PublicationRecord | None.
    async def update_publication(
        self, publication_id: str, updates: dict[str, Any]
    ) -> PublicationRecord | None:
        doc_ref = self._get_client().collection(COLLECTION_PUBLICATIONS).document(publication_id)
        snap = await doc_ref.get()
        if not snap.exists:
            return None
        current = snap.to_dict() or {}
        now = utcnow()
        payload = {**updates, "updated_at": now}
        if payload.get("is_published") is True and current.get("published_at") is None:
            payload.setdefault("published_at", now)
        await doc_ref.update(payload)
        merged = {**current, **payload}
        return PublicationRecord.from_dict(snap.id, merged)

# Exclui documento de publicação e informa se ele existia.
# delete_publication: função assíncrona; recebe a própria instância (`self`), publication_id
# (str); retorna
# bool.
    async def delete_publication(self, publication_id: str) -> bool:
        doc_ref = self._get_client().collection(COLLECTION_PUBLICATIONS).document(publication_id)
        snap = await doc_ref.get()
        if not snap.exists:
            return False
        await doc_ref.delete()
        return True


# Obtém o repositório do estado FastAPI e garante sua preparação antes de entregá-lo à rota.
async def get_db_repo(request: Request) -> DatabaseRepository:
    repo: DatabaseRepository = request.app.state.db
    await repo.ensure_ready()
    return repo
