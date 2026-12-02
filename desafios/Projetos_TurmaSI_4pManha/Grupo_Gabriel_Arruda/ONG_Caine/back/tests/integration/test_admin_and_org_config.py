import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.db.models import ContactMessage, Donation
from app.main import create_app


@pytest.fixture
async def admin_client(tmp_path):
    settings = Settings(
        app_env="test",
        database_url=f"sqlite+aiosqlite:///{tmp_path / 'admin.db'}",
        admin_api_key="super-secret-admin-key-2026",
        pii_hash_salt="admin-test-salt-123456",
        org_whatsapp_digits="5581999990000",
        org_facebook_url="https://facebook.com/ongcaine",
        org_public_email="contato@ongcaine.org",
    )
    app = create_app(settings=settings)
    await app.state.db.ensure_schema()
    async with app.state.db.session_factory() as session:
        session.add(
            ContactMessage(
                id="msg-1",
                category="alimentos",
                sender_name="Ana",
                sender_contact_masked="an***@example.org",
                sender_contact_hash="hash-secret-do-not-expose",
                message="Entrega de cestas.",
                lgpd_consent=True,
            )
        )
        session.add(
            Donation(
                id="don-static-1",
                amount_cents=3000,
                currency="brl",
                provider="static_pix",
                idempotency_key="idem-static-1",
                status="pending",
                donor_name="Pedro",
                donor_doc_hash="doc-hash-secret",
                donor_doc_masked="***.***.***-25",
                pix_copy_paste="000201STATIC",
            )
        )
        session.add(
            Donation(
                id="don-stripe-1",
                amount_cents=4000,
                currency="brl",
                provider="stripe",
                provider_payment_id="pi_123",
                idempotency_key="idem-stripe-1",
                status="pending",
                pix_copy_paste="000201STRIPE",
            )
        )
        await session.commit()

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as c:
            yield c
    finally:
        await app.state.db.dispose()


async def test_admin_endpoints_require_valid_key_and_redact_hashes(admin_client) -> None:
    no_key = await admin_client.get("/api/v1/admin/messages")
    assert no_key.status_code == 401

    wrong_key = await admin_client.get(
        "/api/v1/admin/donations",
        headers={"X-Admin-Key": "wrong"},
    )
    assert wrong_key.status_code == 401

    msgs = await admin_client.get(
        "/api/v1/admin/messages",
        headers={"X-Admin-Key": "super-secret-admin-key-2026"},
    )
    assert msgs.status_code == 200
    msg_items = msgs.json()["items"]
    assert len(msg_items) == 1
    assert msg_items[0]["sender_contact_masked"] == "an***@example.org"
    assert "hash-secret-do-not-expose" not in str(msg_items)

    donations = await admin_client.get(
        "/api/v1/admin/donations",
        headers={"X-Admin-Key": "super-secret-admin-key-2026"},
    )
    assert donations.status_code == 200
    don_items = donations.json()["items"]
    assert len(don_items) == 2
    assert "doc-hash-secret" not in str(don_items)


async def test_admin_can_confirm_static_pix_but_cannot_override_stripe(admin_client) -> None:
    headers = {"X-Admin-Key": "super-secret-admin-key-2026"}
    confirm_static = await admin_client.patch(
        "/api/v1/admin/donations/don-static-1/confirm",
        headers=headers,
    )
    assert confirm_static.status_code == 200
    assert confirm_static.json()["status"] == "succeeded"

    confirm_stripe = await admin_client.patch(
        "/api/v1/admin/donations/don-stripe-1/confirm",
        headers=headers,
    )
    assert confirm_stripe.status_code == 409


async def test_org_info_exposes_configured_public_channels(admin_client) -> None:
    resp = await admin_client.get("/api/v1/org/info")
    assert resp.status_code == 200
    data = resp.json()
    assert data["whatsapp_url"] == "https://wa.me/5581999990000"
    assert data["facebook_url"] == "https://facebook.com/ongcaine"
    assert data["public_email"] == "contato@ongcaine.org"
