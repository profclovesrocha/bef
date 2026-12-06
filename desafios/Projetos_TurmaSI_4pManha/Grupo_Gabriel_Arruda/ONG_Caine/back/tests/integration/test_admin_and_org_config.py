# Responsabilidade da pasta: contém testes unitários, de integração e de segurança do back-end.
# Responsabilidade: verifica autenticação admin e exposição segura das configurações públicas.
import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.db.models import ContactMessageRecord, DonationRecord
from app.main import create_app


# admin_client: função assíncrona; não recebe argumentos externos; retorna o cliente ou valor
# preparado pelo fixture do teste.
@pytest.fixture
async def admin_client():
    settings = Settings(
        app_env="test",
        admin_api_key="super-secret-admin-key-2026",
        pii_hash_salt="admin-test-salt-123456",
        org_whatsapp_digits="5581999990000",
        org_facebook_url="https://facebook.com/ongcaine",
        org_public_email="contato@ongcaine.org",
    )
    app = create_app(settings=settings)
    await app.state.db.ensure_ready()
    await app.state.db.create_contact_message(
        ContactMessageRecord(
            id="msg-1",
            category="alimentos",
            sender_name="Ana",
            sender_contact_masked="an***@example.org",
            sender_contact_hash="hash-secret-do-not-expose",
            message="Entrega de cestas.",
            lgpd_consent=True,
        )
    )
    await app.state.db.create_donation(
        DonationRecord(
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
    await app.state.db.create_donation(
        DonationRecord(
            id="don-asaas-1",
            amount_cents=4000,
            currency="brl",
            provider="asaas",
            provider_payment_id="pay_123",
            idempotency_key="idem-asaas-1",
            status="pending",
            pix_copy_paste="000201ASAAS",
        )
    )

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as c:
            yield c
    finally:
        await app.state.db.close()


# test_admin_endpoints_require_valid_key_and_redact_hashes: função assíncrona; recebe admin_client
# não recebe argumentos externos; retorna None.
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


# test_admin_can_confirm_static_pix_but_cannot_override_asaas: função assíncrona; recebe
# o cliente HTTP assíncrono admin_client; retorna None.
async def test_admin_can_confirm_static_pix_but_cannot_override_asaas(admin_client) -> None:
    headers = {"X-Admin-Key": "super-secret-admin-key-2026"}
    confirm_static = await admin_client.patch(
        "/api/v1/admin/donations/don-static-1/confirm",
        headers=headers,
    )
    assert confirm_static.status_code == 200
    assert confirm_static.json()["status"] == "succeeded"

    confirm_asaas = await admin_client.patch(
        "/api/v1/admin/donations/don-asaas-1/confirm",
        headers=headers,
    )
    assert confirm_asaas.status_code == 409


# test_org_info_exposes_configured_public_channels: função assíncrona; recebe admin_client (não
# informado); retorna None.
async def test_org_info_exposes_configured_public_channels(admin_client) -> None:
    resp = await admin_client.get("/api/v1/org/info")
    assert resp.status_code == 200
    data = resp.json()
    assert data["whatsapp_url"] == "https://wa.me/5581999990000"
    assert data["facebook_url"] == "https://facebook.com/ongcaine"
    assert data["public_email"] == "contato@ongcaine.org"
