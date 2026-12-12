import re
from dataclasses import dataclass, field
from typing import Any, List, Optional, Set, Tuple

import sqlglot
from sqlglot import exp
import sqlparse

from app.schemas.sql import SqlAnalysisMetadata

BLOCKED_SCHEMAS: Set[str] = {
    "pg_catalog",
    "pg_toast",
    "sql_mastery_app",
    "pg_internal",
}

BLOCKED_TABLES: Set[str] = {
    "pg_shadow",
    "pg_authid",
    "pg_auth_members",
    "pg_roles",
    "pg_user",
    "pg_stat_activity",
    "pg_settings",
    "pg_hba_file_rules",
    "pg_file_settings",
    "pg_stat_replication",
    "pg_config",
    "pg_shmem_allocations",
    "users",
    "lesson_progress",
    "practice_submissions",
    "quiz_attempts",
}

BLOCKED_FUNCTIONS: Set[str] = {
    "pg_read_file",
    "pg_read_binary_file",
    "pg_ls_dir",
    "pg_ls_logdir",
    "pg_ls_waldir",
    "pg_ls_tmpdir",
    "pg_stat_file",
    "pg_sleep",
    "pg_sleep_for",
    "pg_sleep_until",
    "lo_import",
    "lo_export",
    "lo_get",
    "lo_put",
    "lo_from_bytea",
    "lo_create",
    "lo_unlink",
    "dblink",
    "dblink_connect",
    "dblink_connect_u",
    "dblink_disconnect",
    "dblink_exec",
    "dblink_send_query",
    "dblink_open",
    "pg_terminate_backend",
    "pg_cancel_backend",
    "pg_reload_conf",
    "pg_rotate_logfile",
    "pg_switch_wal",
    "pg_execute_server_program",
    "query_to_xml",
    "query_to_xml_and_xmlschema",
    "current_setting",
    "set_config",
    "brin_summarize_new_values",
    "pg_export_snapshot",
    "txid_current_snapshot",
}

DANGEROUS_COMMAND_PREFIXES: Tuple[str, ...] = (
    "COPY",
    "DO",
    "CALL",
    "LOAD",
    "GRANT",
    "REVOKE",
    "VACUUM",
    "ANALYZE",
    "CLUSTER",
    "REINDEX",
    "LISTEN",
    "NOTIFY",
    "UNLISTEN",
    "PREPARE",
    "EXECUTE",
    "DEALLOCATE",
    "DISCARD",
    "SECURITY",
    "ALTER SYSTEM",
    "ALTER DATABASE",
    "ALTER ROLE",
    "ALTER USER",
    "CREATE EXTENSION",
    "CREATE FUNCTION",
    "CREATE OR REPLACE FUNCTION",
    "CREATE PROCEDURE",
    "CREATE TRIGGER",
    "CREATE EVENT TRIGGER",
    "CREATE SERVER",
    "CREATE FOREIGN",
    "CREATE ROLE",
    "CREATE USER",
    "CREATE DATABASE",
    "DROP DATABASE",
    "DROP SCHEMA",
    "DROP ROLE",
    "DROP USER",
    "SET ROLE",
    "SET SESSION",
    "RESET ROLE",
)

ALLOWED_READ_AST_TYPES = (
    exp.Select,
    exp.Union,
    exp.Intersect,
    exp.Except,
    exp.Subquery,
)

ALLOWED_WRITE_AST_TYPES = ALLOWED_READ_AST_TYPES + (
    exp.Insert,
    exp.Update,
    exp.Delete,
    exp.Create,
    exp.Drop,
    exp.Alter,
    exp.Transaction,
    exp.Commit,
    exp.Rollback,
)

ALLOWED_DDL_KINDS = {"TABLE", "INDEX", "VIEW", "TEMPORARY TABLE"}


@dataclass
class GuardValidationResult:
    valid: bool
    allowed: bool
    reason: Optional[str] = None
    statements: List[str] = field(default_factory=list)
    analysis: Optional[SqlAnalysisMetadata] = None
    is_explain: bool = False
    explain_analyze: bool = False
    inner_explain_sql: Optional[str] = None


def _split_statements(sql: str) -> List[str]:
    no_comments = sqlparse.format(sql, strip_comments=True)
    parsed = [stmt.strip().rstrip(";").strip() for stmt in sqlparse.split(no_comments) if stmt and stmt.strip()]
    return [stmt for stmt in parsed if stmt]


def _unwrap_explain(stmt: str) -> Tuple[bool, bool, str]:
    """
    Detect PostgreSQL EXPLAIN / EXPLAIN ANALYZE / EXPLAIN (...) <query>.
    Returns (is_explain, has_analyze, inner_sql).
    """
    match = re.match(
        r"^\s*EXPLAIN\s*(?:\(([^)]*)\)|((?:\s+(?:ANALYZE|VERBOSE|COSTS|SETTINGS|BUFFERS|WAL|TIMING|SUMMARY|MEMORY))+))?\s+(.*)$",
        stmt,
        flags=re.IGNORECASE | re.DOTALL,
    )
    if not match:
        return False, False, stmt
    opts_paren = (match.group(1) or "").upper()
    opts_legacy = (match.group(2) or "").upper()
    inner = (match.group(3) or "").strip()
    has_analyze = "ANALYZE" in opts_paren or "ANALYZE" in opts_legacy
    return True, has_analyze, inner


def _is_safe_transaction_control(stmt: str) -> Optional[str]:
    norm = re.sub(r"\s+", " ", stmt.strip()).upper()
    if norm in ("BEGIN", "BEGIN WORK", "BEGIN TRANSACTION", "START TRANSACTION"):
        return "BEGIN"
    if norm in ("COMMIT", "COMMIT WORK", "COMMIT TRANSACTION", "END", "END WORK"):
        return "COMMIT"
    if norm in ("ROLLBACK", "ROLLBACK WORK", "ROLLBACK TRANSACTION"):
        return "ROLLBACK"
    if re.match(r"^SAVEPOINT\s+[A-Z_][A-Z0-9_]*$", norm):
        return "SAVEPOINT"
    if re.match(r"^ROLLBACK\s+TO\s+(?:SAVEPOINT\s+)?[A-Z_][A-Z0-9_]*$", norm):
        return "ROLLBACK_TO"
    if re.match(r"^RELEASE\s+(?:SAVEPOINT\s+)?[A-Z_][A-Z0-9_]*$", norm):
        return "RELEASE_SAVEPOINT"
    return None


def _check_ast_security(tree: exp.Expression, mode: str) -> Optional[str]:
    # Validate root expression type
    if isinstance(tree, exp.Command):
        cmd_name = (tree.name or "").upper()
        return f"Statement '{cmd_name}' is not permitted in the learning sandbox."

    if mode == "read_only":
        if not isinstance(tree, ALLOWED_READ_AST_TYPES):
            return f"Only SELECT queries are allowed in read-only mode (got {type(tree).__name__})."
    else:
        if not isinstance(tree, ALLOWED_WRITE_AST_TYPES):
            return f"Statement type '{type(tree).__name__}' is not allowed in the learning sandbox."

    # Restrict DDL kinds carefully (e.g. CREATE TABLE / INDEX / VIEW only)
    if isinstance(tree, exp.Create):
        kind = (tree.args.get("kind") or "").upper()
        if kind not in ALLOWED_DDL_KINDS:
            return f"CREATE {kind or 'OBJECT'} is not permitted; only TABLE, INDEX, and VIEW are allowed in the practice schema."
    if isinstance(tree, exp.Drop):
        kind = (tree.args.get("kind") or "").upper()
        if kind not in {"TABLE", "INDEX", "VIEW"}:
            return f"DROP {kind or 'OBJECT'} is not permitted; only TABLE, INDEX, and VIEW may be dropped in your practice workspace."
    if isinstance(tree, exp.Alter):
        kind = (tree.args.get("kind") or "").upper()
        if kind != "TABLE":
            return f"ALTER {kind or 'OBJECT'} is not permitted; only ALTER TABLE is allowed in your practice workspace."

    # Walk every node in AST
    for node in tree.walk():
        if isinstance(node, exp.Table):
            schema_name = (node.db or "").lower().strip('"')
            table_name = (node.name or "").lower().strip('"')
            if schema_name in BLOCKED_SCHEMAS or schema_name.startswith("pg_"):
                return f"Access to system/application schema '{schema_name}' is restricted."
            if table_name in BLOCKED_TABLES or table_name.startswith("pg_"):
                return f"Access to protected table '{table_name}' is restricted."
            # Prevent cross-database references
            catalog_name = (node.catalog or "").lower().strip('"')
            if catalog_name and catalog_name not in ("sql_mastery_practice",):
                return f"Cross-database reference '{catalog_name}' is not permitted."

        if isinstance(node, (exp.Func, exp.Anonymous)):
            func_name = ""
            if isinstance(node, exp.Anonymous):
                func_name = (node.name or "").lower()
            else:
                func_name = (node.sql_name() or "").lower()
            if func_name in BLOCKED_FUNCTIONS or func_name.startswith(("pg_ls_", "pg_read_", "lo_", "dblink")):
                return f"Function '{func_name}()' is restricted for sandbox safety."

        if hasattr(exp, "Copy") and isinstance(node, exp.Copy):
            return "COPY statements are not permitted in the learning sandbox."

    return None


def _analyze_ast(trees: List[exp.Expression], is_explain: bool = False) -> SqlAnalysisMetadata:
    stmt_types: List[str] = []
    tables: List[str] = []
    selected_cols: List[str] = []
    join_types: List[str] = []

    has_where = False
    has_join = False
    has_group_by = False
    has_having = False
    has_window = False
    has_cte = False
    has_subquery = False
    has_order_by = False
    has_limit = False
    is_mutation = False
    is_ddl = False

    for tree in trees:
        if isinstance(tree, exp.Select):
            stmt_types.append("SELECT")
        elif isinstance(tree, (exp.Union, exp.Intersect, exp.Except)):
            stmt_types.append(type(tree).__name__.upper())
        elif isinstance(tree, exp.Insert):
            stmt_types.append("INSERT")
            is_mutation = True
        elif isinstance(tree, exp.Update):
            stmt_types.append("UPDATE")
            is_mutation = True
        elif isinstance(tree, exp.Delete):
            stmt_types.append("DELETE")
            is_mutation = True
        elif isinstance(tree, (exp.Create, exp.Alter, exp.Drop)):
            stmt_types.append(type(tree).__name__.upper())
            is_ddl = True
            is_mutation = True
        else:
            stmt_types.append(type(tree).__name__.upper())

        cte_names: Set[str] = set()
        for cte in tree.find_all(exp.CTE):
            has_cte = True
            if cte.alias_or_name:
                cte_names.add(cte.alias_or_name.lower())

        for tbl in tree.find_all(exp.Table):
            tname = tbl.name
            if tname and tname.lower() not in cte_names:
                qualified = f"{tbl.db}.{tname}" if tbl.db else tname
                if qualified not in tables:
                    tables.append(qualified)

        if isinstance(tree, exp.Select):
            for proj in tree.expressions:
                selected_cols.append(proj.sql(dialect="postgres"))

        if tree.find(exp.Where) is not None:
            has_where = True
        for join in tree.find_all(exp.Join):
            has_join = True
            side = (join.args.get("side") or "").upper()
            kind = (join.args.get("kind") or "").upper()
            jlabel = " ".join(p for p in [side, kind, "JOIN"] if p)
            if jlabel not in join_types:
                join_types.append(jlabel)
        if tree.find(exp.Group) is not None:
            has_group_by = True
        if tree.find(exp.Having) is not None:
            has_having = True
        if tree.find(exp.Window) is not None:
            has_window = True
        if tree.find(exp.Order) is not None:
            has_order_by = True
        if tree.find(exp.Limit) is not None:
            has_limit = True
        for sub in tree.find_all(exp.Subquery):
            has_subquery = True

    # Build logical execution order badges for beginners
    exec_order: List[str] = []
    if is_explain:
        exec_order.append("EXPLAIN PLAN")
    if has_cte:
        exec_order.append("WITH (CTE)")
    if tables:
        exec_order.append("FROM")
    if has_join:
        exec_order.append("JOIN")
    if has_where:
        exec_order.append("WHERE")
    if has_group_by:
        exec_order.append("GROUP BY")
    if has_having:
        exec_order.append("HAVING")
    if has_window:
        exec_order.append("OVER (WINDOW)")
    if "SELECT" in stmt_types or any(t in ("UNION", "INTERSECT", "EXCEPT") for t in stmt_types):
        exec_order.append("SELECT")
    if has_order_by:
        exec_order.append("ORDER BY")
    if has_limit:
        exec_order.append("LIMIT")
    if is_mutation and not exec_order:
        exec_order.extend(stmt_types)
    elif is_mutation:
        exec_order = stmt_types + exec_order

    if is_explain:
        strategy = "explain_plan"
    elif is_mutation and not is_ddl:
        strategy = "mutation_diff"
    elif has_window:
        strategy = "window_partition"
    elif has_join:
        strategy = "join_graph"
    elif has_group_by:
        strategy = "group_aggregate"
    elif has_cte or has_subquery:
        strategy = "cte_pipeline"
    elif has_where:
        strategy = "filter_scan"
    else:
        strategy = "table_projection"

    return SqlAnalysisMetadata(
        statement_types=stmt_types,
        referenced_tables=tables,
        selected_columns=selected_cols[:20],
        execution_order=exec_order,
        has_where=has_where,
        has_join=has_join,
        join_types=join_types,
        has_group_by=has_group_by,
        has_having=has_having,
        has_window=has_window,
        has_cte=has_cte,
        has_subquery=has_subquery,
        has_order_by=has_order_by,
        has_limit=has_limit,
        is_mutation=is_mutation,
        is_ddl=is_ddl,
        visual_strategy=strategy,
    )


def validate_sql_query(sql: str, mode: str = "sandbox_write") -> GuardValidationResult:
    """
    Parse and validate user SQL with PostgreSQL-aware AST checks (sqlglot + sqlparse).
    """
    statements = _split_statements(sql)
    if not statements:
        return GuardValidationResult(
            valid=False,
            allowed=False,
            reason="Query is empty. Write a SQL statement such as SELECT * FROM gear_catalog;",
        )

    if len(statements) > 20:
        return GuardValidationResult(
            valid=False,
            allowed=False,
            reason="Too many statements in a single request (maximum 20).",
        )

    if mode == "read_only" and len(statements) > 1:
        return GuardValidationResult(
            valid=False,
            allowed=False,
            reason="Multiple statements are not permitted in read-only mode.",
        )

    parsed_trees: List[exp.Expression] = []
    is_explain = False
    explain_analyze = False
    inner_explain_sql: Optional[str] = None

    for stmt in statements:
        upper_norm = re.sub(r"\s+", " ", stmt.strip()).upper()
        for prefix in DANGEROUS_COMMAND_PREFIXES:
            if upper_norm == prefix or upper_norm.startswith(prefix + " "):
                return GuardValidationResult(
                    valid=True,
                    allowed=False,
                    reason=f"Administrative or server command '{prefix}' is disabled in the learner sandbox.",
                    statements=statements,
                )

        # Handle EXPLAIN cleanly by unwrapping and validating inner SQL
        stmt_is_explain, stmt_has_analyze, unwrapped = _unwrap_explain(stmt)
        if stmt_is_explain:
            is_explain = True
            explain_analyze = stmt_has_analyze
            inner_explain_sql = unwrapped
            stmt_to_parse = unwrapped
        else:
            tx_kind = _is_safe_transaction_control(stmt)
            if tx_kind:
                if mode == "read_only":
                    return GuardValidationResult(
                        valid=True,
                        allowed=False,
                        reason="Transaction control statements require sandbox write mode.",
                        statements=statements,
                    )
                parsed_trees.append(exp.Commit() if tx_kind == "COMMIT" else exp.Rollback())
                continue
            stmt_to_parse = stmt

        try:
            trees = sqlglot.parse(stmt_to_parse, read="postgres")
        except sqlglot.errors.ParseError as exc:
            # Let clearly non-dangerous syntax errors pass with valid=False so user sees exact syntax hint,
            # or allow single-statement PostgreSQL error reporting if safe.
            return GuardValidationResult(
                valid=False,
                allowed=False,
                reason=f"SQL syntax issue: {exc}",
                statements=statements,
            )

        if not trees or any(t is None for t in trees):
            return GuardValidationResult(
                valid=False,
                allowed=False,
                reason="Unable to parse SQL statement.",
                statements=statements,
            )

        for tree in trees:
            security_err = _check_ast_security(tree, "read_only" if mode == "read_only" else "sandbox_write")
            if security_err:
                return GuardValidationResult(
                    valid=True,
                    allowed=False,
                    reason=security_err,
                    statements=statements,
                )
            parsed_trees.append(tree)

    analysis = _analyze_ast(parsed_trees, is_explain=is_explain)
    return GuardValidationResult(
        valid=True,
        allowed=True,
        statements=statements,
        analysis=analysis,
        is_explain=is_explain,
        explain_analyze=explain_analyze,
        inner_explain_sql=inner_explain_sql,
    )
