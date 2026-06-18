import pytest
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.db import engine
from app.main import app


@pytest.fixture(scope="session")
def client():
    """Shared TestClient for the session. httpx.Client is thread-safe."""
    with TestClient(app) as c:
        yield c


@pytest.fixture
def db():
    """SQLAlchemy session for fixture setup and DB assertions."""
    with Session(engine) as session:
        yield session
