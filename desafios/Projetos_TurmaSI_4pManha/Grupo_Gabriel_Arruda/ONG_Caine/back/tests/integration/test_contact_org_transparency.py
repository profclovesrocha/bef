import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.db.models import Donation
from app.main import create_app


@pytest.fixture
async def phase4_client(tmp_path):
    db_file = tmp_path / "test_phase4.db"
    settings = Settings(
        app_env="test",
        database_url=f"sqlite+aiosqlite:///{db_file}",
        pii_hash_salt="phase4-test-salt",
    )
    app = create_app(settings=settings)
    await app.state.db.ensure_schema()
    async with app.state.db.session_factory() as session:
        session.add(
            Donation(
                amount_cents=5000,
                currency="brl",
                provider="stripe",
                provider_payment_id="pi_done_1",
                idempotency_key="idem_done_1",
                status="succeeded",
                donor_name="Segredo",
                pix_copy_paste="000201",
            )
        )
        session.add(
            Donation(
                amount_cents=2000,
                currency="brl",
                provider="stripe",
                provider_payment_id="pi_pend_1",
                idempotency_key="idem_pend_1",
                status="pending",
                pix_copy_paste="000201",
            )
        )
        await session.commit()

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://testserver",
    ) as client:
        yield client


async def test_contact_requires_lgpd_consent_and_persists_masked(phase4_client) -> None:
    rejected = await phase4_client.post(
        "/api/v1/contact",
        json={
            "category": "alimentos",
            "sender_name": "Joana",
            "sender_contact": "joana@example.org",
            "message": "Gostaria de doar cestas basicas nesta semana.",
            "lgpd_consent": False,
        },
    )
    assert rejected.status_code == 422

    accepted = await phase4_client.post(
        "/api/v1/contact",
        json={
            "category": "alimentos",
            "sender_name": "Joana",
            "sender_contact": "joana@example.org",
            "message": "Gostaria de doar cestas basicas nesta semana.",
            "lgpd_consent": True,
        },
    )
    assert accepted.status_code == 201
    body = accepted.json()
    assert body["status"] == "received"
    assert body["category"] == "alimentos"
    assert "joana@example.org" not in str(body)


async def test_org_info_and_anonymous_transparency_summary(phase4_client) -> None:
    org_resp = await phase4_client.get("/api/v1/org/info")
    assert org_resp.status_code == 200
    org_data = org_resp.json()
    assert org_data["name"] == "ONG CAINE"
    assert org_data["pix_only"] is True
    assert org_data["instagram_url"] == "https://www.instagram.com/ongcaine/"
    assert org_data["whatsapp_url"] == "https://wa.me/5581983223220"
    assert org_data["facebook_url"] == "https://www.facebook.com/ongcaineoficial"
    assert org_data["public_phone"] == "+55 81 98322-3220"
    assert org_data["public_email"] == ""

    transp_resp = await phase4_client.get("/api/v1/transparency/summary")
    assert transp_resp.status_code == 200
    data = transp_resp.json()
    assert data["total_confirmed_donations"] == 1
    assert data["total_confirmed_cents"] == 5000
    assert "Segredo" not in str(data)
