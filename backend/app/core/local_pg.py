import logging
import socket
import time
from pathlib import Path
from typing import Optional
from urllib.parse import quote_plus

import psycopg2
from psycopg2 import sql as pg_sql
from sqlalchemy import text

from app.core.config import BACKEND_DIR, ROOT_DIR, settings

logger = logging.getLogger("sql_mastery_lab.pg")

_pgserver_instance = None


def _can_connect_tcp(host: str, port: int, timeout: float = 0.8) -> bool:
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


def _build_url(user: str, password: str, host: str, port: int, dbname: str, driver: str = "") -> str:
    scheme = f"postgresql+{driver}" if driver else "postgresql"
    pwd = quote_plus(password)
    return f"{scheme}://{user}:{pwd}@{host}:{port}/{dbname}"


def _ensure_roles_and_databases(admin_uri: str, host: str, port: int) -> None:
    """Idempotently bootstrap application and practice databases + least-privilege roles."""
    conn = psycopg2.connect(admin_uri)
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            roles = [
                (settings.APP_DB_USER, settings.APP_DB_PASSWORD, "NOSUPERUSER NOCREATEDB NOCREATEROLE"),
                (settings.PRACTICE_ADMIN_USER, settings.PRACTICE_ADMIN_PASSWORD, "NOSUPERUSER CREATEDB NOCREATEROLE"),
                (settings.PRACTICE_LEARNER_USER, settings.PRACTICE_LEARNER_PASSWORD, "NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION"),
            ]
            for role_name, role_pwd, attrs in roles:
                cur.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", (role_name,))
                if cur.fetchone() is None:
                    cur.execute(
                        pg_sql.SQL(f"CREATE ROLE {{}} WITH LOGIN PASSWORD %s {attrs}").format(
                            pg_sql.Identifier(role_name)
                        ),
                        (role_pwd,),
                    )
                else:
                    cur.execute(
                        pg_sql.SQL("ALTER ROLE {} WITH LOGIN PASSWORD %s").format(
                            pg_sql.Identifier(role_name)
                        ),
                        (role_pwd,),
                    )

            # Create dedicated application DB
            cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", (settings.APP_DB_NAME,))
            if cur.fetchone() is None:
                cur.execute(
                    pg_sql.SQL("CREATE DATABASE {} OWNER {}").format(
                        pg_sql.Identifier(settings.APP_DB_NAME),
                        pg_sql.Identifier(settings.APP_DB_USER),
                    )
                )

            # Create separate isolated practice DB
            cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", (settings.PRACTICE_DB_NAME,))
            if cur.fetchone() is None:
                cur.execute(
                    pg_sql.SQL("CREATE DATABASE {} OWNER {}").format(
                        pg_sql.Identifier(settings.PRACTICE_DB_NAME),
                        pg_sql.Identifier(settings.PRACTICE_ADMIN_USER),
                    )
                )

            # Enforce strict database separation
            cur.execute(pg_sql.SQL("REVOKE ALL ON DATABASE {} FROM PUBLIC").format(pg_sql.Identifier(settings.APP_DB_NAME)))
            cur.execute(pg_sql.SQL("REVOKE ALL ON DATABASE {} FROM {}").format(
                pg_sql.Identifier(settings.APP_DB_NAME),
                pg_sql.Identifier(settings.PRACTICE_LEARNER_USER),
            ))
            cur.execute(pg_sql.SQL("GRANT ALL PRIVILEGES ON DATABASE {} TO {}").format(
                pg_sql.Identifier(settings.APP_DB_NAME),
                pg_sql.Identifier(settings.APP_DB_USER),
            ))

            cur.execute(pg_sql.SQL("REVOKE ALL ON DATABASE {} FROM PUBLIC").format(pg_sql.Identifier(settings.PRACTICE_DB_NAME)))
            cur.execute(pg_sql.SQL("GRANT ALL PRIVILEGES ON DATABASE {} TO {}").format(
                pg_sql.Identifier(settings.PRACTICE_DB_NAME),
                pg_sql.Identifier(settings.PRACTICE_ADMIN_USER),
            ))
            cur.execute(pg_sql.SQL("GRANT CONNECT, TEMP ON DATABASE {} TO {}").format(
                pg_sql.Identifier(settings.PRACTICE_DB_NAME),
                pg_sql.Identifier(settings.PRACTICE_LEARNER_USER),
            ))
            # Allow practice admin to assign ownership of cloned workspace tables to learner role
            cur.execute(pg_sql.SQL("GRANT {} TO {}").format(
                pg_sql.Identifier(settings.PRACTICE_LEARNER_USER),
                pg_sql.Identifier(settings.PRACTICE_ADMIN_USER),
            ))
    finally:
        conn.close()


def _seed_practice_database() -> None:
    """Execute schema.sql and seed.sql idempotently on the isolated practice DB."""
    schema_file = ROOT_DIR / "database" / "schema.sql"
    seed_file = ROOT_DIR / "database" / "seed.sql"

    conn = psycopg2.connect(settings.PRACTICE_ADMIN_DATABASE_URL)
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM pg_roles WHERE rolname = %s", (settings.PRACTICE_LEARNER_USER,))
            learner_role_exists = cur.fetchone() is not None
            separate_learner_role = (
                learner_role_exists and settings.PRACTICE_LEARNER_USER != settings.PRACTICE_ADMIN_USER
            )

            # Lock down public schema from learners creating clutter in public when using dedicated learner role
            if separate_learner_role:
                cur.execute("REVOKE CREATE ON SCHEMA public FROM PUBLIC;")
                cur.execute(
                    pg_sql.SQL("REVOKE CREATE ON SCHEMA public FROM {};").format(
                        pg_sql.Identifier(settings.PRACTICE_LEARNER_USER)
                    )
                )

            if schema_file.exists():
                cur.execute(schema_file.read_text(encoding="utf-8"))
            if seed_file.exists():
                cur.execute(seed_file.read_text(encoding="utf-8"))

            # Grant read-only SELECT on template schemas so cross-schema reference works safely,
            # while learners get read-write ONLY inside their isolated workspace schemas.
            if separate_learner_role:
                for schema_name in ("trail_base", "ecommerce", "college", "banking", "employees", "sales"):
                    cur.execute(
                        pg_sql.SQL("GRANT USAGE ON SCHEMA {} TO {}").format(
                            pg_sql.Identifier(schema_name),
                            pg_sql.Identifier(settings.PRACTICE_LEARNER_USER),
                        )
                    )
                    cur.execute(
                        pg_sql.SQL("GRANT SELECT ON ALL TABLES IN SCHEMA {} TO {}").format(
                            pg_sql.Identifier(schema_name),
                            pg_sql.Identifier(settings.PRACTICE_LEARNER_USER),
                        )
                    )
    finally:
        conn.close()


def ensure_postgres_ready(pgdata_override: Optional[Path] = None) -> dict:
    """
    Ensure a real PostgreSQL instance is running and both databases are initialized.
    1) Checks external/Docker PostgreSQL at POSTGRES_HOST:POSTGRES_PORT.
    2) If unreachable and AUTO_START_LOCAL_POSTGRES=True, launches local pgserver.
    """
    global _pgserver_instance

    host = settings.POSTGRES_HOST
    port = settings.POSTGRES_PORT
    mode = "external"

    reachable = _can_connect_tcp(host, port)
    if not reachable and not settings.AUTO_START_LOCAL_POSTGRES:
        # Wait up to 45s for managed cloud/Docker PostgreSQL provisioning to accept TCP connections
        for _ in range(45):
            time.sleep(1)
            if _can_connect_tcp(host, port, timeout=1.0):
                reachable = True
                break
        if not reachable:
            raise RuntimeError(
                f"Cannot reach PostgreSQL at {host}:{port} and AUTO_START_LOCAL_POSTGRES is disabled."
            )

    if not reachable:
        import pgserver
        from pgserver._commands import pg_ctl
        from pgserver.utils import PostmasterInfo, find_suitable_port

        pgdata_dir = pgdata_override or (BACKEND_DIR / ".pgdata")
        pgdata_dir.mkdir(parents=True, exist_ok=True)
        pid_file = pgdata_dir / "postmaster.pid"
        pinfo_old = None
        if pid_file.exists():
            try:
                pinfo_old = PostmasterInfo.read_from_pgdata(pgdata_dir)
                if pinfo_old and not pinfo_old.is_running():
                    pid_file.unlink(missing_ok=True)
                    pinfo_old = None
            except Exception:
                pinfo_old = None

        # Pre-start existing PGDATA with generous 60s timeout (Windows crash recovery fsync can exceed pgserver's 10s)
        if (pgdata_dir / "PG_VERSION").exists() and pinfo_old is None:
            pg_port = find_suitable_port("127.0.0.1")
            pg_ctl(
                [
                    "-w",
                    "-t",
                    "60",
                    "-o",
                    '-h "127.0.0.1"',
                    "-o",
                    f"-p {pg_port}",
                    "-l",
                    str(pgdata_dir / "log"),
                    "start",
                ],
                pgdata=pgdata_dir,
                timeout=60,
            )

        logger.info("Starting local PostgreSQL via pgserver in %s ...", pgdata_dir)
        _pgserver_instance = pgserver.get_server(pgdata_dir, cleanup_mode="stop")
        pinfo = _pgserver_instance.get_postmaster_info()
        host = pinfo.hostname or "127.0.0.1"
        port = int(pinfo.port or 5432)
        mode = "embedded_pgserver"

        settings.POSTGRES_HOST = host
        settings.POSTGRES_PORT = port
        settings.APP_DATABASE_URL = _build_url(
            settings.APP_DB_USER, settings.APP_DB_PASSWORD, host, port, settings.APP_DB_NAME, driver="psycopg2"
        )
        settings.PRACTICE_ADMIN_DATABASE_URL = _build_url(
            settings.PRACTICE_ADMIN_USER, settings.PRACTICE_ADMIN_PASSWORD, host, port, settings.PRACTICE_DB_NAME
        )
        settings.PRACTICE_DATABASE_URL = _build_url(
            settings.PRACTICE_LEARNER_USER, settings.PRACTICE_LEARNER_PASSWORD, host, port, settings.PRACTICE_DB_NAME
        )

        admin_uri = _pgserver_instance.get_uri("postgres")
        _ensure_roles_and_databases(admin_uri, host, port)
    else:
        # External PostgreSQL is up: try connecting to APP_DATABASE_URL first; if missing, try superuser bootstrap
        try:
            app_psycopg2_dsn = settings.APP_DATABASE_URL.replace("postgresql+psycopg2://", "postgresql://", 1)
            test_conn = psycopg2.connect(app_psycopg2_dsn)
            test_conn.close()
        except Exception:
            try:
                super_uri = _build_url(
                    settings.POSTGRES_SUPERUSER, settings.POSTGRES_SUPERPASS, host, port, "postgres"
                )
                _ensure_roles_and_databases(super_uri, host, port)
            except Exception as exc:
                logger.warning("Superuser bootstrap skipped or unavailable: %s", exc)

    _seed_practice_database()

    return {
        "mode": mode,
        "host": host,
        "port": port,
        "app_db": settings.APP_DB_NAME,
        "practice_db": settings.PRACTICE_DB_NAME,
    }


def verify_app_database_tables(engine) -> None:
    """Run Alembic migrations or create_all cleanly on the application database."""
    from alembic import command
    from alembic.config import Config
    from app.models.app_models import AppBase

    alembic_ini = BACKEND_DIR / "alembic.ini"
    if alembic_ini.exists():
        cfg = Config(str(alembic_ini))
        cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
        cfg.set_main_option("sqlalchemy.url", settings.APP_DATABASE_URL)
        try:
            command.upgrade(cfg, "head")
            return
        except Exception as exc:
            logger.warning("Alembic upgrade fallback check (%s), ensuring tables exist.", exc)

    AppBase.metadata.create_all(bind=engine)
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))


def shutdown_postgres() -> None:
    """Cleanly stop embedded pgserver if started by this process."""
    global _pgserver_instance
    if _pgserver_instance is not None:
        try:
            from pgserver._commands import pg_ctl
            pg_ctl(["-m", "fast", "-w", "stop"], pgdata=_pgserver_instance.pgdata)
        except Exception:
            pass
        _pgserver_instance = None
