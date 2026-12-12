from contextlib import asynccontextmanager
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.core.config import settings
from app.core.database import get_app_engine
from app.core.local_pg import ensure_postgres_ready, shutdown_postgres, verify_app_database_tables

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("sql_mastery_lab")


@asynccontextmanager
async def lifespan(app: FastAPI):
    pg_info = ensure_postgres_ready()
    logger.info("PostgreSQL ready (%s) at %s:%s", pg_info["mode"], pg_info["host"], pg_info["port"])
    engine = get_app_engine()
    verify_app_database_tables(engine)
    yield
    shutdown_postgres()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="SQL Mastery Lab API — Interactive SQL Learning Platform backed by real PostgreSQL execution.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
