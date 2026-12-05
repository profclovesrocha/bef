from __future__ import annotations

import re
import unicodedata
from datetime import UTC, datetime, timedelta

from app.providers.payment_port import PixChargeRequest, PixChargeResult, VerifiedWebhookEvent

_ALNUM_SPACE_RE = re.compile(r"[^A-Za-z0-9 ]+")


def _tlv(tag: str, value: str) -> str:
    return f"{tag}{len(value):02d}{value}"


def _ascii_upper(value: str, limit: int) -> str:
    normalized = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    cleaned = _ALNUM_SPACE_RE.sub("", normalized).strip().upper()
    return cleaned[:limit]


def crc16_ccitt(data: bytes) -> str:
    """Compute BACEN EMV CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF)."""
    crc = 0xFFFF
    for byte in data:
        crc ^= byte << 8
        for _ in range(8):
            if crc & 0x8000:
                crc = ((crc << 1) ^ 0x1021) & 0xFFFF
            else:
                crc = (crc << 1) & 0xFFFF
    return f"{crc:04X}"


class StaticPixBrCodeProvider:
    """Fallback BACEN EMV BR Code generator reading PIX_KEY exclusively from config."""

    def __init__(self, *, pix_key: str, merchant_name: str, merchant_city: str) -> None:
        self._pix_key = pix_key.strip()
        self._merchant_name = _ascii_upper(merchant_name or "ONG CAINE", 25) or "ONG CAINE"
        self._merchant_city = _ascii_upper(merchant_city or "RECIFE", 15) or "RECIFE"

    def create_pix_charge(self, request: PixChargeRequest) -> PixChargeResult:
        if not self._pix_key:
            raise ValueError("PIX_KEY nao configurada no ambiente.")

        amount_str = f"{request.amount_cents / 100:.2f}"
        txid = re.sub(r"[^A-Za-z0-9]", "", request.idempotency_key)[:25] or "ONGCAINE"

        merchant_account = _tlv("00", "br.gov.bcb.pix") + _tlv("01", self._pix_key)
        additional_data = _tlv("05", txid)

        payload_no_crc = (
            _tlv("00", "01")
            + _tlv("26", merchant_account)
            + _tlv("52", "0000")
            + _tlv("53", "986")
            + _tlv("54", amount_str)
            + _tlv("58", "BR")
            + _tlv("59", self._merchant_name)
            + _tlv("60", self._merchant_city)
            + _tlv("62", additional_data)
            + "6304"
        )
        checksum = crc16_ccitt(payload_no_crc.encode("utf-8"))
        return PixChargeResult(
            provider="static_pix",
            provider_payment_id=f"static_{txid}",
            pix_copy_paste=payload_no_crc + checksum,
            qr_image_url=None,
            expires_at=datetime.now(UTC) + timedelta(hours=24),
        )

    def verify_webhook(self, payload: bytes, signature: str) -> VerifiedWebhookEvent:
        raise ValueError("Static Pix BR Code nao utiliza webhooks.")

    def get_payment_status(self, provider_payment_id: str) -> str:
        return "pending"
