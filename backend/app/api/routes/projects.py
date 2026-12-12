from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, workspace_key_for_user
from app.api.routes.helpers import evaluate_exercise_sql
from app.core.database import get_db
from app.data.projects_data import PROJECTS_DATA
from app.models.app_models import ProjectCheckpoint, User, utcnow
from app.services.curriculum_service import curriculum_service

router = APIRouter(prefix="/projects", tags=["projects"])


class CheckpointSubmitRequest(BaseModel):
    checkpoint_id: str
    sql: str = Field(..., min_length=1, max_length=20000)


@router.get("")
def list_projects(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    completed_rows = (
        db.query(ProjectCheckpoint)
        .filter(ProjectCheckpoint.user_id == user.id, ProjectCheckpoint.completed == True)  # noqa: E712
        .all()
    )
    by_proj = {}
    for r in completed_rows:
        by_proj.setdefault(r.project_slug, set()).add(r.checkpoint_id)

    return {
        "projects": [
            {
                "slug": p["slug"],
                "number": p["number"],
                "title": p["title"],
                "dataset": p["dataset"],
                "difficulty": p["difficulty"],
                "estimated_minutes": p["estimated_minutes"],
                "summary": p["summary"],
                "tables": p["tables"],
                "skills_practiced": p["skills_practiced"],
                "total_checkpoints": len(p["checkpoints"]),
                "completed_checkpoints": len(by_proj.get(p["slug"], set())),
            }
            for p in PROJECTS_DATA
        ]
    }


@router.get("/{slug}")
def get_project_detail(
    slug: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    proj = curriculum_service.projects_by_slug.get(slug)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")

    completed_rows = (
        db.query(ProjectCheckpoint)
        .filter(ProjectCheckpoint.user_id == user.id, ProjectCheckpoint.project_slug == slug)
        .all()
    )
    completed_map = {r.checkpoint_id: r for r in completed_rows}

    return {
        **proj,
        "checkpoints": [
            {
                **cp,
                "completed": cp["id"] in completed_map and completed_map[cp["id"]].completed,
                "last_sql": completed_map[cp["id"]].submitted_sql if cp["id"] in completed_map else None,
            }
            for cp in proj["checkpoints"]
        ],
    }


@router.post("/{slug}/checkpoint")
def submit_project_checkpoint(
    slug: str,
    payload: CheckpointSubmitRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    proj = curriculum_service.projects_by_slug.get(slug)
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")

    cp = next((c for c in proj["checkpoints"] if c["id"] == payload.checkpoint_id), None)
    if not cp:
        raise HTTPException(status_code=404, detail="Checkpoint not found.")

    res = evaluate_exercise_sql(
        user_sql=payload.sql,
        solution_sql=cp["solution_sql"],
        dataset=proj["dataset"],
        workspace_key=workspace_key_for_user(user),
        order_sensitive=cp.get("order_sensitive", False),
        strict_column_names=False,
    )

    if res["is_correct"]:
        row = (
            db.query(ProjectCheckpoint)
            .filter(
                ProjectCheckpoint.user_id == user.id,
                ProjectCheckpoint.project_slug == slug,
                ProjectCheckpoint.checkpoint_id == cp["id"],
            )
            .first()
        )
        if not row:
            row = ProjectCheckpoint(
                user_id=user.id,
                project_slug=slug,
                checkpoint_id=cp["id"],
                completed=True,
                submitted_sql=payload.sql,
            )
            db.add(row)
        else:
            row.completed = True
            row.submitted_sql = payload.sql
            row.completed_at = utcnow()
        db.commit()

    return {
        "project_slug": slug,
        "checkpoint_id": cp["id"],
        **res,
    }
