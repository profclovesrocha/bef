# Responsabilidade da pasta: define modelos, contratos de persistência e implementação do
# repositório.
# Responsabilidade: define registros de domínio e conversões para documentos Firestore.
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

COLLECTION_DONATIONS = "donations"
COLLECTION_WEBHOOK_EVENTS = "webhook_events"
COLLECTION_CONTACT_MESSAGES = "contact_messages"
COLLECTION_PROJECTS = "projects"
COLLECTION_PUBLICATIONS = "publications"
COLLECTION_SYSTEM_STATE = "system_state"

INITIAL_PROJECTS: tuple[dict[str, Any], ...] = (
    {
        "title": "Acolhimento às famílias e cuidadores",
        "tag": "Escuta e orientação",
        "description": (
            "Rodas de conversa, encaminhamento solidário e apoio contínuo a mães, pais e "
            "cuidadores de pessoas com deficiência e TEA."
        ),
        "status": "active",
        "display_order": 1,
    },
    {
        "title": "Desenvolvimento e autonomia",
        "tag": "Atividades inclusivas",
        "description": (
            "Ações educativas e oficinas pensadas para estimular habilidades sociais, expressão "
            "e convivência segura no próprio tempo."
        ),
        "status": "active",
        "display_order": 2,
    },
    {
        "title": "Rede solidária de alimentos",
        "tag": "Segurança alimentar",
        "description": (
            "Arrecadação e distribuição de cestas básicas e itens essenciais para famílias "
            "acompanhadas pela ONG."
        ),
        "status": "active",
        "display_order": 3,
    },
)


# Gera um instante atual com fuso UTC para gravar datas consistentes nos registros.
def utcnow() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(UTC)


# Converte datas Firestore/ISO para datetime UTC; retorna None quando não há valor.
def coerce_utc(value: Any) -> datetime | None:
    """Normalize Firestore timestamps or ISO strings into timezone-aware UTC datetimes."""
    if value is None:
        return None
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=UTC)
        return value.astimezone(UTC)
    if isinstance(value, str):
        parsed = datetime.fromisoformat(value)
        return parsed.replace(tzinfo=UTC) if parsed.tzinfo is None else parsed.astimezone(UTC)
    raise TypeError(f"Unsupported datetime value: {type(value).__name__}")


# Garante uma data UTC, escolhendo o padrão recebido ou o instante atual se o valor estiver
# ausente.
def _require_utc(value: Any, default: datetime | None = None) -> datetime:
    coerced = coerce_utc(value)
    if coerced is not None:
        return coerced
    return default if default is not None else utcnow()


# Registro de domínio de uma doação, com cobrança e apenas referências/identificadores
# minimizados.
# Inclui amount_cents, provider, idempotency_key, pix_copy_paste, id e datas de ciclo de vida.
# currency, provider_payment_id, status, ....
@dataclass
class DonationRecord:
    """Domain representation of a donation document stored in Cloud Firestore."""

    amount_cents: int
    provider: str
    idempotency_key: str
    pix_copy_paste: str
    id: str = field(default_factory=lambda: str(uuid4()))
    currency: str = "brl"
    provider_payment_id: str | None = None
    status: str = "pending"
    donor_name: str | None = None
    donor_doc_hash: str | None = None
    donor_doc_masked: str | None = None
    donor_email_hash: str | None = None
    qr_image_url: str | None = None
    expires_at: datetime | None = None
    created_at: datetime = field(default_factory=utcnow)
    updated_at: datetime = field(default_factory=utcnow)

# Serializa o registro para persistência, incluindo status, cobrança e dados pessoais minimizados.
    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "amount_cents": self.amount_cents,
            "currency": self.currency,
            "provider": self.provider,
            "provider_payment_id": self.provider_payment_id,
            "idempotency_key": self.idempotency_key,
            "status": self.status,
            "donor_name": self.donor_name,
            "donor_doc_hash": self.donor_doc_hash,
            "donor_doc_masked": self.donor_doc_masked,
            "donor_email_hash": self.donor_email_hash,
            "pix_copy_paste": self.pix_copy_paste,
            "qr_image_url": self.qr_image_url,
            "expires_at": self.expires_at,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }

# Reconstrói uma doação do documento armazenado, aplicando tipos padrão e normalização temporal.
# from_dict: função; recebe a classe que chama o método (`cls`), doc_id (str), data (dict[str,
# Any]); retorna
# DonationRecord.
    @classmethod
    def from_dict(cls, doc_id: str, data: dict[str, Any]) -> DonationRecord:
        created = _require_utc(data.get("created_at"))
        return cls(
            id=str(data.get("id") or doc_id),
            amount_cents=int(data["amount_cents"]),
            currency=str(data.get("currency", "brl")),
            provider=str(data["provider"]),
            provider_payment_id=data.get("provider_payment_id"),
            idempotency_key=str(data["idempotency_key"]),
            status=str(data.get("status", "pending")),
            donor_name=data.get("donor_name"),
            donor_doc_hash=data.get("donor_doc_hash"),
            donor_doc_masked=data.get("donor_doc_masked"),
            donor_email_hash=data.get("donor_email_hash"),
            pix_copy_paste=str(data["pix_copy_paste"]),
            qr_image_url=data.get("qr_image_url"),
            expires_at=coerce_utc(data.get("expires_at")),
            created_at=created,
            updated_at=_require_utc(data.get("updated_at"), default=created),
        )


# Marcador de webhook processado para impedir que o mesmo evento altere uma doação mais de uma
# vez.
@dataclass
class WebhookEventRecord:
    """Processed payment webhook event marker for idempotent handling."""

    event_id: str
    event_type: str
    processed_at: datetime = field(default_factory=utcnow)

# Serializa o identificador, tipo e data de processamento do webhook.
    def to_dict(self) -> dict[str, Any]:
        return {
            "event_id": self.event_id,
            "event_type": self.event_type,
            "processed_at": self.processed_at,
        }


# Mensagem de contato com consentimento e contato armazenado de forma minimizada.
# Contém category, sender_name, sender_contact_masked,
# sender_contact_hash, message, lgpd_consent, email_notified, id, ....
@dataclass
class ContactMessageRecord:
    """LGPD-minimized contact submission stored in Cloud Firestore."""

    category: str
    sender_name: str
    sender_contact_masked: str
    sender_contact_hash: str
    message: str
    lgpd_consent: bool = False
    email_notified: bool = False
    id: str = field(default_factory=lambda: str(uuid4()))
    created_at: datetime = field(default_factory=utcnow)

# Prepara a mensagem e seus metadados para armazenamento persistente.
    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "category": self.category,
            "sender_name": self.sender_name,
            "sender_contact_masked": self.sender_contact_masked,
            "sender_contact_hash": self.sender_contact_hash,
            "message": self.message,
            "lgpd_consent": self.lgpd_consent,
            "email_notified": self.email_notified,
            "created_at": self.created_at,
        }

# Reconstrói a mensagem persistida, convertendo campos e preenchendo valores opcionais ausentes.
# from_dict: função; recebe a classe que chama o método (`cls`), doc_id (str), data (dict[str,
# Any]); retorna
# ContactMessageRecord.
    @classmethod
    def from_dict(cls, doc_id: str, data: dict[str, Any]) -> ContactMessageRecord:
        return cls(
            id=str(data.get("id") or doc_id),
            category=str(data["category"]),
            sender_name=str(data["sender_name"]),
            sender_contact_masked=str(data["sender_contact_masked"]),
            sender_contact_hash=str(data["sender_contact_hash"]),
            message=str(data["message"]),
            lgpd_consent=bool(data.get("lgpd_consent", False)),
            email_notified=bool(data.get("email_notified", False)),
            created_at=_require_utc(data.get("created_at")),
        )


# Registro dos dados e ordenação de um projeto institucional exibido no site.
# Inclui title, tag, description, status, display_order e datas de criação/atualização.
# updated_at.
@dataclass
class ProjectRecord:
    """Social project displayed on the ONG CAINE website."""

    title: str
    tag: str
    description: str
    status: str = "active"
    display_order: int = 0
    id: str = field(default_factory=lambda: str(uuid4()))
    created_at: datetime = field(default_factory=utcnow)
    updated_at: datetime = field(default_factory=utcnow)

# Serializa os campos do projeto para persistência no repositório.
    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "title": self.title,
            "tag": self.tag,
            "description": self.description,
            "status": self.status,
            "display_order": self.display_order,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }

# Reconstrói um projeto persistido, usando o ID do documento e normalizando datas.
# from_dict: função; recebe a classe que chama o método (`cls`), doc_id (str), data (dict[str,
# Any]); retorna
# ProjectRecord.
    @classmethod
    def from_dict(cls, doc_id: str, data: dict[str, Any]) -> ProjectRecord:
        created = _require_utc(data.get("created_at"))
        return cls(
            id=str(data.get("id") or doc_id),
            title=str(data["title"]),
            tag=str(data["tag"]),
            description=str(data["description"]),
            status=str(data.get("status", "active")),
            display_order=int(data.get("display_order", 0)),
            created_at=created,
            updated_at=_require_utc(data.get("updated_at"), default=created),
        )


# Registro de notícia/publicação com conteúdo, imagem e estado de visibilidade pública.
# Inclui title, category, summary, content, cover_image_url, publicação e datas.
# is_published, published_at, id, ....
@dataclass
class PublicationRecord:
    """Publication / news post managed by the ONG team."""

    title: str
    category: str
    summary: str
    content: str
    cover_image_url: str | None = None
    is_published: bool = True
    published_at: datetime | None = None
    id: str = field(default_factory=lambda: str(uuid4()))
    created_at: datetime = field(default_factory=utcnow)
    updated_at: datetime = field(default_factory=utcnow)

# Serializa conteúdo e estado editorial para persistência.
    def to_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "title": self.title,
            "category": self.category,
            "summary": self.summary,
            "content": self.content,
            "cover_image_url": self.cover_image_url,
            "is_published": self.is_published,
            "published_at": self.published_at,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }

# Reconstrói uma publicação do documento armazenado e normaliza suas datas.
# from_dict: função; recebe a classe que chama o método (`cls`), doc_id (str), data (dict[str,
# Any]); retorna
# PublicationRecord.
    @classmethod
    def from_dict(cls, doc_id: str, data: dict[str, Any]) -> PublicationRecord:
        created = _require_utc(data.get("created_at"))
        return cls(
            id=str(data.get("id") or doc_id),
            title=str(data["title"]),
            category=str(data["category"]),
            summary=str(data["summary"]),
            content=str(data["content"]),
            cover_image_url=data.get("cover_image_url"),
            is_published=bool(data.get("is_published", True)),
            published_at=coerce_utc(data.get("published_at")),
            created_at=created,
            updated_at=_require_utc(data.get("updated_at"), default=created),
        )
