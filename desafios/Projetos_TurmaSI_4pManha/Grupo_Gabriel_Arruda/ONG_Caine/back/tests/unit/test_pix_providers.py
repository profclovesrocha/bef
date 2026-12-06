# Responsabilidade da pasta: contém testes unitários, de integração e de segurança do back-end.
# Responsabilidade deste arquivo: testa geração BR Code e adaptação de pagamentos/webhooks Pix.
import json
from datetime import UTC, datetime
from unittest.mock import MagicMock

import httpx
import pytest

from app.providers.asaas_pix import AsaasApiError, AsaasPixProvider
from app.providers.payment_port import PixChargeRequest
from app.providers.static_pix_brcode import StaticPixBrCodeProvider, crc16_ccitt


# test_static_pix_brcode_generates_valid_emv_with_crc16: função; não recebe argumentos externos;
# retorna None.
def test_static_pix_brcode_generates_valid_emv_with_crc16() -> None:
    provider = StaticPixBrCodeProvider(
        pix_key="00000000000",
        merchant_name="ONG CAINE",
        merchant_city="JABOATAO",
    )
    result = provider.create_pix_charge(
        PixChargeRequest(
            amount_cents=2550,
            donor_name="Maria",
            donor_email="maria@example.org",
            donor_tax_id="52998224725",
            idempotency_key="tx12345",
        )
    )
    payload = result.pix_copy_paste
    assert payload.startswith("000201")
    assert "br.gov.bcb.pix" in payload
    assert "00000000000" in payload
    assert "5303986" in payload
    assert "25.50" in payload
    assert payload[-8:-4] == "6304"
    expected_crc = crc16_ccitt(payload[:-4].encode("utf-8"))
    assert payload[-4:] == expected_crc


# test_static_pix_brcode_requires_pix_key: função; não recebe argumentos externos; retorna None.
def test_static_pix_brcode_requires_pix_key() -> None:
    provider = StaticPixBrCodeProvider(
        pix_key="",
        merchant_name="ONG CAINE",
        merchant_city="RECIFE",
    )
    with pytest.raises(ValueError, match="PIX_KEY"):
        provider.create_pix_charge(PixChargeRequest(amount_cents=1000, idempotency_key="k1"))


# _mock_response: função; recebe status_code (int), json_body (dict[str, object]); retorna
# httpx.Response.
def _mock_response(status_code: int, json_body: dict[str, object]) -> httpx.Response:
    req = httpx.Request("GET", "https://api.asaas.com/v3/mock")
    return httpx.Response(status_code=status_code, json=json_body, request=req)


# test_asaas_pix_provider_creates_customer_payment_and_qr_code: função; não recebe argumentos
# externos; retorna None.
def test_asaas_pix_provider_creates_customer_payment_and_qr_code() -> None:
    mock_client = MagicMock(spec=httpx.Client)
    mock_client.get.side_effect = [
        _mock_response(200, {"data": []}),
        _mock_response(
            200,
            {
                "encodedImage": "iVBORw0KGgoAAAANSUhEUg==",
                "payload": "000201010212asaaspix",
                "expirationDate": "2030-01-01 23:59:59",
            },
        ),
    ]
    mock_client.post.side_effect = [
        _mock_response(200, {"id": "cus_123"}),
        _mock_response(200, {"id": "pay_abc_123", "status": "PENDING"}),
    ]

    provider = AsaasPixProvider(
        api_key="$aact_prod_dummy_key_for_unit_test",
        webhook_token="wh_token_test_12345678901234567890123456",
        http_client=mock_client,
    )
    res = provider.create_pix_charge(
        PixChargeRequest(
            amount_cents=5000,
            donor_name="Joao Silva",
            donor_email="joao@example.org",
            donor_tax_id="52998224725",
            idempotency_key="idem-1",
        )
    )

    assert mock_client.get.call_args_list[0].args[0] == "/customers"
    assert mock_client.get.call_args_list[0].kwargs["params"] == {"cpfCnpj": "52998224725"}

    customer_call = mock_client.post.call_args_list[0]
    assert customer_call.args[0] == "/customers"
    assert customer_call.kwargs["json"]["cpfCnpj"] == "52998224725"
    assert customer_call.kwargs["json"]["notificationDisabled"] is True

    payment_call = mock_client.post.call_args_list[1]
    assert payment_call.args[0] == "/payments"
    assert payment_call.kwargs["json"]["customer"] == "cus_123"
    assert payment_call.kwargs["json"]["billingType"] == "PIX"
    assert payment_call.kwargs["json"]["value"] == 50.0
    assert payment_call.kwargs["json"]["externalReference"] == "idem-1"

    assert mock_client.get.call_args_list[1].args[0] == "/payments/pay_abc_123/pixQrCode"

    assert res.provider == "asaas"
    assert res.provider_payment_id == "pay_abc_123"
    assert res.pix_copy_paste == "000201010212asaaspix"
    assert res.qr_image_url == "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=="
    assert res.expires_at is not None
    assert res.expires_at.tzinfo == UTC


# test_asaas_pix_provider_reuses_existing_customer_and_resolves_base_urls: função; não recebe
# argumentos externos;
# retorna None.
def test_asaas_pix_provider_reuses_existing_customer_and_resolves_base_urls() -> None:
    prod = AsaasPixProvider(api_key="$aact_prod_abc", webhook_token="tok")
    sandbox = AsaasPixProvider(api_key="$aact_hmlg_abc", webhook_token="tok")
    assert prod.base_url == "https://api.asaas.com/v3"
    assert sandbox.base_url == "https://api-sandbox.asaas.com/v3"

    mock_client = MagicMock(spec=httpx.Client)
    mock_client.get.side_effect = [
        _mock_response(200, {"data": [{"id": "cus_existing"}]}),
        _mock_response(200, {"encodedImage": "", "payload": "000201PIX"}),
    ]
    mock_client.post.return_value = _mock_response(200, {"id": "pay_999"})

    provider = AsaasPixProvider(
        api_key="$aact_prod_abc",
        webhook_token="tok",
        http_client=mock_client,
    )
    res = provider.create_pix_charge(
        PixChargeRequest(
            amount_cents=2000,
            donor_tax_id="52998224725",
            idempotency_key="idem-2",
        )
    )
    mock_client.post.assert_called_once()
    assert mock_client.post.call_args.kwargs["json"]["customer"] == "cus_existing"
    assert res.qr_image_url is None


# test_asaas_pix_provider_raises_asaas_api_error_on_http_failure: função; não recebe argumentos
# externos; retorna
# None.
def test_asaas_pix_provider_raises_asaas_api_error_on_http_failure() -> None:
    mock_client = MagicMock(spec=httpx.Client)
    mock_client.get.return_value = _mock_response(
        401, {"errors": [{"description": "Token invalido"}]}
    )
    provider = AsaasPixProvider(
        api_key="$aact_prod_abc",
        webhook_token="tok",
        http_client=mock_client,
    )
    with pytest.raises(AsaasApiError):
        provider.create_pix_charge(
            PixChargeRequest(
                amount_cents=1000,
                donor_tax_id="52998224725",
                idempotency_key="idem-err",
            )
        )


# test_asaas_pix_provider_verifies_webhook_token_and_maps_statuses: função; não recebe
# argumentos externos; retorna
# None.
def test_asaas_pix_provider_verifies_webhook_token_and_maps_statuses() -> None:
    secret = "asaas-webhook-token-1234567890abcdef"  # noqa: S105
    mock_client = MagicMock(spec=httpx.Client)
    mock_client.get.side_effect = [
        _mock_response(200, {"id": "pay_1", "status": "RECEIVED"}),
        _mock_response(200, {"id": "pay_1", "status": "CONFIRMED"}),
        _mock_response(200, {"id": "pay_1", "status": "OVERDUE"}),
        _mock_response(200, {"id": "pay_1", "status": "REFUNDED"}),
        _mock_response(200, {"id": "pay_1", "status": "PENDING"}),
    ]
    provider = AsaasPixProvider(
        api_key="$aact_prod_abc",
        webhook_token=secret,
        http_client=mock_client,
    )

    payload = json.dumps(
        {
            "id": "evt_asaas_1",
            "event": "PAYMENT_RECEIVED",
            "payment": {"id": "pay_asaas_1", "status": "RECEIVED"},
        }
    ).encode("utf-8")

    verified = provider.verify_webhook(payload, secret)
    assert verified.event_id == "evt_asaas_1"
    assert verified.event_type == "PAYMENT_RECEIVED"
    assert verified.provider_payment_id == "pay_asaas_1"

    with pytest.raises(ValueError, match="Token webhook"):
        provider.verify_webhook(payload, "wrong-token")

    assert provider.get_payment_status("pay_1") == "succeeded"
    assert provider.get_payment_status("pay_1") == "succeeded"
    assert provider.get_payment_status("pay_1") == "expired"
    assert provider.get_payment_status("pay_1") == "failed"
    assert provider.get_payment_status("pay_1") == "pending"
    assert datetime(2030, 1, 1, tzinfo=UTC).year == 2030


# test_asaas_pix_provider_uses_static_qr_endpoint_for_amounts_under_5_brl: função; não recebe
# argumentos externos;
# retorna None.
def test_asaas_pix_provider_uses_static_qr_endpoint_for_amounts_under_5_brl() -> None:
    mock_client = MagicMock(spec=httpx.Client)
    mock_client.get.side_effect = [
        _mock_response(200, {"data": [{"key": "evp-key-123", "status": "ACTIVE"}]}),
        _mock_response(200, {"data": [{"id": "pay_from_qr", "status": "RECEIVED"}]}),
    ]
    mock_client.post.return_value = _mock_response(
        200,
        {
            "id": "ONGCAINE000001ASA",
            "encodedImage": "iVBORw0KGgoAAAANSUhEUg==",
            "payload": "000201STATICASAAS1BRL",
            "expirationDate": None,
        },
    )

    provider = AsaasPixProvider(
        api_key="$aact_prod_abc",
        webhook_token="dummy-webhook-token",
        http_client=mock_client,
    )
    res = provider.create_pix_charge(
        PixChargeRequest(
            amount_cents=100,
            donor_name="Maria",
            donor_tax_id="52998224725",
            idempotency_key="idem-1real",
        )
    )

    assert mock_client.get.call_args_list[0].args[0] == "/pix/addressKeys"
    post_call = mock_client.post.call_args
    assert post_call.args[0] == "/pix/qrCodes/static"
    assert post_call.kwargs["json"]["addressKey"] == "evp-key-123"
    assert post_call.kwargs["json"]["value"] == 1.0
    assert post_call.kwargs["json"]["allowsMultiplePayments"] is False
    assert post_call.kwargs["json"]["externalReference"] == "idem-1real"

    assert res.provider == "asaas"
    assert res.provider_payment_id == "ONGCAINE000001ASA"
    assert res.pix_copy_paste == "000201STATICASAAS1BRL"
    assert res.qr_image_url == "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=="

    assert provider.get_payment_status("ONGCAINE000001ASA") == "succeeded"
    assert mock_client.get.call_args_list[1].args[0] == "/payments"
    assert mock_client.get.call_args_list[1].kwargs["params"] == {
        "pixQrCodeId": "ONGCAINE000001ASA"
    }

    qr_wh = json.dumps(
        {
            "id": "evt_qr_1",
            "event": "PAYMENT_RECEIVED",
            "payment": {"id": "pay_from_qr", "pixQrCodeId": "ONGCAINE000001ASA"},
        }
    ).encode("utf-8")
    verified = provider.verify_webhook(qr_wh, "dummy-webhook-token")
    assert verified.provider_payment_id == "pay_from_qr"
    assert verified.alternate_payment_id == "ONGCAINE000001ASA"
