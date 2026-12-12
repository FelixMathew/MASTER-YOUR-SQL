from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.api.deps import get_current_user, workspace_key_for_user
from app.api.routes.helpers import evaluate_exercise_sql
from app.data.interview_bank import INTERVIEW_QUESTIONS
from app.models.app_models import User
from app.services.curriculum_service import curriculum_service

router = APIRouter(prefix="/interview", tags=["interview"])


class InterviewSubmitRequest(BaseModel):
    question_id: str
    sql: str = Field(..., min_length=1, max_length=20000)


@router.get("")
def list_interview_questions(
    difficulty: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
):
    items = INTERVIEW_QUESTIONS
    if difficulty:
        items = [q for q in items if q["difficulty"].lower() == difficulty.lower()]
    if category:
        items = [q for q in items if q["category"].lower() == category.lower()]
    categories = sorted({q["category"] for q in INTERVIEW_QUESTIONS})
    return {"categories": categories, "questions": items}


@router.post("/submit")
def submit_interview_answer(
    payload: InterviewSubmitRequest,
    user: User = Depends(get_current_user),
):
    q = curriculum_service.interview_by_id.get(payload.question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Interview question not found.")

    res = evaluate_exercise_sql(
        user_sql=payload.sql,
        solution_sql=q["solution_sql"],
        dataset=q["dataset"],
        workspace_key=workspace_key_for_user(user),
        order_sensitive=False,
        strict_column_names=False,
    )
    return {
        "question_id": q["id"],
        "explanation": q["explanation"],
        **res,
    }
