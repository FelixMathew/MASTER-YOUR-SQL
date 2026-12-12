import re
import threading
from typing import Any, Dict, List, Tuple
from psycopg2 import sql as pg_sql

_SCHEMA_LOCKS: Dict[str, threading.Lock] = {}
_SCHEMA_LOCKS_GUARD = threading.Lock()


def _get_schema_lock(schema_name: str) -> threading.Lock:
    with _SCHEMA_LOCKS_GUARD:
        lock = _SCHEMA_LOCKS.get(schema_name)
        if lock is None:
            lock = threading.Lock()
            _SCHEMA_LOCKS[schema_name] = lock
        return lock

from app.core.config import settings
from app.core.database import get_practice_admin_conn

DATASET_TABLES: Dict[str, List[str]] = {
    "trail_base": ["gear_suppliers", "gear_catalog", "gear_orders"],
    "ecommerce": ["categories", "customers", "products", "inventory", "orders", "order_items", "payments"],
    "college": ["departments", "instructors", "courses", "students", "enrollments"],
    "banking": ["branches", "customers", "accounts", "transactions"],
    "employees": ["departments", "employees", "salaries", "projects", "employee_projects"],
    "sales": ["regions", "customers", "products", "orders", "order_items", "sales_events"],
    "sandbox": [],
}

# Foreign keys to recreate inside each cloned learner workspace schema
DATASET_FKS: Dict[str, List[Tuple[str, str, str, str, str]]] = {
    "trail_base": [
        ("gear_catalog", "supplier_id", "gear_suppliers", "supplier_id", "NO ACTION"),
        ("gear_orders", "record_id", "gear_catalog", "record_id", "NO ACTION"),
    ],
    "ecommerce": [
        ("products", "category_id", "categories", "category_id", "NO ACTION"),
        ("inventory", "product_id", "products", "product_id", "NO ACTION"),
        ("orders", "customer_id", "customers", "customer_id", "NO ACTION"),
        ("order_items", "order_id", "orders", "order_id", "CASCADE"),
        ("order_items", "product_id", "products", "product_id", "NO ACTION"),
        ("payments", "order_id", "orders", "order_id", "NO ACTION"),
    ],
    "college": [
        ("instructors", "department_id", "departments", "department_id", "NO ACTION"),
        ("courses", "department_id", "departments", "department_id", "NO ACTION"),
        ("courses", "instructor_id", "instructors", "instructor_id", "NO ACTION"),
        ("students", "department_id", "departments", "department_id", "NO ACTION"),
        ("enrollments", "student_id", "students", "student_id", "NO ACTION"),
        ("enrollments", "course_id", "courses", "course_id", "NO ACTION"),
    ],
    "banking": [
        ("accounts", "customer_id", "customers", "customer_id", "NO ACTION"),
        ("accounts", "branch_id", "branches", "branch_id", "NO ACTION"),
        ("transactions", "account_id", "accounts", "account_id", "NO ACTION"),
    ],
    "employees": [
        ("employees", "department_id", "departments", "department_id", "NO ACTION"),
        ("employees", "manager_id", "employees", "employee_id", "NO ACTION"),
        ("salaries", "employee_id", "employees", "employee_id", "NO ACTION"),
        ("projects", "department_id", "departments", "department_id", "NO ACTION"),
        ("employee_projects", "employee_id", "employees", "employee_id", "NO ACTION"),
        ("employee_projects", "project_id", "projects", "project_id", "NO ACTION"),
    ],
    "sales": [
        ("customers", "region_id", "regions", "region_id", "NO ACTION"),
        ("orders", "customer_id", "customers", "customer_id", "NO ACTION"),
        ("orders", "region_id", "regions", "region_id", "NO ACTION"),
        ("order_items", "order_id", "orders", "order_id", "NO ACTION"),
        ("order_items", "product_id", "products", "product_id", "NO ACTION"),
    ],
    "sandbox": [],
}


def sanitize_workspace_schema(workspace_key: str, dataset: str) -> str:
    if dataset not in DATASET_TABLES:
        dataset = "trail_base"
    clean_key = re.sub(r"[^a-z0-9_]", "_", workspace_key.lower()).strip("_") or "guest"
    clean_key = clean_key[:20]
    return f"ws_{clean_key}_{dataset}"


def ensure_workspace_schema(workspace_key: str, dataset: str, force_reset: bool = False) -> str:
    """
    Create or reset an isolated practice schema for (workspace_key, dataset)
    cloned from the canonical template dataset so learner mutations never affect other users.
    """
    if dataset not in DATASET_TABLES:
        dataset = "trail_base"
    schema_name = sanitize_workspace_schema(workspace_key, dataset)
    tables = DATASET_TABLES[dataset]

    with _get_schema_lock(schema_name):
        return _ensure_workspace_schema_locked(schema_name, dataset, tables, force_reset=force_reset)


def _ensure_workspace_schema_locked(
    schema_name: str, dataset: str, tables: List[str], force_reset: bool = False
) -> str:

    conn = get_practice_admin_conn()
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            if force_reset:
                cur.execute(
                    pg_sql.SQL("DROP SCHEMA IF EXISTS {} CASCADE").format(
                        pg_sql.Identifier(schema_name)
                    )
                )

            cur.execute(
                "SELECT 1 FROM information_schema.schemata WHERE schema_name = %s",
                (schema_name,),
            )
            exists = cur.fetchone() is not None

            if exists and tables:
                cur.execute(
                    """
                    SELECT table_name FROM information_schema.tables
                    WHERE table_schema = %s AND table_type = 'BASE TABLE'
                    """,
                    (schema_name,),
                )
                existing_tables = {row[0] for row in cur.fetchall()}
                if all(t in existing_tables for t in tables):
                    cur.execute(
                        "SELECT tableowner FROM pg_tables WHERE schemaname = %s AND tablename = %s",
                        (schema_name, tables[0]),
                    )
                    owner_row = cur.fetchone()
                    if owner_row and owner_row[0] == settings.PRACTICE_LEARNER_USER:
                        return schema_name

            cur.execute(
                pg_sql.SQL("CREATE SCHEMA IF NOT EXISTS {} AUTHORIZATION {}").format(
                    pg_sql.Identifier(schema_name),
                    pg_sql.Identifier(settings.PRACTICE_LEARNER_USER),
                )
            )
            cur.execute(
                pg_sql.SQL("ALTER SCHEMA {} OWNER TO {}").format(
                    pg_sql.Identifier(schema_name),
                    pg_sql.Identifier(settings.PRACTICE_LEARNER_USER),
                )
            )

            for table_name in tables:
                cur.execute(
                    pg_sql.SQL("CREATE TABLE IF NOT EXISTS {}.{} (LIKE {}.{} INCLUDING ALL)").format(
                        pg_sql.Identifier(schema_name),
                        pg_sql.Identifier(table_name),
                        pg_sql.Identifier(dataset),
                        pg_sql.Identifier(table_name),
                    )
                )
                cur.execute(
                    pg_sql.SQL("SELECT COUNT(*) FROM {}.{}").format(
                        pg_sql.Identifier(schema_name),
                        pg_sql.Identifier(table_name),
                    )
                )
                if cur.fetchone()[0] == 0:
                    cur.execute(
                        pg_sql.SQL("INSERT INTO {}.{} SELECT * FROM {}.{}").format(
                            pg_sql.Identifier(schema_name),
                            pg_sql.Identifier(table_name),
                            pg_sql.Identifier(dataset),
                            pg_sql.Identifier(table_name),
                        )
                    )
                cur.execute(
                    pg_sql.SQL("ALTER TABLE {}.{} OWNER TO {}").format(
                        pg_sql.Identifier(schema_name),
                        pg_sql.Identifier(table_name),
                        pg_sql.Identifier(settings.PRACTICE_LEARNER_USER),
                    )
                )

            for child_tbl, child_col, parent_tbl, parent_col, on_delete in DATASET_FKS.get(dataset, []):
                fk_name = f"fk_{child_tbl}_{child_col}"
                cur.execute(
                    """
                    SELECT 1 FROM information_schema.table_constraints
                    WHERE constraint_schema = %s AND table_name = %s AND constraint_name = %s
                    """,
                    (schema_name, child_tbl, fk_name),
                )
                if cur.fetchone() is None:
                    cur.execute(
                        pg_sql.SQL(
                            f"ALTER TABLE {{}}.{{}} ADD CONSTRAINT {{}} FOREIGN KEY ({{}}) REFERENCES {{}}.{{}} ({{}}) ON DELETE {on_delete}"
                        ).format(
                            pg_sql.Identifier(schema_name),
                            pg_sql.Identifier(child_tbl),
                            pg_sql.Identifier(fk_name),
                            pg_sql.Identifier(child_col),
                            pg_sql.Identifier(schema_name),
                            pg_sql.Identifier(parent_tbl),
                            pg_sql.Identifier(parent_col),
                        )
                    )

            cur.execute(
                pg_sql.SQL("GRANT ALL PRIVILEGES ON SCHEMA {} TO {}").format(
                    pg_sql.Identifier(schema_name),
                    pg_sql.Identifier(settings.PRACTICE_LEARNER_USER),
                )
            )
            cur.execute(
                pg_sql.SQL("GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA {} TO {}").format(
                    pg_sql.Identifier(schema_name),
                    pg_sql.Identifier(settings.PRACTICE_LEARNER_USER),
                )
            )
            cur.execute(
                pg_sql.SQL("GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA {} TO {}").format(
                    pg_sql.Identifier(schema_name),
                    pg_sql.Identifier(settings.PRACTICE_LEARNER_USER),
                )
            )
    finally:
        conn.close()

    return schema_name


def inspect_workspace_schema(workspace_key: str, dataset: str) -> Dict[str, Any]:
    """Return full table metadata, PKs, FKs, and sample row counts for ER diagrams & schema browser."""
    schema_name = ensure_workspace_schema(workspace_key, dataset)
    conn = get_practice_admin_conn()
    tables_out: List[Dict[str, Any]] = []
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = %s AND table_type = 'BASE TABLE'
                ORDER BY table_name
                """,
                (schema_name,),
            )
            table_names = [r[0] for r in cur.fetchall()]

            for tname in table_names:
                cur.execute(
                    """
                    SELECT column_name, data_type, is_nullable, column_default
                    FROM information_schema.columns
                    WHERE table_schema = %s AND table_name = %s
                    ORDER BY ordinal_position
                    """,
                    (schema_name, tname),
                )
                cols = [
                    {
                        "name": r[0],
                        "data_type": r[1],
                        "nullable": r[2] == "YES",
                        "default": r[3],
                    }
                    for r in cur.fetchall()
                ]

                cur.execute(
                    """
                    SELECT kcu.column_name
                    FROM information_schema.table_constraints tc
                    JOIN information_schema.key_column_usage kcu
                      ON tc.constraint_name = kcu.constraint_name
                     AND tc.table_schema = kcu.table_schema
                    WHERE tc.table_schema = %s
                      AND tc.table_name = %s
                      AND tc.constraint_type = 'PRIMARY KEY'
                    """,
                    (schema_name, tname),
                )
                pks = [r[0] for r in cur.fetchall()]

                cur.execute(
                    """
                    SELECT kcu.column_name, ccu.table_name, ccu.column_name
                    FROM information_schema.table_constraints tc
                    JOIN information_schema.key_column_usage kcu
                      ON tc.constraint_name = kcu.constraint_name
                     AND tc.table_schema = kcu.table_schema
                    JOIN information_schema.constraint_column_usage ccu
                      ON tc.constraint_name = ccu.constraint_name
                     AND tc.table_schema = ccu.table_schema
                    WHERE tc.table_schema = %s
                      AND tc.table_name = %s
                      AND tc.constraint_type = 'FOREIGN KEY'
                    """,
                    (schema_name, tname),
                )
                fks = [
                    {"column": r[0], "references_table": r[1], "references_column": r[2]}
                    for r in cur.fetchall()
                ]

                cur.execute(
                    pg_sql.SQL("SELECT COUNT(*) FROM {}.{}").format(
                        pg_sql.Identifier(schema_name), pg_sql.Identifier(tname)
                    )
                )
                row_count = int(cur.fetchone()[0])

                tables_out.append(
                    {
                        "table_name": tname,
                        "row_count": row_count,
                        "primary_keys": pks,
                        "foreign_keys": fks,
                        "columns": cols,
                    }
                )
    finally:
        conn.close()

    return {
        "dataset": dataset,
        "workspace_schema": schema_name,
        "tables": tables_out,
    }
