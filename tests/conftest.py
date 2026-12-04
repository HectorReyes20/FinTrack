from collections.abc import Generator
import os

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app import models  # noqa: F401
from app.core.rate_limit import rate_limiter
from app.db.base import Base
from app.db.session import get_db
from app.main import app

# Base de datos de pruebas completamente aislada de la base de desarrollo (fintrack_db)
TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL", "sqlite://")

connect_args = {"check_same_thread": False} if TEST_DATABASE_URL.startswith("sqlite") else {}
engine_kwargs = {"poolclass": StaticPool} if TEST_DATABASE_URL == "sqlite://" else {}

test_engine = create_engine(
    TEST_DATABASE_URL,
    connect_args=connect_args,
    **engine_kwargs,
)

TestingSessionLocal = sessionmaker(
    bind=test_engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
)


@pytest.fixture(scope="function")
def db_session() -> Generator[Session, None, None]:
    """Crea un esquema limpio por cada prueba en la base de datos de pruebas aislada."""
    rate_limiter.reset()
    Base.metadata.create_all(bind=test_engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=test_engine)
        rate_limiter.reset()


@pytest.fixture(scope="function")
def client(db_session: Session) -> Generator[TestClient, None, None]:
    """Cliente de pruebas FastAPI con sobreescritura de la dependencia get_db."""

    def override_get_db() -> Generator[Session, None, None]:
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.pop(get_db, None)
