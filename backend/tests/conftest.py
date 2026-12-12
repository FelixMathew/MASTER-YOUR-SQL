"""Pytest configuration and shared fixtures for SQL Mastery Lab."""
import pytest
from fastapi.testclient import TestClient

from app.core.database import get_app_engine, reset_app_engine
from app.core.local_pg import ensure_postgres_ready, verify_app_database_tables
from app.main import app


@pytest.fixture(scope="session", autouse=True)
def init_postgres_session():
    ensure_postgres_ready()
    reset_app_engine()
    engine = get_app_engine()
    verify_app_database_tables(engine)
    yield


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c
