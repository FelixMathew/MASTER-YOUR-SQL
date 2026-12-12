import json
import time
from datetime import date, datetime, time as dt_time
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple
from uuid import UUID

import psycopg2
from psycopg2 import sql as pg_sql

from app.core.config import settings
from app.core.database import get_practice_learner_conn
from app.schemas.sql import ColumnSchemaDetail, SqlExecuteResponse, VisualizationTableSnapshot
from app.services.schema_manager import DATASET_FKS, DATASET_TABLES, ensure_workspace_schema
from app.services.sql_guard import _is_safe_transaction_control, _unwrap_explain, validate_sql_query


def _serialize_value(val: Any) -> Any:
    if val is None:
        return None
    if isinstance(val, bool):
        return val
    if isinstance(val, int):
        return val
    if isinstance(val, Decimal):
        return int(val) if val == val.to_integral_value() else float(val)
    if isinstance(val, float):
        return round(val, 6)
    if isinstance(val, (datetime, date, dt_time)):
        return val.isoformat()
    if isinstance(val, UUID):
        return str(val)
    if isinstance(val, (bytes, bytearray, memoryview)):
        return bytes(val).decode("utf-8", errors="replace")
    if isinstance(val, (list, dict)):
        return val
    return str(val)


def _friendly_pg_hint(pgcode: Optional[str], message: str) -> Optional[str]:
    if pgcode == "42P01":
        return "Table not found in the active dataset. Check the table name spelling or switch datasets."
    if pgcode == "42703":
        return "Column not found. Check the column list in the Database card on the canvas."
    if pgcode == "42601":
        return "SQL syntax error. Check missing commas, quotes ('...'), parentheses, or clause order (SELECT → FROM → WHERE → GROUP BY → HAVING → ORDER BY → LIMIT)."
    if pgcode == "42803":
        return "Grouping error: every non-aggregated column in SELECT must appear in GROUP BY."
    if pgcode == "23505":
        return "Duplicate Primary Key or UNIQUE value. A row with that unique key already exists."
    if pgcode == "23503":
        return "Foreign Key violation: the referenced parent record does not exist, or child rows still point to this parent."
    if pgcode == "23502":
        return "NOT NULL violation: a required column was left empty or NULL."
    if pgcode == "23514":
        return "CHECK constraint failed: a value broke a rule (for example negative price or balance)."
    if pgcode == "57014":
        return f"Query stopped because it exceeded the {settings.SQL_QUERY_TIMEOUT_MS}ms safety timeout."
    if "division by zero" in message.lower():
        return "Division by zero detected. Guard denominators with NULLIF(col, 0)."
    return None


def _fetch_table_snapshot(
    cur, schema_name: str, table_name: str, dataset: str, limit: int = 40
) -> Optional[VisualizationTableSnapshot]:
    clean_tbl = table_name.split(".")[-1].strip('"')
    candidate_schemas = [schema_name] + ([dataset] if dataset and dataset not in (schema_name, "sandbox") else [])
    try:
        resolved_schema: Optional[str] = None
        table_oid: Optional[int] = None
        for cand in candidate_schemas:
            cur.execute(
                """
                SELECT c.oid
                FROM pg_catalog.pg_class c
                JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
                WHERE n.nspname = %s AND c.relname = %s AND c.relkind IN ('r', 'p', 'v', 'm')
                LIMIT 1
                """,
                (cand, clean_tbl),
            )
            oid_row = cur.fetchone()
            if oid_row:
                resolved_schema = cand
                table_oid = int(oid_row[0])
                break

        if not resolved_schema or table_oid is None:
            return None

        cur.execute(
            """
            SELECT
                a.attnum,
                a.attname,
                pg_catalog.format_type(a.atttypid, a.atttypmod) AS formatted_type,
                a.attnotnull,
                pg_catalog.pg_get_expr(ad.adbin, ad.adrelid) AS default_expr
            FROM pg_catalog.pg_attribute a
            LEFT JOIN pg_catalog.pg_attrdef ad
              ON ad.adrelid = a.attrelid AND ad.adnum = a.attnum
            WHERE a.attrelid = %s AND a.attnum > 0 AND NOT a.attisdropped
            ORDER BY a.attnum
            """,
            (table_oid,),
        )
        attr_rows = cur.fetchall()
        if not attr_rows:
            return None

        cur.execute(
            """
            SELECT
                con.contype::text,
                con.conname,
                pg_catalog.pg_get_constraintdef(con.oid, true) AS condef,
                COALESCE(con.conkey, ARRAY[]::smallint[]) AS conkey
            FROM pg_catalog.pg_constraint con
            WHERE con.conrelid = %s
            ORDER BY CASE con.contype WHEN 'p' THEN 1 WHEN 'u' THEN 2 WHEN 'f' THEN 3 WHEN 'c' THEN 4 ELSE 5 END, con.conname
            """,
            (table_oid,),
        )
        con_rows = cur.fetchall()

        pk_attnums = set()
        unique_attnums = set()
        checks_by_attnum: Dict[int, List[str]] = {}
        table_constraints: List[str] = []
        pks: List[str] = []

        for contype, _conname, condef, conkey in con_rows:
            conkey_list = list(conkey or [])
            if condef:
                table_constraints.append(str(condef))
            if contype == "p":
                pk_attnums.update(conkey_list)
            elif contype == "u" and len(conkey_list) == 1:
                unique_attnums.update(conkey_list)
            elif contype == "c":
                for anum in conkey_list:
                    checks_by_attnum.setdefault(int(anum), []).append(str(condef))

        cols: List[str] = []
        column_details: List[ColumnSchemaDetail] = []
        for attnum, attname, formatted_type, attnotnull, default_expr in attr_rows:
            cols.append(attname)
            is_pk = attnum in pk_attnums
            if is_pk:
                pks.append(attname)
            column_details.append(
                ColumnSchemaDetail(
                    name=attname,
                    data_type=str(formatted_type),
                    nullable=not bool(attnotnull),
                    default_value=str(default_expr) if default_expr is not None else None,
                    is_primary_key=is_pk,
                    is_unique=attnum in unique_attnums,
                    check_constraints=checks_by_attnum.get(int(attnum), []),
                )
            )

        order_expr = pg_sql.SQL(" ORDER BY {}").format(pg_sql.Identifier(pks[0])) if pks else pg_sql.SQL("")
        cur.execute(
            pg_sql.SQL("SELECT * FROM {}.{}{} LIMIT %s").format(
                pg_sql.Identifier(resolved_schema),
                pg_sql.Identifier(clean_tbl),
                order_expr,
            ),
            (limit,),
        )
        raw_rows = cur.fetchall()
        rows = [[_serialize_value(c) for c in row] for row in raw_rows]

        fks = [
            {"column": c_col, "references_table": p_tbl, "references_column": p_col}
            for c_tbl, c_col, p_tbl, p_col, _ in DATASET_FKS.get(dataset, [])
            if c_tbl == clean_tbl
        ]

        return VisualizationTableSnapshot(
            table_name=clean_tbl,
            columns=cols,
            rows=rows,
            primary_keys=pks,
            foreign_keys=fks,
            column_details=column_details,
            table_constraints=table_constraints,
        )
    except Exception:
        return None


def _compute_highlights_and_joins(
    source_tables: List[VisualizationTableSnapshot],
    result_columns: List[str],
    result_rows: List[List[Any]],
    dataset: str,
) -> Tuple[List[Any], List[Dict[str, Any]]]:
    highlighted_ids: List[Any] = []
    join_links: List[Dict[str, Any]] = []

    if not source_tables or not result_rows:
        return highlighted_ids, join_links

    primary_src = source_tables[0]
    if primary_src.primary_keys:
        pk_col = primary_src.primary_keys[0]
        if pk_col in result_columns:
            res_pk_idx = result_columns.index(pk_col)
            highlighted_ids = [row[res_pk_idx] for row in result_rows if row[res_pk_idx] is not None]
        elif primary_src.columns:
            # Match by any shared non-PK column (e.g. display_name) if PK wasn't projected
            shared = [c for c in result_columns if c in primary_src.columns]
            if shared:
                match_col = shared[0]
                src_match_idx = primary_src.columns.index(match_col)
                src_pk_idx = primary_src.columns.index(pk_col)
                res_match_idx = result_columns.index(match_col)
                wanted_vals = {row[res_match_idx] for row in result_rows}
                for srow in primary_src.rows:
                    if srow[src_match_idx] in wanted_vals:
                        highlighted_ids.append(srow[src_pk_idx])

    # Compute JOIN relationship links between loaded source tables when 2+ tables exist
    if len(source_tables) >= 2:
        by_name = {t.table_name: t for t in source_tables}
        for c_tbl, c_col, p_tbl, p_col, _ in DATASET_FKS.get(dataset, []):
            if c_tbl in by_name and p_tbl in by_name:
                child = by_name[c_tbl]
                parent = by_name[p_tbl]
                if c_col in child.columns and p_col in parent.columns:
                    c_idx = child.columns.index(c_col)
                    p_idx = parent.columns.index(p_col)
                    c_pk_idx = child.columns.index(child.primary_keys[0]) if child.primary_keys and child.primary_keys[0] in child.columns else 0
                    p_pk_idx = parent.columns.index(parent.primary_keys[0]) if parent.primary_keys and parent.primary_keys[0] in parent.columns else 0
                    parent_vals = {prow[p_idx]: prow[p_pk_idx] for prow in parent.rows}
                    for crow in child.rows:
                        fk_val = crow[c_idx]
                        if fk_val in parent_vals:
                            join_links.append(
                                {
                                    "from_table": c_tbl,
                                    "from_pk": crow[c_pk_idx],
                                    "to_table": p_tbl,
                                    "to_pk": parent_vals[fk_val],
                                    "join_value": fk_val,
                                    "from_column": c_col,
                                    "to_column": p_col,
                                }
                            )

    return highlighted_ids[:100], join_links[:80]


def execute_practice_sql(
    sql: str,
    *,
    workspace_key: str,
    dataset: str = "trail_base",
    mode: str = "sandbox_write",
    tables_hint: Optional[List[str]] = None,
    capture_diff: bool = False,
    preview_rollback: bool = False,
) -> SqlExecuteResponse:
    """
    Validate and execute SQL against an isolated PostgreSQL workspace schema.
    Returns genuine PostgreSQL rows, duration, execution plan, and visualization snapshots.
    """
    if dataset not in DATASET_TABLES:
        dataset = "trail_base"

    guard = validate_sql_query(sql, mode=mode)
    if not guard.valid or not guard.allowed:
        return SqlExecuteResponse(
            ok=False,
            dataset=dataset,
            workspace_schema="",
            error_message=guard.reason or "SQL validation failed.",
            error_hint="Fix the SQL syntax or stay within the isolated practice schema.",
            analysis=guard.analysis,
        )

    workspace_schema = ensure_workspace_schema(workspace_key, dataset)
    analysis = guard.analysis
    max_rows = settings.SQL_MAX_ROWS

    conn = get_practice_learner_conn()
    start_ts = time.perf_counter()

    columns: List[str] = []
    rows: List[List[Any]] = []
    truncated = False
    mutated_database = False
    before_snapshot: Optional[VisualizationTableSnapshot] = None
    after_snapshot: Optional[VisualizationTableSnapshot] = None
    source_tables: List[VisualizationTableSnapshot] = []
    pre_rollback_snapshots: List[VisualizationTableSnapshot] = []
    explain_plan: Optional[Dict[str, Any]] = None
    status_message = "Query executed successfully."
    last_stmt_type = analysis.statement_types[-1] if analysis and analysis.statement_types else "SELECT"

    try:
        with conn.cursor() as cur:
            # Pin search_path to learner's isolated workspace schema FIRST, then read-only datasets
            other_schemas = [s for s in DATASET_TABLES.keys() if s not in (dataset, "sandbox")]
            search_schemas = [workspace_schema, dataset] + other_schemas if dataset != "sandbox" else [workspace_schema] + other_schemas
            cur.execute(
                pg_sql.SQL("SET LOCAL search_path TO {}").format(
                    pg_sql.SQL(", ").join(pg_sql.Identifier(s) for s in search_schemas)
                )
            )
            cur.execute(f"SET LOCAL statement_timeout = '{int(settings.SQL_QUERY_TIMEOUT_MS)}ms'")
            cur.execute("SET LOCAL lock_timeout = '1000ms'")

            # Determine tables to inspect for source visualization
            target_tables: List[str] = []
            if analysis and analysis.referenced_tables:
                for t in analysis.referenced_tables:
                    base_t = t.split(".")[-1]
                    if base_t not in target_tables:
                        target_tables.append(base_t)
            for t in (tables_hint or []):
                base_t = t.split(".")[-1]
                if base_t not in target_tables:
                    target_tables.append(base_t)
            if not target_tables and DATASET_TABLES.get(dataset):
                target_tables = DATASET_TABLES[dataset][:2]

            # Capture BEFORE snapshot for mutation diffing
            if (capture_diff or (analysis and analysis.is_mutation)) and target_tables:
                before_snapshot = _fetch_table_snapshot(cur, workspace_schema, target_tables[0], dataset)

            if guard.is_explain and len(guard.statements) == 1 and guard.inner_explain_sql:
                # Fetch structured JSON execution plan cleanly
                explain_cmd = (
                    f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) {guard.inner_explain_sql}"
                    if guard.explain_analyze and not (analysis and analysis.is_mutation)
                    else f"EXPLAIN (FORMAT JSON) {guard.inner_explain_sql}"
                )
                cur.execute(explain_cmd)
                plan_raw = cur.fetchone()
                if plan_raw and plan_raw[0]:
                    plan_obj = plan_raw[0][0] if isinstance(plan_raw[0], list) else json.loads(plan_raw[0])[0]
                    explain_plan = plan_obj

                # Also run human-readable EXPLAIN text lines for Result Table
                cur.execute(guard.statements[0])
                columns = [desc.name for desc in cur.description] if cur.description else ["QUERY PLAN"]
                raw = cur.fetchmany(max_rows)
                rows = [[_serialize_value(c) for c in r] for r in raw]
                last_stmt_type = "EXPLAIN"
                status_message = "Generated live PostgreSQL query execution plan."
                conn.rollback()
            else:
                explicit_tx = False
                explicit_rollback = False
                for stmt in guard.statements:
                    tx_kind = _is_safe_transaction_control(stmt)
                    if tx_kind == "BEGIN":
                        explicit_tx = True
                        continue
                    if tx_kind == "COMMIT":
                        if preview_rollback or mode == "read_only":
                            continue
                        conn.commit()
                        # Re-apply search_path/timeouts if more statements follow
                        cur.execute(
                            pg_sql.SQL("SET LOCAL search_path TO {}").format(
                                pg_sql.SQL(", ").join(pg_sql.Identifier(s) for s in search_schemas)
                            )
                        )
                        cur.execute(f"SET LOCAL statement_timeout = '{int(settings.SQL_QUERY_TIMEOUT_MS)}ms'")
                        status_message = "Transaction committed."
                        continue
                    if tx_kind == "ROLLBACK":
                        conn.rollback()
                        explicit_rollback = True
                        cur.execute(
                            pg_sql.SQL("SET LOCAL search_path TO {}").format(
                                pg_sql.SQL(", ").join(pg_sql.Identifier(s) for s in search_schemas)
                            )
                        )
                        cur.execute(f"SET LOCAL statement_timeout = '{int(settings.SQL_QUERY_TIMEOUT_MS)}ms'")
                        status_message = "Transaction rolled back safely — database unchanged."
                        continue
                    if tx_kind in ("SAVEPOINT", "ROLLBACK_TO", "RELEASE_SAVEPOINT"):
                        cur.execute(stmt)
                        continue

                    stmt_exp, stmt_analyze, inner_sql = _unwrap_explain(stmt)
                    if stmt_exp and inner_sql:
                        explain_cmd = (
                            f"EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) {inner_sql}"
                            if stmt_analyze
                            else f"EXPLAIN (FORMAT JSON) {inner_sql}"
                        )
                        cur.execute(explain_cmd)
                        plan_raw = cur.fetchone()
                        if plan_raw and plan_raw[0]:
                            plan_obj = plan_raw[0][0] if isinstance(plan_raw[0], list) else json.loads(plan_raw[0])[0]
                            explain_plan = plan_obj
                        cur.execute(stmt)
                        columns = [desc.name for desc in cur.description] if cur.description else ["QUERY PLAN"]
                        raw = cur.fetchmany(max_rows)
                        rows = [[_serialize_value(c) for c in r] for r in raw]
                        last_stmt_type = "EXPLAIN"
                        status_message = "Generated live PostgreSQL query execution plan."
                        continue

                    cur.execute(stmt)
                    if cur.description is not None:
                        columns = [desc.name for desc in cur.description]
                        fetched = cur.fetchmany(max_rows + 1)
                        if len(fetched) > max_rows:
                            truncated = True
                            fetched = fetched[:max_rows]
                        rows = [[_serialize_value(c) for c in r] for r in fetched]
                    else:
                        columns = ["status", "rows_affected"]
                        affected = cur.rowcount if cur.rowcount is not None and cur.rowcount >= 0 else 0
                        rows = [[last_stmt_type, affected]]

                if analysis and analysis.is_mutation and not explicit_rollback:
                    if preview_rollback or mode == "read_only":
                        for tname in target_tables[:4]:
                            snap = _fetch_table_snapshot(cur, workspace_schema, tname, dataset)
                            if snap is not None:
                                pre_rollback_snapshots.append(snap)
                        after_snapshot = pre_rollback_snapshots[0] if pre_rollback_snapshots else None
                        conn.rollback()
                        mutated_database = False
                        status_message = f"Previewed {last_stmt_type} (rolled back automatically — not saved)."
                    else:
                        conn.commit()
                        mutated_database = True
                        # Re-open search_path to capture committed after_snapshot
                        cur.execute(
                            pg_sql.SQL("SET LOCAL search_path TO {}").format(
                                pg_sql.SQL(", ").join(pg_sql.Identifier(s) for s in search_schemas)
                            )
                        )
                        if target_tables:
                            after_snapshot = _fetch_table_snapshot(cur, workspace_schema, target_tables[0], dataset)
                        status_message = f"Practice database updated ({last_stmt_type}). Use Reset Database anytime to restore initial data."
                elif explicit_tx and explicit_rollback:
                    mutated_database = False
                    if target_tables:
                        after_snapshot = _fetch_table_snapshot(cur, workspace_schema, target_tables[0], dataset)
                else:
                    conn.rollback()

            # Load source tables for center canvas (preserve uncommitted preview snapshots if rolled back)
            if pre_rollback_snapshots:
                source_tables.extend(pre_rollback_snapshots)
            else:
                for tname in target_tables[:4]:
                    snap = _fetch_table_snapshot(cur, workspace_schema, tname, dataset)
                    if snap is not None:
                        source_tables.append(snap)
                conn.rollback()

    except psycopg2.Error as exc:
        try:
            conn.rollback()
        except Exception:
            pass
        elapsed_ms = round((time.perf_counter() - start_ts) * 1000, 2)
        err_msg = (exc.pgerror or str(exc)).strip().splitlines()[0]
        return SqlExecuteResponse(
            ok=False,
            dataset=dataset,
            workspace_schema=workspace_schema,
            execution_ms=elapsed_ms,
            statement_type=last_stmt_type,
            error_message=err_msg,
            error_hint=_friendly_pg_hint(getattr(exc, "pgcode", None), err_msg),
            analysis=analysis,
        )
    except Exception as exc:
        try:
            conn.rollback()
        except Exception:
            pass
        elapsed_ms = round((time.perf_counter() - start_ts) * 1000, 2)
        return SqlExecuteResponse(
            ok=False,
            dataset=dataset,
            workspace_schema=workspace_schema,
            execution_ms=elapsed_ms,
            statement_type=last_stmt_type,
            error_message=str(exc),
            analysis=analysis,
        )
    finally:
        conn.close()

    elapsed_ms = round((time.perf_counter() - start_ts) * 1000, 2)
    highlighted_ids, join_links = _compute_highlights_and_joins(source_tables, columns, rows, dataset)

    return SqlExecuteResponse(
        ok=True,
        dataset=dataset,
        workspace_schema=workspace_schema,
        columns=columns,
        rows=rows,
        row_count=len(rows),
        truncated=truncated,
        execution_ms=elapsed_ms,
        statement_type=last_stmt_type,
        mutated_database=mutated_database,
        status_message=status_message,
        analysis=analysis,
        source_tables=source_tables,
        before_snapshot=before_snapshot,
        after_snapshot=after_snapshot,
        explain_plan=explain_plan,
        highlighted_row_ids=highlighted_ids,
        join_links=join_links,
    )
