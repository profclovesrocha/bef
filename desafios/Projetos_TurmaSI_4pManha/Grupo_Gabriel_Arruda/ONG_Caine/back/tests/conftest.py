import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings


@pytest.fixture
async def api_client():
    from app.main import create_app

    app = create_app(settings=Settings(app_env="test"))
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://testserver",
    ) as client:
        yield client
    await app.state.db.close()
