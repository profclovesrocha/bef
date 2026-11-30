from __future__ import annotations

import hashlib
import hmac
import re
from collections.abc import Awaitable, Callable
from typing import Annotated

from fastapi import Header, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from limits import RateLimitItem
from limits import parse as parse_rate_limit
from limits.storage import MemoryStorage
from limits.strategies import FixedWindowRateLimiter
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp

_NON_DIGITS_RE = re.compile(r"\D+")


def validate_cpf(raw_cpf: str) -> str:
    """Validate a Brazilian CPF and return normalized 11 digits."""
    digits = _NON_DIGITS_RE.sub("", raw_cpf or "")
    if len(digits) != 11 or len(set(digits)) == 1:
        raise ValueError("CPF invalido.")

    for check_idx in (9, 10):
        total = sum(int(digits[i]) * (check_idx + 1 - i) for i in range(check_idx))
        expected = (total * 10) % 11
        if expected == 10:
            expected = 0
        if int(digits[check_idx]) != expected:
            raise ValueError("CPF invalido.")
    return digits


def hash_pii(value: str, *, salt: str) -> str:
    """Compute a non-reversible HMAC-SHA256 digest for LGPD-safe indexing."""
    return hmac.new(salt.encode("utf-8"), value.encode("utf-8"), hashlib.sha256).hexdigest()


def mask_document(digits: str) -> str:
    """Mask CPF digits for display/audit without exposing full identifier."""
    clean = _NON_DIGITS_RE.sub("", digits)
    if len(clean) != 11:
        return "***"
    return f"***.***.***-{clean[-2:]}"


def require_admin_key(
    request: Request,
    x_admin_key: Annotated[str | None, Header(alias="X-Admin-Key")] = None,
) -> None:
    """Verify admin API key in constant time without leaking configuration."""
    expected = str(request.app.state.settings.admin_api_key or "")
    if not expected:
        raise HTTPException(status_code=503, detail="Acesso administrativo nao configurado.")
    if not x_admin_key or not hmac.compare_digest(x_admin_key, expected):
        raise HTTPException(status_code=401, detail="Credencial administrativa invalida.")


class RequestSizeLimitMiddleware(BaseHTTPMiddleware):
    """Reject oversized request bodies before JSON parsing to prevent memory DoS."""

    def __init__(self, app: ASGIApp, *, max_bytes: int) -> None:
        super().__init__(app)
        self._max_bytes = max_bytes

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        content_length = request.headers.get("content-length")
        if content_length is not None:
            try:
                if int(content_length) > self._max_bytes:
                    return JSONResponse(
                        status_code=413,
                        content={"detail": "Payload excede o limite permitido."},
                    )
            except ValueError:
                return JSONResponse(status_code=400, content={"detail": "Content-Length invalido."})

        body = await request.body()
        if len(body) > self._max_bytes:
            return JSONResponse(
                status_code=413,
                content={"detail": "Payload excede o limite permitido."},
            )
        return await call_next(request)


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Deterministic per-IP/per-route rate limiter independent of FastAPI router wrappers."""

    def __init__(self, app: ASGIApp, *, default_limit: str) -> None:
        super().__init__(app)
        self._storage = MemoryStorage()
        self._limiter = FixedWindowRateLimiter(self._storage)
        self._default_rule: RateLimitItem = parse_rate_limit(default_limit)

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        client_ip = request.client.host if request.client else "unknown"
        bucket_key = f"{client_ip}:{request.method}:{request.url.path}"
        if not self._limiter.hit(self._default_rule, bucket_key):
            return JSONResponse(
                status_code=429,
                content={"detail": "Muitas requisicoes. Tente novamente em instantes."},
                headers={"Retry-After": "60"},
            )
        return await call_next(request)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Apply baseline OWASP security headers to every HTTP response."""

    def __init__(self, app: ASGIApp, *, is_production: bool = False) -> None:
        super().__init__(app)
        self._is_production = is_production

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy",
            "camera=(), microphone=(), geolocation=()",
        )
        response.headers.setdefault("Cache-Control", "no-store")
        if self._is_production:
            response.headers.setdefault(
                "Strict-Transport-Security",
                "max-age=31536000; includeSubDomains",
            )
        return response
