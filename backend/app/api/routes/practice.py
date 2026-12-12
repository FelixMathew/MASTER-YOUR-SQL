from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, workspace_key_for_user
from app.api.routes.helpers import evaluate_exercise_sql
from app.core.database import get_db
from app.data.practice_problems import PRACTICE_PROBLEMS
from app.models.app_models import PracticeSubmission, User
from app.schemas.curriculum import PracticeSubmitRequest, PracticeSubmitResponse
from app.services.curriculum_service import curriculum_service

router = APIRouter(prefix="/practice", tags=["practice"])


@router.get("/problems")
def list_practice_problems(
    difficulty: Optional[str] = Query(default=None),
    topic: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    solved_ids = {
        r.problem_id
        for r in db.query(PracticeSubmission.problem_id)
        .filter(PracticeSubmission.user_id == user.id, PracticeSubmission.is_correct == True)  # noqa: E712
        .all()
    }

    items = PRACTICE_PROBLEMS
    if difficulty:
        items = [p for p in items if p["difficulty"].lower() == difficulty.lower()]
    if topic:
        items = [p for p in items if p["topic"].lower() == topic.lower()]
    if search:
        s = search.lower().strip()
        items = [p for p in items if s in p["title"].lower() or s in p["prompt"].lower() or s in p["topic"].lower()]

    topics = sorted({p["topic"] for p in PRACTICE_PROBLEMS})
    return {
        "total": len(items),
        "topics": topics,
        "solved_problem_ids": sorted(solved_ids),
        "problems": [
            {
                "id": p["id"],
                "slug": p["slug"],
                "title": p["title"],
                "difficulty": p["difficulty"],
                "topic": p["topic"],
                "dataset": p["dataset"],
                "prompt": p["prompt"],
                "tables_used": p["tables_used"],
                "starter_sql": p["starter_sql"],
                "solved": p["id"] in solved_ids,
            }
            for p in items
        ],
    }


@router.get("/problems/{problem_id}")
def get_practice_problem(problem_id: str):
    prob = curriculum_service.practice_by_id.get(problem_id) or next(
        (p for p in PRACTICE_PROBLEMS if p["slug"] == problem_id), None
    )
    if not prob:
        raise HTTPException(status_code=404, detail="Practice problem not found.")
    return prob


@router.post("/submit", response_model=PracticeSubmitResponse)
def submit_practice_solution(
    payload: PracticeSubmitRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prob = curriculum_service.practice_by_id.get(payload.problem_id)
    if not prob:
        raise HTTPException(status_code=404, detail="Practice problem not found.")

    res = evaluate_exercise_sql(
        user_sql=payload.sql,
        solution_sql=prob["solution_sql"],
        dataset=prob["dataset"],
        workspace_key=workspace_key_for_user(user),
        order_sensitive=prob.get("order_sensitive", False),
        strict_column_names=prob.get("strict_columns", False),
    )

    # Hidden check 1: execution succeeded cleanly; Hidden check 2: column/row semantics matched
    hidden_total = 2
    hidden_passed = (1 if not res.get("error_message") else 0) + (1 if res["is_correct"] else 0)

    sub = PracticeSubmission(
        user_id=user.id,
        problem_id=prob["id"],
        topic=prob["topic"],
        difficulty=prob["difficulty"],
        submitted_sql=payload.sql,
        is_correct=res["is_correct"],
        execution_ms=res["execution_ms"],
        feedback=res["feedback"],
    )
    db.add(sub)
    db.commit()

    return PracticeSubmitResponse(
        is_correct=res["is_correct"],
        feedback=res["feedback"],
        execution_ms=res["execution_ms"],
        user_columns=res["user_columns"],
        user_rows=res["user_rows"],
        expected_columns=res["expected_columns"],
        expected_rows=res["expected_rows"],
        hidden_checks_passed=hidden_passed,
        hidden_checks_total=hidden_total,
        explanation=prob["explanation"] if res["is_correct"] else None,
        error_message=res.get("error_message"),
    )


@router.get("/submissions")
def get_practice_submissions(
    problem_id: Optional[str] = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(PracticeSubmission).filter(PracticeSubmission.user_id == user.id)
    if problem_id:
        q = q.filter(PracticeSubmission.problem_id == problem_id)
    rows = q.order_by(PracticeSubmission.created_at.desc()).limit(50).all()
    return {
        "submissions": [
            {
                "id": r.id,
                "problem_id": r.problem_id,
                "topic": r.topic,
                "difficulty": r.difficulty,
                "submitted_sql": r.submitted_sql,
                "is_correct": r.is_correct,
                "execution_ms": r.execution_ms,
                "feedback": r.feedback,
                "created_at": r.created_at,
            }
            for r in rows
        ]
    }
