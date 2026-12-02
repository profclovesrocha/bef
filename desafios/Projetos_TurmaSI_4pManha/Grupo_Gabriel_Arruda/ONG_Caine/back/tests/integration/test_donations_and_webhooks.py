import json
from datetime import UTC, datetime
from unittest.mock import patch

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.main import create_app
from app.providers.payment_port import PixChargeResult, VerifiedWebhookEvent


class FakePixGateway:
    def create_pix_charge(self, req) -> PixChargeResult:
        return PixChargeResult(
            provider="stripe",
            provider_payment_id=f"pi_{req.idempotency_key}",
            pix_copy_paste="000201FAKEPIXSTRING",
            qr_image_url="https://qr.stripe.com/fake.png",
            expires_at=datetime(2030, 1, 1, tzinfo=UTC),
        )

    def verify_webhook(self, payload: bytes, signature: str) -> VerifiedWebhookEvent:
        if signature != "valid-sig":
            raise ValueError("Invalid Stripe signature")
        data = json.loads(payload.decode("utf-8"))
        return VerifiedWebhookEvent(
            event_id=data["id"],
            event_type=data["type"],
            provider_payment_id=data["payment_intent_id"],
        )


@pytest.fixture
async def donation_client(tmp_path):
    db_file = tmp_path / "test_donations.db"
    settings = Settings(
        app_env="test",
        database_url=f"sqlite+aiosqlite:///{db_file}",
        payment_provider="stripe",
        stripe_secret_key="sk_test_dummy",
        stripe_webhook_secret="whsec_dummy",
        pii_hash_salt="unit-test-salt",
    )
    app = create_app(settings=settings)
    with patch("app.api.v1.donations.get_payment_gateway", return_value=FakePixGateway()), patch(
        "app.api.v1.webhooks.get_payment_gateway", return_value=FakePixGateway()
    ):
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            yield client


async def test_create_pix_donation_validates_amount_and_cpf(donation_client) -> None:
    bad_amount = await donation_client.post(
        "/api/v1/donations/pix",
        json={
            "amount_cents": 50,
            "donor_name": "Ana",
            "donor_email": "a@b.com",
            "donor_cpf": "52998224725",
        },
    )
    assert bad_amount.status_code == 422

    bad_cpf = await donation_client.post(
        "/api/v1/donations/pix",
        json={
            "amount_cents": 1000,
            "donor_name": "Ana",
            "donor_email": "a@b.com",
            "donor_cpf": "11111111111",
        },
    )
    assert bad_cpf.status_code == 422


async def test_donation_lifecycle_and_idempotent_stripe_webhook(donation_client) -> None:
    create_resp = await donation_client.post(
        "/api/v1/donations/pix",
        headers={"Idempotency-Key": "donation-abc-1"},
        json={
            "amount_cents": 2500,
            "donor_name": "Carlos",
            "donor_email": "carlos@example.org",
            "donor_cpf": "52998224725",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["status"] == "pending"
    assert created["currency"] == "brl"
    assert created["pix_copy_paste"] == "000201FAKEPIXSTRING"
    assert "52998224725" not in json.dumps(created)

    donation_id = created["donation_id"]

    bad_wh = await donation_client.post(
        "/api/v1/webhooks/stripe",
        content=b"{}",
        headers={"Stripe-Signature": "wrong"},
    )
    assert bad_wh.status_code == 400

    event_payload = json.dumps(
        {
            "id": "evt_1",
            "type": "payment_intent.succeeded",
            "payment_intent_id": "pi_donation-abc-1",
        }
    ).encode("utf-8")

    ok_wh = await donation_client.post(
        "/api/v1/webhooks/stripe",
        content=event_payload,
        headers={"Stripe-Signature": "valid-sig"},
    )
    assert ok_wh.status_code == 200
    assert ok_wh.json()["processed"] is True

    replay_wh = await donation_client.post(
        "/api/v1/webhooks/stripe",
        content=event_payload,
        headers={"Stripe-Signature": "valid-sig"},
    )
    assert replay_wh.status_code == 200
    assert replay_wh.json()["duplicate"] is True

    status_resp = await donation_client.get(f"/api/v1/donations/{donation_id}/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["status"] == "succeeded"


async def test_pix_donation_returns_503_when_no_provider_configured(tmp_path) -> None:
    db_file = tmp_path / "test_unconfigured.db"
    settings = Settings(
        app_env="test",
        database_url=f"sqlite+aiosqlite:///{db_file}",
        payment_provider="stripe",
        stripe_secret_key="",
        pix_key="",
        pii_hash_salt="unit-test-salt",
    )
    app = create_app(settings=settings)
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            resp = await client.post(
                "/api/v1/donations/pix",
                json={"amount_cents": 2000, "donor_cpf": "52998224725"},
            )
            assert resp.status_code == 503
            assert "PIX_KEY" in resp.json()["detail"]
    finally:
        await app.state.db.dispose()


async def test_pix_donation_falls_back_to_static_pix_when_pix_key_set(tmp_path) -> None:
    db_file = tmp_path / "test_fallback.db"
    settings = Settings(
        app_env="test",
        database_url=f"sqlite+aiosqlite:///{db_file}",
        payment_provider="stripe",
        stripe_secret_key="",
        pix_key="chave-teste@ongcaine.org",
        pii_hash_salt="unit-test-salt",
    )
    app = create_app(settings=settings)
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            org_resp = await client.get("/api/v1/org/info")
            assert org_resp.status_code == 200
            assert org_resp.json()["pix_key"] == "chave-teste@ongcaine.org"

            resp = await client.post(
                "/api/v1/donations/pix",
                json={"amount_cents": 2000, "donor_cpf": "52998224725"},
            )
            assert resp.status_code == 201
            body = resp.json()
            assert body["provider"] == "static_pix"
            assert body["pix_copy_paste"].startswith("000201")
            assert body["pix_key"] == "chave-teste@ongcaine.org"
    finally:
        await app.state.db.dispose()
