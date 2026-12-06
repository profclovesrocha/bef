# Responsabilidade da pasta: contém testes unitários, de integração e de segurança do back-end.
# Responsabilidade deste arquivo: verifica a resposta do endpoint de saúde da API.
# test_health_endpoint_returns_ok_and_owasp_headers: função assíncrona; recebe api_client (não
# informado); retorna None.
async def test_health_endpoint_returns_ok_and_owasp_headers(api_client) -> None:
    resp = await api_client.get("/api/v1/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["service"] == "ong-caine-api"
    assert resp.headers["x-content-type-options"] == "nosniff"
    assert resp.headers["x-frame-options"] == "DENY"
    assert resp.headers["referrer-policy"] == "strict-origin-when-cross-origin"


# test_cors_blocks_untrusted_origin: função assíncrona; recebe o cliente HTTP assíncrono
# api_client; retorna
# None.
async def test_cors_blocks_untrusted_origin(api_client) -> None:
    resp = await api_client.options(
        "/api/v1/health",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert "access-control-allow-origin" not in resp.headers
