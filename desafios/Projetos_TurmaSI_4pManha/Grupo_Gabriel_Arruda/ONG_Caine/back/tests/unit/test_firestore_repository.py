# Responsabilidade da pasta: contém testes unitários, de integração e de segurança do back-end.
# Responsabilidade deste arquivo: valida operações do repositório Firestore com cliente simulado.
from __future__ import annotations

import base64
import json
from datetime import UTC, datetime
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest
from google.api_core.exceptions import AlreadyExists

from app.core.config import Settings
from app.db.memory_repository import InMemoryRepository
from app.db.models import (
    ContactMessageRecord,
    DonationRecord,
    ProjectRecord,
    PublicationRecord,
    coerce_utc,
)
from app.db.repository import FirestoreRepository


# _dummy_sa_json: função; recebe project_id (str); retorna str.
def _dummy_sa_json(project_id: str = "ong-caine-test") -> str:
    return json.dumps(
        {
            "type": "service_account",
            "project_id": project_id,
            "client_email": f"backend@{project_id}.iam.gserviceaccount.com",
            "private_key": "dummy-key-material-for-unit-tests",
            "token_uri": "https://oauth2.googleapis.com/token",
        }
    )


# Classe _FakeSnapshot: simula um documento retornado pelo Firestore e oferece os métodos usados
# pelo repositório real.
class _FakeSnapshot:
# __init__: função; recebe a própria instância (`self`), doc_id (str), data (dict | None);
# retorna None.
    def __init__(self, doc_id: str, data: dict | None) -> None:
        self.id = doc_id
        self._data = data
        self.exists = data is not None

# to_dict: função; recebe a própria instância (`self`); retorna dict | None.
    def to_dict(self) -> dict | None:
        return dict(self._data) if self._data is not None else None


# Classe _FakeQuery: implementa uma implementação simulada usada pelo teste para controlar o
# comportamento da dependência real.
class _FakeQuery:
# __init__: inicializa a consulta simulada com o armazenamento, filtros, ordenação e limite do
# cenário.
# Recebe store (dict[str, dict]), filtros, ordenação e limit_val; não retorna valor.
    def __init__(self, store: dict[str, dict], filters=None, orders=None, limit_val=None) -> None:
        self._store = store
        self._filters = list(filters or [])
        self._orders = list(orders or [])
        self._limit = limit_val

# where: acumula uma condição de filtro e retorna uma nova consulta simulada com todos os
# critérios anteriores.
    def where(self, *, filter) -> _FakeQuery:  # noqa: A002
        return _FakeQuery(
            self._store,
            filters=[*self._filters, (filter.field_path, filter.value)],
            orders=self._orders,
            limit_val=self._limit,
        )

# order_by: registra o campo e a direção de ordenação e retorna uma consulta simulada atualizada.
    def order_by(self, field_path: str, *, direction: str = "ASCENDING") -> _FakeQuery:
        return _FakeQuery(
            self._store,
            filters=self._filters,
            orders=[*self._orders, (field_path, direction)],
            limit_val=self._limit,
        )

# limit: define a quantidade máxima de documentos e retorna uma consulta com esse limite aplicado.
    def limit(self, count: int) -> _FakeQuery:
        return _FakeQuery(self._store, filters=self._filters, orders=self._orders, limit_val=count)

# count: conta os documentos que correspondem aos filtros e entrega o total por meio da
# agregação simulada.
    def count(self, *, alias: str) -> _FakeAggQuery:
        return _FakeAggQuery(self._matching_docs(), count_alias=alias)

# _matching_docs: aplica filtros, ordenação e limite aos documentos armazenados e devolve
# snapshots correspondentes.
    def _matching_docs(self) -> list[_FakeSnapshot]:
        items = []
        for doc_id, data in self._store.items():
            if all(data.get(field) == val for field, val in self._filters):
                items.append(_FakeSnapshot(doc_id, data))
        for field_path, direction in reversed(self._orders):
            reverse = direction == "DESCENDING"
            items.sort(
                key=lambda s: (s.to_dict() or {}).get(field_path)
                or datetime.min.replace(tzinfo=UTC),
                reverse=reverse,
            )
        if self._limit is not None:
            items = items[: self._limit]
        return items

# stream: percorre assíncronamente os snapshots correspondentes e produz cada documento ao
# consumidor do teste.
    async def stream(self):
        for snap in self._matching_docs():
            yield snap


# Classe _FakeAggQuery: implementa uma implementação simulada usada pelo teste para controlar o
# comportamento da dependência real.
class _FakeAggQuery:
# __init__: função; recebe a própria instância (`self`), docs (list[_FakeSnapshot]), count_alias
# (str);
# retorna None.
    def __init__(self, docs: list[_FakeSnapshot], count_alias: str) -> None:
        self._docs = docs
        self._count_alias = count_alias
        self._sum_field: str | None = None
        self._sum_alias: str | None = None

# sum: função; recebe a própria instância (`self`), field_ref (str); retorna _FakeAggQuery.
    def sum(self, field_ref: str, *, alias: str) -> _FakeAggQuery:
        self._sum_field = field_ref
        self._sum_alias = alias
        return self

# get: função assíncrona; recebe a própria instância (`self`); retorna o cliente ou valor
# preparado pelo fixture do teste.
    async def get(self):
        results = [SimpleNamespace(alias=self._count_alias, value=len(self._docs))]
        if self._sum_field and self._sum_alias:
            total = sum(int((d.to_dict() or {}).get(self._sum_field, 0)) for d in self._docs)
            results.append(SimpleNamespace(alias=self._sum_alias, value=total))
        return [results]


# Classe _FakeDocRef: implementa uma implementação simulada usada pelo teste para controlar o
# comportamento da dependência real.
class _FakeDocRef:
# __init__: função; recebe a própria instância (`self`), store (dict[str, dict]), doc_id (str);
# retorna
# None.
    def __init__(self, store: dict[str, dict], doc_id: str) -> None:
        self._store = store
        self._doc_id = doc_id

# create: função assíncrona; recebe a própria instância (`self`), data (dict); retorna None.
    async def create(self, data: dict) -> None:
        if self._doc_id in self._store:
            raise AlreadyExists(f"{self._doc_id} already exists")
        self._store[self._doc_id] = dict(data)

# set: função assíncrona; recebe a própria instância (`self`), data (dict); retorna None.
    async def set(self, data: dict) -> None:
        self._store[self._doc_id] = dict(data)

# get: função assíncrona; recebe a própria instância (`self`); retorna _FakeSnapshot.
    async def get(self) -> _FakeSnapshot:
        return _FakeSnapshot(self._doc_id, self._store.get(self._doc_id))

# update: função assíncrona; recebe a própria instância (`self`), data (dict); retorna None.
    async def update(self, data: dict) -> None:
        if self._doc_id not in self._store:
            raise KeyError(self._doc_id)
        self._store[self._doc_id].update(data)

# delete: função assíncrona; recebe a própria instância (`self`); retorna None.
    async def delete(self) -> None:
        self._store.pop(self._doc_id, None)


# Classe _FakeCollection: implementa uma implementação simulada usada pelo teste para controlar
# o comportamento da dependência real.
class _FakeCollection(_FakeQuery):
# __init__: função; recebe a própria instância (`self`), store (dict[str, dict]); retorna None.
    def __init__(self, store: dict[str, dict]) -> None:
        super().__init__(store)

# document: função; recebe a própria instância (`self`), doc_id (str); retorna _FakeDocRef.
    def document(self, doc_id: str) -> _FakeDocRef:
        return _FakeDocRef(self._store, doc_id)


# Classe _FakeBatch: implementa uma implementação simulada usada pelo teste para controlar o
# comportamento da dependência real.
class _FakeBatch:
# __init__: função; recebe a própria instância (`self`); retorna None.
    def __init__(self) -> None:
        self._ops: list[tuple[str, _FakeDocRef, dict]] = []

# create: função; recebe a própria instância (`self`), doc_ref (_FakeDocRef), data (dict);
# retorna None.
    def create(self, doc_ref: _FakeDocRef, data: dict) -> None:
        self._ops.append(("create", doc_ref, dict(data)))

# set: função; recebe a própria instância (`self`), doc_ref (_FakeDocRef), data (dict); retorna
# None.
    def set(self, doc_ref: _FakeDocRef, data: dict) -> None:
        self._ops.append(("set", doc_ref, dict(data)))

# commit: função assíncrona; recebe a própria instância (`self`); retorna None.
    async def commit(self) -> None:
        for op, doc_ref, data in self._ops:
            if op == "create":
                await doc_ref.create(data)
            else:
                await doc_ref.set(data)


# Classe _FakeFirestoreClient: implementa uma implementação simulada usada pelo teste para
# controlar o comportamento da dependência real.
class _FakeFirestoreClient:
# __init__: função; recebe a própria instância (`self`); retorna None.
    def __init__(self) -> None:
        self.collections: dict[str, dict[str, dict]] = {}
        self.closed = False

# collection: função; recebe a própria instância (`self`), name (str); retorna _FakeCollection.
    def collection(self, name: str) -> _FakeCollection:
        store = self.collections.setdefault(name, {})
        return _FakeCollection(store)

# batch: função; recebe a própria instância (`self`); retorna _FakeBatch.
    def batch(self) -> _FakeBatch:
        return _FakeBatch()

# close: função; recebe a própria instância (`self`); retorna None.
    def close(self) -> None:
        self.closed = True


# test_settings_firebase_json_base64_and_invalid_inputs: função; não recebe argumentos externos;
# retorna None.
def test_settings_firebase_json_base64_and_invalid_inputs() -> None:
    raw_json = _dummy_sa_json("ong-caine-prod")
    b64_json = base64.b64encode(raw_json.encode("utf-8")).decode("ascii")

    cfg_raw = Settings(
        app_env="production",
        firebase_project_id=" ong-caine-prod ",
        firebase_database_id=" (default) ",
        firebase_service_account_json=f" '{raw_json}' ",
        pii_hash_salt="prod-strong-salt-1234567890",
        admin_api_key="prod-strong-admin-key-123456",
        payment_provider="static_pix",
        pix_key="71696297478",
    )
    assert not hasattr(cfg_raw, "database_url")
    assert not hasattr(cfg_raw, "is_ephemeral_db")
    assert cfg_raw.firebase_project_id == "ong-caine-prod"
    assert cfg_raw.firebase_database_id == "(default)"
    assert cfg_raw.parse_service_account_info()["project_id"] == "ong-caine-prod"
    cfg_raw.validate_production_safety()

    cfg_b64 = Settings(
        app_env="production",
        firebase_project_id="ong-caine-prod",
        firebase_service_account_json=b64_json,
        pii_hash_salt="prod-strong-salt-1234567890",
        admin_api_key="prod-strong-admin-key-123456",
        payment_provider="static_pix",
        pix_key="71696297478",
    )
    assert cfg_b64.parse_service_account_info()["client_email"].startswith("backend@")
    cfg_b64.validate_production_safety()

    with pytest.raises(ValueError):
        Settings(firebase_service_account_json="not-base64!!!").parse_service_account_info()
    with pytest.raises(ValueError):
        Settings(firebase_service_account_json="{bad json").parse_service_account_info()
    with pytest.raises(ValueError):
        Settings(
            firebase_service_account_json=json.dumps({"project_id": "x"})
        ).parse_service_account_info()

    # Coerce UTC helper checks
    naive = datetime(2026, 1, 1, 12, 0)
    assert coerce_utc(naive).tzinfo == UTC
    assert coerce_utc("2026-01-01T12:00:00Z").tzinfo == UTC
    assert coerce_utc(None) is None


# test_production_safety_requires_firebase_project_and_credentials: função; recebe monkeypatch
# (não
# informado); retorna None.
def test_production_safety_requires_firebase_project_and_credentials(monkeypatch) -> None:
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)
    monkeypatch.delenv("FIRESTORE_EMULATOR_HOST", raising=False)

    with pytest.raises(RuntimeError, match="FIREBASE_PROJECT_ID"):
        Settings(
            app_env="production",
            firebase_project_id="",
            firebase_service_account_json=_dummy_sa_json(),
            pii_hash_salt="prod-strong-salt-1234567890",
            admin_api_key="prod-strong-admin-key-123456",
            payment_provider="static_pix",
            pix_key="71696297478",
        ).validate_production_safety()

    with pytest.raises(RuntimeError, match="FIREBASE_SERVICE_ACCOUNT_JSON"):
        Settings(
            app_env="production",
            firebase_project_id="ong-caine-prod",
            firebase_service_account_json="",
            pii_hash_salt="prod-strong-salt-1234567890",
            admin_api_key="prod-strong-admin-key-123456",
            payment_provider="static_pix",
            pix_key="71696297478",
        ).validate_production_safety()

    with pytest.raises(RuntimeError, match="FIREBASE_SERVICE_ACCOUNT_JSON invalido"):
        Settings(
            app_env="production",
            firebase_project_id="ong-caine-prod",
            firebase_service_account_json="{invalid",
            pii_hash_salt="prod-strong-salt-1234567890",
            admin_api_key="prod-strong-admin-key-123456",
            payment_provider="static_pix",
            pix_key="71696297478",
        ).validate_production_safety()


# test_in_memory_repository_covers_crud_seed_and_aggregations: função assíncrona; não recebe
# argumentos externos;
# retorna None.
async def test_in_memory_repository_covers_crud_seed_and_aggregations() -> None:
    repo = InMemoryRepository()
    await repo.ensure_ready()

    projects = await repo.list_projects(only_active=True)
    assert len(projects) == 3
    assert [p.display_order for p in projects] == [1, 2, 3]

    assert await repo.delete_project(projects[0].id) is True
    await repo.ensure_ready()
    assert len(await repo.list_projects(only_active=True)) == 2

    assert await repo.record_webhook_event_if_new("evt_1", "PAYMENT_RECEIVED") is True
    assert await repo.record_webhook_event_if_new("evt_1", "PAYMENT_RECEIVED") is False

    d1 = DonationRecord(
        id="don-1",
        amount_cents=2500,
        currency="brl",
        provider="asaas",
        provider_payment_id="pay_1",
        idempotency_key="idem-1",
        status="pending",
        pix_copy_paste="000201",
    )
    await repo.create_donation(d1)
    assert (await repo.get_donation("don-1")) is not None
    assert (await repo.get_donation("missing")) is None
    assert (await repo.get_donation_by_idempotency_key("idem-1")) is not None
    assert (await repo.get_donation_by_idempotency_key("missing")) is None
    assert (await repo.get_donation_by_provider_payment_id("pay_1")) is not None
    assert (await repo.get_donation_by_provider_payment_id("missing")) is None
    assert len(await repo.list_donations(limit=10)) == 1
    assert await repo.update_donation_status("missing", "succeeded") is None
    await repo.update_donation_status("don-1", "succeeded")
    total_count, total_cents = await repo.get_transparency_summary()
    assert total_count == 1
    assert total_cents == 2500

    msg = ContactMessageRecord(
        id="msg-1",
        category="alimentos",
        sender_name="Ana",
        sender_contact_masked="an***@example.org",
        sender_contact_hash="hash-1",
        message="Cestas basicas disponiveis.",
        lgpd_consent=True,
        email_notified=True,
    )
    await repo.create_contact_message(msg)
    assert len(await repo.list_contact_messages(limit=10)) == 1

    pub = PublicationRecord(
        id="pub-1",
        title="Campanha",
        category="Acao",
        summary="Resumo da campanha.",
        content="Conteudo completo da campanha solidaria.",
        is_published=True,
        published_at=datetime.now(UTC),
    )
    await repo.create_publication(pub)
    assert await repo.get_publication("pub-1") is not None
    assert len(await repo.list_publications(only_published=True)) == 1
    assert len(await repo.list_publications(only_published=False)) == 1
    assert await repo.update_publication("missing", {"title": "x"}) is None
    assert await repo.delete_publication("pub-1") is True

    created_proj = await repo.create_project(
        ProjectRecord(
            id="proj-x",
            title="Novo",
            tag="Tag",
            description="Descricao do projeto",
            status="active",
            display_order=0,
        )
    )
    assert await repo.get_project(created_proj.id) is not None
    assert await repo.update_project("missing", {"title": "x"}) is None


# test_firestore_repository_full_crud_seed_and_emulator_paths: função assíncrona; recebe
# monkeypatch
# não recebe argumentos externos; retorna None.
async def test_firestore_repository_full_crud_seed_and_emulator_paths(monkeypatch) -> None:
    sa_json = _dummy_sa_json("ong-caine-prod")
    cfg = Settings(
        app_env="production",
        firebase_project_id="ong-caine-prod",
        firebase_database_id="(default)",
        firebase_service_account_json=sa_json,
        pii_hash_salt="prod-strong-salt-1234567890",
        admin_api_key="prod-strong-admin-key-123456",
        payment_provider="static_pix",
        pix_key="71696297478",
    )

    fake_client = _FakeFirestoreClient()
    with (
        patch(
            "app.db.repository.service_account.Credentials.from_service_account_info",
            return_value="fake-creds",
        ) as mock_creds,
        patch("app.db.repository.firestore.AsyncClient", return_value=fake_client) as mock_cls,
    ):
        repo = FirestoreRepository(cfg)

        # Seed runs once
        await repo.ensure_ready()
        assert len(await repo.list_projects(only_active=True)) == 3
        repo._seeded = False
        await repo.ensure_ready()
        assert len(await repo.list_projects(only_active=False)) == 3

        # Webhook atomic idempotency
        first = await repo.record_webhook_event_if_new("evt_dup", "PAYMENT_RECEIVED")
        second = await repo.record_webhook_event_if_new("evt_dup", "PAYMENT_RECEIVED")
        assert first is True
        assert second is False

        # Donations CRUD & aggregation
        don = DonationRecord(
            id="don-fs-1",
            amount_cents=4500,
            provider="asaas",
            provider_payment_id="pay_fs_1",
            idempotency_key="idem-fs-1",
            status="pending",
            pix_copy_paste="000201FS",
        )
        await repo.create_donation(don)
        assert (await repo.get_donation("don-fs-1")) is not None
        assert (await repo.get_donation("nonexistent")) is None
        assert (await repo.get_donation_by_idempotency_key("idem-fs-1")) is not None
        assert (await repo.get_donation_by_provider_payment_id("pay_fs_1")) is not None
        assert len(await repo.list_donations(limit=10)) == 1
        assert await repo.update_donation_status("nonexistent", "succeeded") is None
        updated_don = await repo.update_donation_status("don-fs-1", "succeeded")
        assert updated_don is not None and updated_don.status == "succeeded"
        assert await repo.get_transparency_summary() == (1, 4500)

        # Contact messages
        await repo.create_contact_message(
            ContactMessageRecord(
                id="msg-fs-1",
                category="alimentos",
                sender_name="Maria",
                sender_contact_masked="ma***@example.org",
                sender_contact_hash="hash-fs",
                message="Cestas basicas.",
                lgpd_consent=True,
                email_notified=True,
            )
        )
        assert len(await repo.list_contact_messages(limit=10)) == 1

        # Projects CRUD
        proj = await repo.create_project(
            ProjectRecord(
                id="proj-fs-1",
                title="Oficina",
                tag="Inclusao",
                description="Oficina semanal",
                status="active",
                display_order=0,
            )
        )
        assert (await repo.get_project(proj.id)) is not None
        assert (await repo.get_project("missing")) is None
        patched_proj = await repo.update_project(proj.id, {"status": "archived"})
        assert patched_proj is not None and patched_proj.status == "archived"
        assert await repo.update_project("missing", {"title": "x"}) is None
        assert await repo.delete_project(proj.id) is True
        assert await repo.delete_project("missing") is False

        # Publications CRUD
        pub = await repo.create_publication(
            PublicationRecord(
                id="pub-fs-1",
                title="Nota",
                category="Comunicado",
                summary="Resumo da nota",
                content="Conteudo da nota publicada",
                is_published=False,
            )
        )
        assert (await repo.get_publication(pub.id)) is not None
        assert (await repo.get_publication("missing")) is None
        assert len(await repo.list_publications(only_published=True)) == 0
        patched_pub = await repo.update_publication(pub.id, {"is_published": True})
        assert patched_pub is not None and patched_pub.published_at is not None
        assert len(await repo.list_publications(only_published=True)) == 1
        assert len(await repo.list_publications(only_published=False)) == 1
        assert await repo.update_publication("missing", {"title": "x"}) is None
        assert await repo.delete_publication(pub.id) is True
        assert await repo.delete_publication("missing") is False

        mock_creds.assert_called_once()
        mock_cls.assert_called_once_with(
            project="ong-caine-prod",
            database="(default)",
            credentials="fake-creds",
        )
        await repo.close()
        assert fake_client.closed is True

    # Emulator fallback path & missing config error path
    monkeypatch.setenv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080")
    emu_repo = FirestoreRepository(Settings(app_env="development", firebase_project_id="emu-proj"))
    with patch("app.db.repository.firestore.AsyncClient", return_value=MagicMock()) as emu_cls:
        await emu_repo.list_donations(limit=5)
        emu_cls.assert_called_once_with(project="emu-proj", database="(default)")
        await emu_repo.close()

    monkeypatch.delenv("FIRESTORE_EMULATOR_HOST", raising=False)
    monkeypatch.delenv("GOOGLE_APPLICATION_CREDENTIALS", raising=False)
    broken_repo = FirestoreRepository(Settings(app_env="development"))
    with pytest.raises(RuntimeError, match="Configuracao Firebase Firestore ausente"):
        await broken_repo.get_donation("any")
