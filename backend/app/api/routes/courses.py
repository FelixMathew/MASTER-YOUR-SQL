from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, workspace_key_for_user
from app.api.routes.helpers import evaluate_exercise_sql
from app.core.database import get_db
from app.models.app_models import LessonProgress, User, utcnow
from app.services.curriculum_service import curriculum_service

router = APIRouter(tags=["curriculum"])


class CheckTryItRequest(BaseModel):
    sql: str = Field(..., min_length=1, max_length=20000)


@router.get("/courses")
def list_courses():
    return {
        "course_title": "SQL Mastery Lab: Absolute Beginner to Database Architect",
        "total_modules": len(curriculum_service.modules),
        "total_lessons": len(curriculum_service.lessons),
        "modules": curriculum_service.modules,
    }


@router.get("/lessons")
def list_lessons(
    module_id: Optional[str] = Query(default=None),
    difficulty: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
):
    items = curriculum_service.lessons
    if module_id:
        items = [l for l in items if l["module_id"] == module_id]
    if difficulty:
        items = [l for l in items if l["difficulty"].lower() == difficulty.lower()]
    if search:
        s = search.lower().strip()
        items = [
            l for l in items
            if s in l["title"].lower() or s in l["learning_objective"].lower() or s in l["sql_query"].lower()
        ]
    return {
        "total": len(items),
        "lessons": [
            {
                "id": l["id"],
                "slug": l["slug"],
                "module_id": l["module_id"],
                "module_title": l["module_title"],
                "module_order": l["module_order"],
                "order": l["order"],
                "title": l["title"],
                "difficulty": l["difficulty"],
                "estimated_minutes": l["estimated_minutes"],
                "dataset": l["dataset"],
                "learning_objective": l["learning_objective"],
            }
            for l in items
        ],
    }


@router.get("/lessons/{lesson_id}")
def get_lesson_detail(lesson_id: str):
    lesson = curriculum_service.get_lesson(lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail=f"Lesson '{lesson_id}' not found.")
    return lesson


@router.get("/lessons/{lesson_id}/steps")
def get_lesson_steps(lesson_id: str):
    lesson = curriculum_service.get_lesson(lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail=f"Lesson '{lesson_id}' not found.")
    return {"lesson_id": lesson["id"], "steps": lesson["steps"]}


@router.post("/lessons/{lesson_id}/check-try-it")
def check_lesson_try_it(
    lesson_id: str,
    payload: CheckTryItRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lesson = curriculum_service.get_lesson(lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail=f"Lesson '{lesson_id}' not found.")

    eval_result = evaluate_exercise_sql(
        user_sql=payload.sql,
        solution_sql=lesson["try_it_solution_sql"],
        dataset=lesson["dataset"],
        workspace_key=workspace_key_for_user(user),
        order_sensitive=lesson.get("try_it_order_sensitive", False),
        strict_column_names=lesson.get("try_it_strict_columns", False),
    )

    prog = (
        db.query(LessonProgress)
        .filter(LessonProgress.user_id == user.id, LessonProgress.lesson_id == lesson["id"])
        .first()
    )
    if not prog:
        prog = LessonProgress(user_id=user.id, lesson_id=lesson["id"], status="in_progress")
        db.add(prog)

    prog.last_query = payload.sql
    if eval_result["is_correct"]:
        prog.try_it_passed = True
        if prog.status != "completed":
            prog.status = "in_progress"
    prog.updated_at = utcnow()
    db.commit()

    return {
        "lesson_id": lesson["id"],
        **eval_result,
    }
