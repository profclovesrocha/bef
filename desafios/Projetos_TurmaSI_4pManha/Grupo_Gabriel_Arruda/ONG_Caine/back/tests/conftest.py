import pytest
from httpx import ASGITransport, AsyncClient


@pytest.fixture
async def api_client():
    from app.main import create_app

    app = create_app()
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://testserver",
    ) as client:
        yield client
