from __future__ import annotations

from copy import deepcopy
from datetime import UTC, datetime
from typing import Any

from app.db.models import (
    INITIAL_PROJECTS,
    ContactMessageRecord,
    DonationRecord,
    ProjectRecord,
    PublicationRecord,
    WebhookEventRecord,
    utcnow,
)


class InMemoryRepository:
    """In-memory DatabaseRepository used strictly in automated tests (APP_ENV=test)."""

    def __init__(self) -> None:
        self._donations: dict[str, DonationRecord] = {}
        self._webhook_events: dict[str, WebhookEventRecord] = {}
        self._contact_messages: dict[str, ContactMessageRecord] = {}
        self._projects: dict[str, ProjectRecord] = {}
        self._publications: dict[str, PublicationRecord] = {}
        self._system_state: dict[str, str] = {}
        self._seeded = False

    async def ensure_ready(self) -> None:
        if self._seeded:
            return
        if "projects_seeded" not in self._system_state:
            for item in INITIAL_PROJECTS:
                proj = ProjectRecord(
                    title=str(item["title"]),
                    tag=str(item["tag"]),
                    description=str(item["description"]),
                    status=str(item["status"]),
                    display_order=int(item["display_order"]),
                )
                self._projects[proj.id] = proj
            self._system_state["projects_seeded"] = "1"
        self._seeded = True

    async def close(self) -> None:
        return None

    async def get_donation(self, donation_id: str) -> DonationRecord | None:
        item = self._donations.get(donation_id)
        return deepcopy(item) if item is not None else None

    async def get_donation_by_idempotency_key(
        self, idempotency_key: str
    ) -> DonationRecord | None:
        for item in self._donations.values():
            if item.idempotency_key == idempotency_key:
                return deepcopy(item)
        return None

    async def get_donation_by_provider_payment_id(
        self, provider_payment_id: str
    ) -> DonationRecord | None:
        for item in self._donations.values():
            if item.provider_payment_id == provider_payment_id:
                return deepcopy(item)
        return None

    async def create_donation(self, record: DonationRecord) -> DonationRecord:
        stored = deepcopy(record)
        self._donations[stored.id] = stored
        return deepcopy(stored)

    async def update_donation_status(
        self, donation_id: str, new_status: str
    ) -> DonationRecord | None:
        item = self._donations.get(donation_id)
        if item is None:
            return None
        item.status = new_status
        item.updated_at = utcnow()
        return deepcopy(item)

    async def list_donations(self, limit: int = 50) -> list[DonationRecord]:
        items = sorted(self._donations.values(), key=lambda x: x.created_at, reverse=True)
        return [deepcopy(item) for item in items[:limit]]

    async def get_transparency_summary(self) -> tuple[int, int]:
        confirmed = [d for d in self._donations.values() if d.status == "succeeded"]
        return (len(confirmed), sum(d.amount_cents for d in confirmed))

    async def record_webhook_event_if_new(self, event_id: str, event_type: str) -> bool:
        if event_id in self._webhook_events:
            return False
        self._webhook_events[event_id] = WebhookEventRecord(
            event_id=event_id,
            event_type=event_type,
        )
        return True

    async def create_contact_message(
        self, record: ContactMessageRecord
    ) -> ContactMessageRecord:
        stored = deepcopy(record)
        self._contact_messages[stored.id] = stored
        return deepcopy(stored)

    async def list_contact_messages(self, limit: int = 50) -> list[ContactMessageRecord]:
        items = sorted(self._contact_messages.values(), key=lambda x: x.created_at, reverse=True)
        return [deepcopy(item) for item in items[:limit]]

    async def list_projects(self, *, only_active: bool) -> list[ProjectRecord]:
        items = [
            p for p in self._projects.values() if (not only_active or p.status == "active")
        ]
        items.sort(key=lambda p: (p.display_order, p.created_at))
        return [deepcopy(p) for p in items]

    async def get_project(self, project_id: str) -> ProjectRecord | None:
        item = self._projects.get(project_id)
        return deepcopy(item) if item is not None else None

    async def create_project(self, record: ProjectRecord) -> ProjectRecord:
        stored = deepcopy(record)
        self._projects[stored.id] = stored
        return deepcopy(stored)

    async def update_project(
        self, project_id: str, updates: dict[str, Any]
    ) -> ProjectRecord | None:
        item = self._projects.get(project_id)
        if item is None:
            return None
        for key, value in updates.items():
            setattr(item, key, value)
        item.updated_at = utcnow()
        return deepcopy(item)

    async def delete_project(self, project_id: str) -> bool:
        return self._projects.pop(project_id, None) is not None

    async def list_publications(self, *, only_published: bool) -> list[PublicationRecord]:
        items = [
            p
            for p in self._publications.values()
            if (not only_published or p.is_published is True)
        ]
        if only_published:
            epoch = datetime.min.replace(tzinfo=UTC)
            items.sort(
                key=lambda p: (p.published_at or epoch, p.created_at),
                reverse=True,
            )
        else:
            items.sort(key=lambda p: p.created_at, reverse=True)
        return [deepcopy(p) for p in items]

    async def get_publication(self, publication_id: str) -> PublicationRecord | None:
        item = self._publications.get(publication_id)
        return deepcopy(item) if item is not None else None

    async def create_publication(self, record: PublicationRecord) -> PublicationRecord:
        stored = deepcopy(record)
        self._publications[stored.id] = stored
        return deepcopy(stored)

    async def update_publication(
        self, publication_id: str, updates: dict[str, Any]
    ) -> PublicationRecord | None:
        item = self._publications.get(publication_id)
        if item is None:
            return None
        for key, value in updates.items():
            setattr(item, key, value)
        now = utcnow()
        if updates.get("is_published") is True and item.published_at is None:
            item.published_at = now
        item.updated_at = now
        return deepcopy(item)

    async def delete_publication(self, publication_id: str) -> bool:
        return self._publications.pop(publication_id, None) is not None
