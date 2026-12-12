from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.app_models import QueryHistory, SavedQuery, User
from app.schemas.user import SavedQueryCreate

router = APIRouter(tags=["saved_queries"])


@router.get("/saved-queries")
def list_saved_queries(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(SavedQuery)
        .filter(SavedQuery.user_id == user.id)
        .order_by(SavedQuery.updated_at.desc())
        .all()
    )
    return {
        "queries": [
            {
                "id": r.id,
                "title": r.title,
                "dataset": r.dataset,
                "sql_text": r.sql_text,
                "notes": r.notes,
                "tags": r.tags or [],
                "created_at": r.created_at,
                "updated_at": r.updated_at,
            }
            for r in rows
        ]
    }


@router.post("/saved-queries")
def save_query(
    payload: SavedQueryCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = SavedQuery(
        user_id=user.id,
        title=payload.title.strip(),
        dataset=payload.dataset,
        sql_text=payload.sql_text,
        notes=payload.notes,
        tags=payload.tags,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return {
        "id": item.id,
        "title": item.title,
        "dataset": item.dataset,
        "sql_text": item.sql_text,
        "notes": item.notes,
        "tags": item.tags or [],
        "created_at": item.created_at,
        "updated_at": item.updated_at,
    }


@router.delete("/saved-queries/{query_id}")
def delete_saved_query(
    query_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(SavedQuery)
        .filter(SavedQuery.id == query_id, SavedQuery.user_id == user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Saved query not found.")
    db.delete(item)
    db.commit()
    return {"ok": True}


@router.get("/query-history")
def list_query_history(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(QueryHistory)
        .filter(QueryHistory.user_id == user.id)
        .order_by(QueryHistory.created_at.desc())
        .limit(40)
        .all()
    )
    return {
        "history": [
            {
                "id": r.id,
                "dataset": r.dataset,
                "sql_text": r.sql_text,
                "succeeded": r.succeeded,
                "row_count": r.row_count,
                "execution_ms": r.execution_ms,
                "error_message": r.error_message,
                "created_at": r.created_at,
            }
            for r in rows
        ]
    }
