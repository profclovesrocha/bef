# Responsabilidade da pasta: contém testes unitários, de integração e de segurança do back-end.
# Responsabilidade: cobre doações Pix, idempotência e processamento de webhooks.
import json
from datetime import UTC, datetime
from unittest.mock import patch

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.main import create_app
from app.providers.payment_port import PixChargeResult, VerifiedWebhookEvent


# Classe FakeAsaasPixGateway: substitui o provedor Asaas nos testes e devolve cobranças,
# verificações e estados controlados sem acessar a API externa.
class FakeAsaasPixGateway:
# create_pix_charge: recebe os dados da cobrança simulada e retorna um PixChargeResult com
# código, QR e vencimento controlados pelo teste.
    def create_pix_charge(self, req) -> PixChargeResult:
        return PixChargeResult(
            provider="asaas",
            provider_payment_id=f"pay_{req.idempotency_key}",
            pix_copy_paste="000201FAKEASAASPIX",
            qr_image_url="data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==",
            expires_at=datetime(2030, 1, 1, tzinfo=UTC),
        )

# verify_webhook: função; recebe a própria instância (`self`), payload (bytes), signature (str);
# retorna
# VerifiedWebhookEvent.
    def verify_webhook(self, payload: bytes, signature: str) -> VerifiedWebhookEvent:
        if signature != "valid-asaas-token":
            raise ValueError("Invalid Asaas webhook token")
        data = json.loads(payload.decode("utf-8"))
        payment = data.get("payment") or {}
        return VerifiedWebhookEvent(
            event_id=data["id"],
            event_type=data["event"],
            provider_payment_id=payment.get("id"),
            alternate_payment_id=payment.get("pixQrCodeId"),
        )

# get_payment_status: função; recebe a própria instância (`self`), provider_payment_id (str);
# retorna str.
    def get_payment_status(self, provider_payment_id: str) -> str:
        return "pending"


# donation_client: função assíncrona; não recebe argumentos externos; retorna o cliente ou valor
# preparado pelo fixture do teste.
@pytest.fixture
async def donation_client():
    settings = Settings(
        app_env="test",
        payment_provider="asaas",
        asaas_api_key="$aact_prod_dummy_for_test",
        asaas_webhook_token="valid-asaas-token",
        pii_hash_salt="unit-test-salt",
    )
    app = create_app(settings=settings)
    with (
        patch("app.api.v1.donations.get_payment_gateway", return_value=FakeAsaasPixGateway()),
        patch("app.api.v1.webhooks.get_payment_gateway", return_value=FakeAsaasPixGateway()),
    ):
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            yield client
    await app.state.db.close()


# test_create_pix_donation_validates_amount_and_cpf: função assíncrona; recebe donation_client
# (não
# informado); retorna None.
async def test_create_pix_donation_validates_amount_and_cpf(donation_client) -> None:
    bad_amount = await donation_client.post(
        "/api/v1/donations/pix",
        json={
            "amount_cents": 499,
            "donor_name": "Ana",
            "donor_email": "a@b.com",
            "donor_cpf": "52998224725",
        },
    )
    assert bad_amount.status_code == 422
    assert "R$ 5,00" in bad_amount.json()["detail"][0]["msg"]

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


# test_donation_lifecycle_and_idempotent_asaas_webhook: função assíncrona; recebe donation_client
# não recebe argumentos externos; retorna None.
async def test_donation_lifecycle_and_idempotent_asaas_webhook(donation_client) -> None:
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
    assert created["provider"] == "asaas"
    assert created["provider_label"] == "Asaas Pix"
    assert created["pix_copy_paste"] == "000201FAKEASAASPIX"
    assert "52998224725" not in json.dumps(created)

    donation_id = created["donation_id"]

    replay_create = await donation_client.post(
        "/api/v1/donations/pix",
        headers={"Idempotency-Key": "donation-abc-1"},
        json={
            "amount_cents": 2500,
            "donor_name": "Carlos",
            "donor_email": "carlos@example.org",
            "donor_cpf": "52998224725",
        },
    )
    assert replay_create.status_code == 201
    assert replay_create.json()["donation_id"] == donation_id

    missing_wh = await donation_client.post(
        "/api/v1/webhooks/asaas",
        content=b"{}",
    )
    assert missing_wh.status_code == 401

    bad_wh = await donation_client.post(
        "/api/v1/webhooks/asaas",
        content=b"{}",
        headers={"asaas-access-token": "wrong"},
    )
    assert bad_wh.status_code == 401

    event_payload = json.dumps(
        {
            "id": "evt_1",
            "event": "PAYMENT_RECEIVED",
            "payment": {"id": "pay_donation-abc-1", "status": "RECEIVED"},
        }
    ).encode("utf-8")

    ok_wh = await donation_client.post(
        "/api/v1/webhooks/asaas",
        content=event_payload,
        headers={"asaas-access-token": "valid-asaas-token"},
    )
    assert ok_wh.status_code == 200
    assert ok_wh.json()["processed"] is True

    replay_wh = await donation_client.post(
        "/api/v1/webhooks/asaas",
        content=event_payload,
        headers={"asaas-access-token": "valid-asaas-token"},
    )
    assert replay_wh.status_code == 200
    assert replay_wh.json()["duplicate"] is True

    status_resp = await donation_client.get(f"/api/v1/donations/{donation_id}/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["status"] == "succeeded"


# test_asaas_confirmed_and_overdue_webhook_events: função assíncrona; recebe donation_client (não
# informado); retorna None.
async def test_asaas_confirmed_and_overdue_webhook_events(donation_client) -> None:
    create_resp = await donation_client.post(
        "/api/v1/donations/pix",
        headers={"Idempotency-Key": "donation-overdue-1"},
        json={
            "amount_cents": 3000,
            "donor_name": "Marina",
            "donor_email": "marina@example.org",
            "donor_cpf": "52998224725",
        },
    )
    assert create_resp.status_code == 201
    donation_id = create_resp.json()["donation_id"]

    overdue_payload = json.dumps(
        {
            "id": "evt_overdue_1",
            "event": "PAYMENT_OVERDUE",
            "payment": {"id": "pay_donation-overdue-1", "status": "OVERDUE"},
        }
    ).encode("utf-8")

    ok_wh = await donation_client.post(
        "/api/v1/webhooks/asaas",
        content=overdue_payload,
        headers={"asaas-access-token": "valid-asaas-token"},
    )
    assert ok_wh.status_code == 200
    assert ok_wh.json() == {"processed": True, "duplicate": False}

    status_resp = await donation_client.get(f"/api/v1/donations/{donation_id}/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["status"] == "expired"


# test_asaas_webhook_matches_donation_by_pix_qr_code_id: função assíncrona; recebe donation_client
# não recebe argumentos externos; retorna None.
async def test_asaas_webhook_matches_donation_by_pix_qr_code_id(donation_client) -> None:
    create_resp = await donation_client.post(
        "/api/v1/donations/pix",
        headers={"Idempotency-Key": "donation-qr-1"},
        json={
            "amount_cents": 500,
            "donor_name": "Lucas",
            "donor_cpf": "52998224725",
        },
    )
    assert create_resp.status_code == 201
    donation_id = create_resp.json()["donation_id"]

    qr_wh_payload = json.dumps(
        {
            "id": "evt_qr_match_1",
            "event": "PAYMENT_RECEIVED",
            "payment": {"id": "pay_generated_by_asaas", "pixQrCodeId": "pay_donation-qr-1"},
        }
    ).encode("utf-8")

    ok_wh = await donation_client.post(
        "/api/v1/webhooks/asaas",
        content=qr_wh_payload,
        headers={"asaas-access-token": "valid-asaas-token"},
    )
    assert ok_wh.status_code == 200
    assert ok_wh.json() == {"processed": True, "duplicate": False}

    status_resp = await donation_client.get(f"/api/v1/donations/{donation_id}/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["status"] == "succeeded"


# test_pix_donation_returns_503_when_no_provider_configured: função assíncrona; não recebe
# argumentos externos;
# retorna None.
async def test_pix_donation_returns_503_when_no_provider_configured() -> None:
    settings = Settings(
        app_env="test",
        payment_provider="asaas",
        asaas_api_key="",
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
        await app.state.db.close()


# test_pix_donation_falls_back_to_static_pix_when_pix_key_set: função assíncrona; não recebe
# argumentos externos;
# retorna None.
async def test_pix_donation_falls_back_to_static_pix_when_pix_key_set() -> None:
    settings = Settings(
        app_env="test",
        payment_provider="asaas",
        asaas_api_key="",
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
        await app.state.db.close()
