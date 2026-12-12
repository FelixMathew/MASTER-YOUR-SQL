from typing import Generator
import psycopg2
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.models.app_models import AppBase  # noqa: F401

_engine = None
_SessionLocal = None


def get_app_engine():
    global _engine, _SessionLocal
    if _engine is None:
        _engine = create_engine(
            settings.APP_DATABASE_URL,
            pool_pre_ping=True,
            pool_size=5,
            max_overflow=10,
        )
        _SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=_engine)
    return _engine


def reset_app_engine():
    global _engine, _SessionLocal
    if _engine is not None:
        _engine.dispose()
    _engine = None
    _SessionLocal = None


def get_db() -> Generator[Session, None, None]:
    get_app_engine()
    db = _SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_practice_learner_conn():
    """Return a psycopg2 connection authenticated as the restricted learner role."""
    return psycopg2.connect(settings.PRACTICE_DATABASE_URL)


def get_practice_admin_conn():
    """Return a psycopg2 connection authenticated as the practice admin role (for schema cloning/reset)."""
    return psycopg2.connect(settings.PRACTICE_ADMIN_DATABASE_URL)
