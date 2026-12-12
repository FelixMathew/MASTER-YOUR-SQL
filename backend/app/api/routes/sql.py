from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, workspace_key_for_user
from app.core.database import get_db
from app.models.app_models import QueryHistory, User
from app.schemas.sql import SqlExecuteRequest, SqlExecuteResponse, SqlResetRequest, SqlValidateRequest, SqlValidateResponse
from app.services.curriculum_service import curriculum_service
from app.services.schema_manager import DATASET_TABLES, ensure_workspace_schema, inspect_workspace_schema
from app.services.sql_executor import execute_practice_sql
from app.services.sql_guard import validate_sql_query

router = APIRouter(prefix="/sql", tags=["sql"])


@router.post("/execute", response_model=SqlExecuteResponse)
def execute_sql(
    payload: SqlExecuteRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tables_hint = None
    if payload.lesson_id:
        lesson = curriculum_service.get_lesson(payload.lesson_id)
        if lesson:
            tables_hint = lesson.get("tables_used") or None

    res = execute_practice_sql(
        payload.sql,
        workspace_key=workspace_key_for_user(user),
        dataset=payload.dataset,
        mode=payload.mode,
        tables_hint=tables_hint,
        capture_diff=payload.capture_diff,
        preview_rollback=payload.preview_rollback,
    )

    history = QueryHistory(
        user_id=user.id,
        dataset=res.dataset,
        sql_text=payload.sql,
        succeeded=res.ok,
        row_count=res.row_count,
        execution_ms=res.execution_ms,
        error_message=res.error_message,
    )
    db.add(history)
    db.commit()

    return res


@router.post("/validate", response_model=SqlValidateResponse)
def validate_sql(payload: SqlValidateRequest):
    guard = validate_sql_query(payload.sql, mode=payload.mode)
    return SqlValidateResponse(
        valid=guard.valid,
        allowed=guard.allowed,
        statement_types=guard.analysis.statement_types if guard.analysis else [],
        referenced_tables=guard.analysis.referenced_tables if guard.analysis else [],
        is_mutation=guard.analysis.is_mutation if guard.analysis else False,
        reason=guard.reason,
        analysis=guard.analysis,
    )


@router.post("/reset")
def reset_practice_database(
    payload: SqlResetRequest,
    user: User = Depends(get_current_user),
):
    ds = payload.dataset if payload.dataset in DATASET_TABLES else "trail_base"
    schema_name = ensure_workspace_schema(
        workspace_key_for_user(user),
        ds,
        force_reset=True,
    )
    return {
        "ok": True,
        "dataset": ds,
        "workspace_schema": schema_name,
        "message": f"Practice dataset '{ds}' restored to clean initial seed data.",
    }


@router.get("/schema")
def get_schema_metadata(
    dataset: str = Query(default="trail_base"),
    user: User = Depends(get_current_user),
):
    ds = dataset if dataset in DATASET_TABLES else "trail_base"
    return inspect_workspace_schema(workspace_key_for_user(user), ds)
