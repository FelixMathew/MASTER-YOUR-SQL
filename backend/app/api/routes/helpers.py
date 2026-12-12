from typing import Any, Dict

from app.services.result_validator import compare_query_results
from app.services.schema_manager import ensure_workspace_schema
from app.services.sql_executor import execute_practice_sql


def evaluate_exercise_sql(
    *,
    user_sql: str,
    solution_sql: str,
    dataset: str,
    workspace_key: str,
    order_sensitive: bool = False,
    strict_column_names: bool = False,
) -> Dict[str, Any]:
    """
    Execute both user SQL and canonical solution SQL against clean PostgreSQL
    evaluation schemas with automatic transactional rollback (`preview_rollback=True`),
    so grading stays 100% deterministic and never pollutes or depends on leftover edits.
    """
    eval_key = "canonical_eval"
    ensure_workspace_schema(eval_key, dataset, force_reset=False)

    user_res = execute_practice_sql(
        user_sql,
        workspace_key=eval_key,
        dataset=dataset,
        mode="sandbox_write",
        preview_rollback=True,
    )
    if not user_res.ok:
        return {
            "is_correct": False,
            "feedback": user_res.error_hint or user_res.error_message or "Query execution error.",
            "execution_ms": user_res.execution_ms,
            "user_columns": [],
            "user_rows": [],
            "expected_columns": [],
            "expected_rows": [],
            "error_message": user_res.error_message,
        }

    expected_res = execute_practice_sql(
        solution_sql,
        workspace_key=eval_key,
        dataset=dataset,
        mode="sandbox_write",
        preview_rollback=True,
    )

    if not expected_res.ok:
        return {
            "is_correct": False,
            "feedback": f"Reference evaluation failed: {expected_res.error_message}",
            "execution_ms": user_res.execution_ms,
            "user_columns": user_res.columns,
            "user_rows": user_res.rows,
            "expected_columns": [],
            "expected_rows": [],
            "error_message": expected_res.error_message,
        }

    cmp = compare_query_results(
        user_res.columns,
        user_res.rows,
        expected_res.columns,
        expected_res.rows,
        order_sensitive=order_sensitive,
        strict_column_names=strict_column_names,
    )

    return {
        "is_correct": cmp["is_correct"],
        "feedback": cmp["feedback"],
        "reason": cmp["reason"],
        "execution_ms": user_res.execution_ms,
        "user_columns": user_res.columns,
        "user_rows": user_res.rows,
        "expected_columns": expected_res.columns,
        "expected_rows": expected_res.rows,
        "error_message": None,
    }
