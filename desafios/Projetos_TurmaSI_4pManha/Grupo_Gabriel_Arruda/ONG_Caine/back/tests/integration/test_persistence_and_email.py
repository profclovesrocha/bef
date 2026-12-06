# Responsabilidade da pasta: contém testes unitários, de integração e de segurança do back-end.
# Responsabilidade deste arquivo: testa persistência e entrega de notificações por e-mail.
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.db.memory_repository import InMemoryRepository
from app.db.models import ContactMessageRecord, DonationRecord
from app.main import create_app
from app.providers.asaas_pix import AsaasApiError, AsaasPixProvider
from app.providers.email_notifier import ConfiguredEmailNotifier
from app.providers.payment_port import PixChargeRequest
from app.providers.static_pix_brcode import StaticPixBrCodeProvider


# test_settings_email_config_and_firebase_defaults: função; não recebe argumentos externos;
# retorna None.
def test_settings_email_config_and_firebase_defaults() -> None:
    cfg = Settings(
        firebase_project_id="ong-caine-prod",
        email_provider=' "RESEND" ',  # type: ignore[arg-type]
        resend_api_key=' "re_test_123" ',
        email_from=" 'ONG CAINE <noreply@ongcaine.org>' ",
        food_donation_notify_email=" g.caricchio.si@gmail.com ",
        smtp_host=" smtp.example.com ",
        smtp_user=" user ",
        smtp_password=' "dummy-smtp-token" ',  # noqa: S106
    )
    assert cfg.email_provider == "resend"
    assert cfg.resend_api_key == "re_test_123"
    assert cfg.email_from == "ONG CAINE <noreply@ongcaine.org>"
    assert cfg.food_donation_notify_email == "g.caricchio.si@gmail.com"
    assert cfg.smtp_host == "smtp.example.com"
    assert cfg.smtp_user == "user"
    assert cfg.smtp_password == "dummy-smtp-token"  # noqa: S105
    assert cfg.firebase_project_id == "ong-caine-prod"
    assert cfg.firebase_database_id == "(default)"


# test_ensure_ready_seeds_projects_once: função assíncrona; não recebe argumentos externos;
# retorna None.
async def test_ensure_ready_seeds_projects_once() -> None:
    repo = InMemoryRepository()
    await repo.ensure_ready()

    projects = await repo.list_projects(only_active=False)
    assert len(projects) == 3

    for p in projects:
        await repo.delete_project(p.id)
    assert len(await repo.list_projects(only_active=False)) == 0

    # Reset internal cached flag to confirm system_state marker prevents re-seeding
    repo._seeded = False
    await repo.ensure_ready()
    assert len(await repo.list_projects(only_active=False)) == 0


# test_asaas_pix_includes_external_reference_and_retrieves_status: função; não recebe argumentos
# externos; retorna
# None.
def test_asaas_pix_includes_external_reference_and_retrieves_status() -> None:
    req = httpx.Request("GET", "https://api.asaas.com/v3/mock")
    mock_client = MagicMock(spec=httpx.Client)
    mock_client.get.side_effect = [
        httpx.Response(200, json={"data": [{"id": "cus_1"}]}, request=req),
        httpx.Response(
            200,
            json={"encodedImage": "iVBORw0KGgo=", "payload": "000201PIX"},
            request=req,
        ),
        httpx.Response(200, json={"status": "RECEIVED"}, request=req),
        httpx.Response(200, json={"status": "OVERDUE"}, request=req),
        httpx.Response(200, json={"status": "REFUNDED"}, request=req),
        httpx.Response(200, json={"status": "PENDING"}, request=req),
    ]
    mock_client.post.return_value = httpx.Response(200, json={"id": "pay_meta_1"}, request=req)

    provider = AsaasPixProvider(
        api_key="$aact_prod_test",
        webhook_token="wh_tok_test",
        http_client=mock_client,
    )
    provider.create_pix_charge(
        PixChargeRequest(amount_cents=1500, donor_tax_id="52998224725", idempotency_key="idem-xyz")
    )
    assert mock_client.post.call_args.kwargs["json"]["externalReference"] == "idem-xyz"

    assert provider.get_payment_status("pay_meta_1") == "succeeded"
    assert provider.get_payment_status("pay_meta_1") == "expired"
    assert provider.get_payment_status("pay_meta_1") == "failed"
    assert provider.get_payment_status("pay_meta_1") == "pending"

    static_provider = StaticPixBrCodeProvider(
        pix_key="123", merchant_name="ONG", merchant_city="RECIFE"
    )
    assert static_provider.get_payment_status("static_1") == "pending"


# test_health_reports_firestore_database_and_payment_provider: função assíncrona; não recebe
# argumentos externos;
# retorna None.
async def test_health_reports_firestore_database_and_payment_provider() -> None:
    settings = Settings(
        app_env="test",
        payment_provider="static_pix",
        pix_key="pix@ongcaine.org",
    )
    app = create_app(settings=settings)
    try:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            resp = await client.get("/api/v1/health")
            assert resp.status_code == 200
            data = resp.json()
            assert data["database"] == "firestore"
            assert data["payment_provider"] == "static_pix"
    finally:
        await app.state.db.close()


# test_donation_fallback_flags_and_status_reconciliation: função assíncrona; não recebe
# argumentos externos; retorna
# None.
async def test_donation_fallback_flags_and_status_reconciliation() -> None:
    settings = Settings(
        app_env="test",
        payment_provider="asaas",
        asaas_api_key="asaas_test_dummy",
        asaas_webhook_token="wh_tok_dummy",
        pix_key="chave@ongcaine.org",
        pii_hash_salt="test-salt-1234567890",
    )
    app = create_app(settings=settings)
    await app.state.db.ensure_ready()

# Classe FailingAsaasGateway: implementa uma implementação simulada usada pelo teste para
# controlar o comportamento da dependência real.
    class FailingAsaasGateway:
# create_pix_charge: simula uma falha do provedor Asaas e lança AsaasApiError antes de gerar uma
# cobrança.
        def create_pix_charge(self, req):
            raise AsaasApiError("Asaas timeout")

# verify_webhook: sinaliza que este gateway não processa webhooks nesse cenário e lança
# ValueError.
        def verify_webhook(self, payload, signature):
            raise ValueError("not used")

# get_payment_status: função; recebe a própria instância (`self`), provider_payment_id (str);
# retorna str.
        def get_payment_status(self, provider_payment_id: str) -> str:
            return "pending"

# Classe ReconcilingGateway: implementa uma implementação simulada usada pelo teste para
# controlar o comportamento da dependência real.
    class ReconcilingGateway:
# create_pix_charge: representa o caminho ainda não implementado desse gateway e lança
# NotImplementedError.
        def create_pix_charge(self, req):
            raise NotImplementedError

# verify_webhook: representa o caminho ainda não implementado e rejeita o processamento do evento.
        def verify_webhook(self, payload, signature):
            raise NotImplementedError

# get_payment_status: função; recebe a própria instância (`self`), provider_payment_id (str);
# retorna str.
        def get_payment_status(self, provider_payment_id: str) -> str:
            return "succeeded"

    await app.state.db.create_donation(
        DonationRecord(
            id="don-asaas-reconcile",
            amount_cents=5000,
            currency="brl",
            provider="asaas",
            provider_payment_id="pay_reconcile_1",
            idempotency_key="idem-rec-1",
            status="pending",
            pix_copy_paste="000201ASAAS",
        )
    )

    try:
        with patch("app.api.v1.donations.get_payment_gateway", return_value=FailingAsaasGateway()):
            async with AsyncClient(
                transport=ASGITransport(app=app),
                base_url="http://testserver",
            ) as client:
                fallback_resp = await client.post(
                    "/api/v1/donations/pix",
                    headers={"Idempotency-Key": "fallback-key-1"},
                    json={"amount_cents": 2000, "donor_cpf": "52998224725"},
                )
                assert fallback_resp.status_code == 201
                fb_data = fallback_resp.json()
                assert fb_data["provider"] == "static_pix"
                assert fb_data["fallback_used"] is True
                assert fb_data["provider_label"] == "Pix Direto — Chave da ONG"

        with patch("app.api.v1.donations.get_payment_gateway", return_value=ReconcilingGateway()):
            async with AsyncClient(
                transport=ASGITransport(app=app),
                base_url="http://testserver",
            ) as client:
                status_resp = await client.get("/api/v1/donations/don-asaas-reconcile/status")
                assert status_resp.status_code == 200
                st_data = status_resp.json()
                assert st_data["status"] == "succeeded"
                assert st_data["provider"] == "asaas"
                assert st_data["fallback_used"] is False
    finally:
        await app.state.db.close()


# test_email_notifier_resend_escapes_html_and_contact_handles_failure: função assíncrona; recebe
# nenhum; retorna None.
async def test_email_notifier_resend_escapes_html_and_contact_handles_failure() -> None:
    cfg = Settings(
        email_provider="none",
        resend_api_key="re_test_key",
        email_from="ONG CAINE <onboarding@resend.dev>",
        food_donation_notify_email="g.caricchio.si@gmail.com",
    )
    notifier = ConfiguredEmailNotifier(cfg)
    assert notifier.is_configured is True

    mock_response = MagicMock()
    mock_response.raise_for_status = MagicMock()
    mock_post = AsyncMock(return_value=mock_response)

    with patch("app.providers.email_notifier.httpx.AsyncClient.post", mock_post):
        sent = await notifier.send_food_donation_notification(
            sender_name="<script>alert(1)</script>Ana",
            sender_contact="ana@example.org",
            message="Tenho <b>10kg</b> de arroz.",
        )
    assert sent is True
    mock_post.assert_awaited_once()
    sent_json = mock_post.call_args.kwargs["json"]
    assert sent_json["to"] == ["g.caricchio.si@gmail.com"]
    assert "<script>" not in sent_json["html"]
    assert "&lt;script&gt;" in sent_json["html"]

    app_settings = Settings(
        app_env="test",
        pii_hash_salt="contact-email-salt-1234",
    )
    app = create_app(settings=app_settings)

# Classe BrokenNotifier: implementa uma implementação simulada usada pelo teste para controlar o
# comportamento da dependência real.
    class BrokenNotifier:
# send_food_donation_notification: função assíncrona; recebe a própria instância (`self`);
# retorna bool.
        async def send_food_donation_notification(
            self, *, sender_name: str, sender_contact: str, message: str
        ) -> bool:
            raise httpx.ConnectError("SMTP/Resend unreachable")

# Classe WorkingNotifier: implementa uma implementação simulada usada pelo teste para controlar
# o comportamento da dependência real.
    class WorkingNotifier:
# send_food_donation_notification: função assíncrona; recebe a própria instância (`self`);
# retorna bool.
        async def send_food_donation_notification(
            self, *, sender_name: str, sender_contact: str, message: str
        ) -> bool:
            return True

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app),
            base_url="http://testserver",
        ) as client:
            with patch("app.api.v1.contact.get_email_notifier", return_value=BrokenNotifier()):
                resp_fail = await client.post(
                    "/api/v1/contact",
                    json={
                        "category": "alimentos",
                        "sender_name": "Carlos",
                        "sender_contact": "carlos@example.org",
                        "message": "Quero doar cestas basicas.",
                        "lgpd_consent": True,
                    },
                )
                assert resp_fail.status_code == 201
                assert resp_fail.json()["notification_sent"] is False

            with patch("app.api.v1.contact.get_email_notifier", return_value=WorkingNotifier()):
                resp_ok = await client.post(
                    "/api/v1/contact",
                    json={
                        "category": "alimentos",
                        "sender_name": "Lucia",
                        "sender_contact": "lucia@example.org",
                        "message": "Doacao de leite e feijao.",
                        "lgpd_consent": True,
                    },
                )
                assert resp_ok.status_code == 201
                assert resp_ok.json()["notification_sent"] is True
                # Sanity-check ContactMessageRecord stored in repo
                msgs = await app.state.db.list_contact_messages(limit=10)
                assert any(isinstance(m, ContactMessageRecord) and m.email_notified for m in msgs)
    finally:
        await app.state.db.close()


# test_email_notifier_smtp_and_unconfigured_paths: função assíncrona; não recebe argumentos
# externos; retorna None.
async def test_email_notifier_smtp_and_unconfigured_paths() -> None:
    unconfigured = ConfiguredEmailNotifier(Settings(email_provider="none"))
    assert unconfigured.is_configured is False
    assert (
        await unconfigured.send_food_donation_notification(
            sender_name="Ana",
            sender_contact="ana@example.org",
            message="Cestas basicas",
        )
        is False
    )

    smtp_cfg = Settings(
        email_provider="none",
        smtp_host="smtp.example.com",
        smtp_port=587,
        smtp_user="notifier@ongcaine.org",
        smtp_password="dummy-smtp-token",  # noqa: S106
        smtp_use_tls=True,
    )
    smtp_notifier = ConfiguredEmailNotifier(smtp_cfg)
    assert smtp_notifier.resolved_provider() == "smtp"

    fake_smtp = MagicMock()
    fake_smtp.__enter__ = MagicMock(return_value=fake_smtp)
    fake_smtp.__exit__ = MagicMock(return_value=False)

    with patch("app.providers.email_notifier.smtplib.SMTP", return_value=fake_smtp):
        ok = await smtp_notifier.send_food_donation_notification(
            sender_name="Pedro",
            sender_contact="81999990000",
            message="Doacao de arroz e feijao.",
        )
    assert ok is True
    fake_smtp.starttls.assert_called_once()
    fake_smtp.login.assert_called_once()
    fake_smtp.send_message.assert_called_once()
