from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from app.providers.payment_port import PixChargeRequest
from app.providers.static_pix_brcode import StaticPixBrCodeProvider, crc16_ccitt
from app.providers.stripe_pix import StripePixProvider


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


def test_static_pix_brcode_requires_pix_key() -> None:
    provider = StaticPixBrCodeProvider(
        pix_key="",
        merchant_name="ONG CAINE",
        merchant_city="RECIFE",
    )
    with pytest.raises(ValueError, match="PIX_KEY"):
        provider.create_pix_charge(PixChargeRequest(amount_cents=1000, idempotency_key="k1"))


def test_stripe_pix_provider_forces_pix_only_brl() -> None:
    fake_pi = SimpleNamespace(
        id="pi_test_123",
        status="requires_action",
        next_action=SimpleNamespace(
            pix_display_qr_code=SimpleNamespace(
                data="000201010212stripepix",
                image_url_png="https://qr.stripe.com/test.png",
                expires_at=1893456000,
            )
        ),
    )
    fake_client = MagicMock()
    fake_client.v1.payment_intents.create.return_value = fake_pi

    provider = StripePixProvider(
        client=fake_client,
        webhook_secret="whsec_test",
        expires_seconds=3600,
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

    fake_client.v1.payment_intents.create.assert_called_once()
    call_kwargs = fake_client.v1.payment_intents.create.call_args.kwargs
    params = call_kwargs["params"]
    assert params["amount"] == 5000
    assert params["currency"] == "brl"
    assert params["payment_method_types"] == ["pix"]
    assert params["confirm"] is True
    assert params["payment_method_data"]["type"] == "pix"
    assert call_kwargs["options"]["idempotency_key"] == "idem-1"
    assert res.provider_payment_id == "pi_test_123"
    assert res.pix_copy_paste == "000201010212stripepix"
    assert res.qr_image_url == "https://qr.stripe.com/test.png"
