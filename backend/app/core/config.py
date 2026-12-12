from pathlib import Path
import os
from typing import List
from urllib.parse import urlparse
from dotenv import load_dotenv
from pydantic import BaseModel

ROOT_DIR = Path(__file__).resolve().parents[3]
BACKEND_DIR = Path(__file__).resolve().parents[2]

# Load .env from repo root or backend directory if present
load_dotenv(ROOT_DIR / ".env", override=False)
load_dotenv(BACKEND_DIR / ".env", override=False)

_RAW_PAAS_DB_URL = os.getenv("DATABASE_URL", "")
if _RAW_PAAS_DB_URL.startswith("postgres://"):
    _RAW_PAAS_DB_URL = "postgresql://" + _RAW_PAAS_DB_URL[len("postgres://") :]

_PAAS_PARSED = urlparse(_RAW_PAAS_DB_URL) if _RAW_PAAS_DB_URL else None
_PAAS_SQLALCHEMY_URL = (
    _RAW_PAAS_DB_URL.replace("postgresql://", "postgresql+psycopg2://", 1)
    if _RAW_PAAS_DB_URL
    else ""
)


class Settings(BaseModel):
    APP_NAME: str = "SQL Mastery Lab API"
    APP_VERSION: str = "1.0.0"

    POSTGRES_HOST: str = os.getenv(
        "POSTGRES_HOST", (_PAAS_PARSED.hostname if _PAAS_PARSED and _PAAS_PARSED.hostname else "localhost")
    )
    POSTGRES_PORT: int = int(
        os.getenv("POSTGRES_PORT", str(_PAAS_PARSED.port if _PAAS_PARSED and _PAAS_PARSED.port else 5432))
    )
    POSTGRES_SUPERUSER: str = os.getenv("POSTGRES_SUPERUSER", "postgres")
    POSTGRES_SUPERPASS: str = os.getenv("POSTGRES_SUPERPASS", "postgres_dev_password")

    APP_DB_NAME: str = os.getenv(
        "APP_DB_NAME",
        (_PAAS_PARSED.path.lstrip("/") if _PAAS_PARSED and _PAAS_PARSED.path.lstrip("/") else "sql_mastery_app"),
    )
    APP_DB_USER: str = os.getenv(
        "APP_DB_USER", (_PAAS_PARSED.username if _PAAS_PARSED and _PAAS_PARSED.username else "sql_app_user")
    )
    APP_DB_PASSWORD: str = os.getenv("APP_DB_PASSWORD", "sql_app_dev_password")
    APP_DATABASE_URL: str = os.getenv(
        "APP_DATABASE_URL",
        _PAAS_SQLALCHEMY_URL
        or "postgresql+psycopg2://sql_app_user:sql_app_dev_password@localhost:5432/sql_mastery_app",
    )

    PRACTICE_DB_NAME: str = os.getenv(
        "PRACTICE_DB_NAME",
        (_PAAS_PARSED.path.lstrip("/") if _PAAS_PARSED and _PAAS_PARSED.path.lstrip("/") else "sql_mastery_practice"),
    )
    PRACTICE_ADMIN_USER: str = os.getenv(
        "PRACTICE_ADMIN_USER",
        (_PAAS_PARSED.username if _PAAS_PARSED and _PAAS_PARSED.username else "sql_practice_admin"),
    )
    PRACTICE_ADMIN_PASSWORD: str = os.getenv("PRACTICE_ADMIN_PASSWORD", "sql_practice_admin_dev_password")
    PRACTICE_LEARNER_USER: str = os.getenv(
        "PRACTICE_LEARNER_USER",
        (_PAAS_PARSED.username if _PAAS_PARSED and _PAAS_PARSED.username else "sql_learner_role"),
    )
    PRACTICE_LEARNER_PASSWORD: str = os.getenv("PRACTICE_LEARNER_PASSWORD", "sql_learner_dev_password")
    PRACTICE_ADMIN_DATABASE_URL: str = os.getenv(
        "PRACTICE_ADMIN_DATABASE_URL",
        _RAW_PAAS_DB_URL
        or "postgresql://sql_practice_admin:sql_practice_admin_dev_password@localhost:5432/sql_mastery_practice",
    )
    PRACTICE_DATABASE_URL: str = os.getenv(
        "PRACTICE_DATABASE_URL",
        _RAW_PAAS_DB_URL
        or "postgresql://sql_learner_role:sql_learner_dev_password@localhost:5432/sql_mastery_practice",
    )

    AUTO_START_LOCAL_POSTGRES: bool = (
        os.getenv("AUTO_START_LOCAL_POSTGRES", "true").lower() in ("1", "true", "yes")
    )
    LOCAL_PG_PORT: int = int(os.getenv("LOCAL_PG_PORT", "5432"))

    JWT_SECRET_KEY: str = os.getenv(
        "JWT_SECRET_KEY", "dev-only-secret-change-in-production-sql-mastery-lab"
    )
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7

    CORS_ORIGINS: List[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    SQL_QUERY_TIMEOUT_MS: int = int(os.getenv("SQL_QUERY_TIMEOUT_MS", "3000"))
    SQL_MAX_ROWS: int = int(os.getenv("SQL_MAX_ROWS", "500"))


settings = Settings()
