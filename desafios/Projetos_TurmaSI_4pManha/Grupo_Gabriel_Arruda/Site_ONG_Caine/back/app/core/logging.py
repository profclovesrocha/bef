from __future__ import annotations

import logging
import re

_CPF_FORMATTED_RE = re.compile(r"\b\d{3}\.\d{3}\.\d{3}-\d{2}\b")
_CPF_DIGITS_RE = re.compile(r"(?<!\d)\d{11}(?!\d)")
_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_SECRET_RE = re.compile(r"(?:sk|pk|whsec)_(?:live|test)?_?[0-9A-Za-z]{8,}")


def redact_pii(text: str) -> str:
    """Redact Brazilian CPFs, emails, and API secrets from log strings."""
    cleaned = _SECRET_RE.sub("[SECRET_REDACTED]", text)
    cleaned = _CPF_FORMATTED_RE.sub("[CPF_REDACTED]", cleaned)
    cleaned = _CPF_DIGITS_RE.sub("[CPF_REDACTED]", cleaned)
    cleaned = _EMAIL_RE.sub("[EMAIL_REDACTED]", cleaned)
    return cleaned


class PiiRedactingFormatter(logging.Formatter):
    """Logging formatter that strips PII before writing log lines."""

    def format(self, record: logging.LogRecord) -> str:
        return redact_pii(super().format(record))


def configure_logging() -> None:
    handler = logging.StreamHandler()
    handler.setFormatter(
        PiiRedactingFormatter("%(asctime)s %(levelname)s %(name)s: %(message)s")
    )
    root = logging.getLogger()
    root.handlers.clear()
    root.addHandler(handler)
    root.setLevel(logging.INFO)
