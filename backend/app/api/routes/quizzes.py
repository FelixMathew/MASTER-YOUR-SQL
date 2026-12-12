from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, workspace_key_for_user
from app.api.routes.helpers import evaluate_exercise_sql
from app.core.database import get_db
from app.data.quizzes import QUIZZES
from app.models.app_models import QuizAttempt, User
from app.schemas.curriculum import QuizSubmitRequest
from app.services.curriculum_service import curriculum_service

router = APIRouter(prefix="/quizzes", tags=["quizzes"])


@router.get("")
def list_quizzes(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    attempts = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.user_id == user.id)
        .order_by(QuizAttempt.created_at.desc())
        .all()
    )
    best_by_quiz: Dict[str, float] = {}
    for a in attempts:
        best_by_quiz[a.quiz_id] = max(best_by_quiz.get(a.quiz_id, 0.0), a.accuracy_pct)

    return {
        "quizzes": [
            {
                "id": q["id"],
                "title": q["title"],
                "topic": q["topic"],
                "difficulty": q["difficulty"],
                "is_timed": q.get("is_timed", False),
                "time_limit_seconds": q.get("time_limit_seconds"),
                "question_count": len(q["questions"]),
                "best_score_pct": best_by_quiz.get(q["id"]),
            }
            for q in QUIZZES
        ]
    }


@router.get("/attempts/history")
def list_quiz_attempts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    attempts = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.user_id == user.id)
        .order_by(QuizAttempt.created_at.desc())
        .limit(30)
        .all()
    )
    return {
        "attempts": [
            {
                "id": a.id,
                "quiz_id": a.quiz_id,
                "topic": a.topic,
                "score": a.score,
                "max_score": a.max_score,
                "accuracy_pct": a.accuracy_pct,
                "duration_seconds": a.duration_seconds,
                "created_at": a.created_at,
            }
            for a in attempts
        ]
    }


@router.get("/{quiz_id}")
def get_quiz(quiz_id: str):
    quiz = curriculum_service.quizzes_by_id.get(quiz_id)
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found.")
    # Return questions safely without spoiling correct answers upfront on write/mcq,
    # keeping tokens for drag_order and pairs options for er_match.
    sanitized_questions: List[Dict[str, Any]] = []
    for q in quiz["questions"]:
        item = {
            "id": q["id"],
            "question_type": q["question_type"],
            "prompt": q["prompt"],
            "concept": q["concept"],
            "related_lesson_id": q.get("related_lesson_id"),
        }
        if q["question_type"] in ("mcq", "output_predict", "find_error"):
            item["options"] = q["options"]
        elif q["question_type"] == "drag_order":
            item["tokens"] = q["tokens"]
        elif q["question_type"] == "er_match":
            item["left_items"] = [p["left"] for p in q["pairs"]]
            item["right_items"] = sorted([p["right"] for p in q["pairs"]])
        elif q["question_type"] == "write_query":
            item["dataset"] = q["dataset"]
            item["starter_sql"] = q["starter_sql"]
        sanitized_questions.append(item)

    return {
        "id": quiz["id"],
        "title": quiz["title"],
        "topic": quiz["topic"],
        "difficulty": quiz["difficulty"],
        "is_timed": quiz.get("is_timed", False),
        "time_limit_seconds": quiz.get("time_limit_seconds"),
        "questions": sanitized_questions,
    }


@router.post("/{quiz_id}/submit")
def submit_quiz(
    quiz_id: str,
    payload: QuizSubmitRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    quiz = curriculum_service.quizzes_by_id.get(quiz_id)
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    score = 0
    max_score = len(quiz["questions"])
    details: List[Dict[str, Any]] = []
    weak_concepts: List[str] = []
    recommended_lessons: List[str] = []

    for q in quiz["questions"]:
        qid = q["id"]
        user_ans = payload.answers.get(qid)
        qtype = q["question_type"]
        is_right = False
        extra_feedback = ""

        if qtype in ("mcq", "output_predict", "find_error"):
            is_right = user_ans == q["correct_index"]
        elif qtype == "drag_order":
            is_right = isinstance(user_ans, list) and user_ans == q["correct_order"]
        elif qtype == "er_match":
            expected_map = {p["left"]: p["right"] for p in q["pairs"]}
            is_right = isinstance(user_ans, dict) and all(
                user_ans.get(k) == v for k, v in expected_map.items()
            )
        elif qtype == "write_query":
            if isinstance(user_ans, str) and user_ans.strip():
                ev = evaluate_exercise_sql(
                    user_sql=user_ans,
                    solution_sql=q["solution_sql"],
                    dataset=q["dataset"],
                    workspace_key=workspace_key_for_user(user),
                    order_sensitive=q.get("order_sensitive", False),
                )
                is_right = ev["is_correct"]
                extra_feedback = ev["feedback"]

        if is_right:
            score += 1
        else:
            weak_concepts.append(q["concept"])
            if q.get("related_lesson_id"):
                recommended_lessons.append(q["related_lesson_id"])

        details.append(
            {
                "question_id": qid,
                "is_correct": is_right,
                "concept": q["concept"],
                "explanation": extra_feedback or q["explanation"],
                "related_lesson_id": q.get("related_lesson_id"),
            }
        )

    accuracy_pct = round((score / max_score) * 100, 1) if max_score else 0.0
    attempt = QuizAttempt(
        user_id=user.id,
        quiz_id=quiz["id"],
        topic=quiz["topic"],
        score=score,
        max_score=max_score,
        accuracy_pct=accuracy_pct,
        duration_seconds=max(0, payload.duration_seconds),
        answers_json=details,
    )
    db.add(attempt)
    db.commit()

    return {
        "quiz_id": quiz["id"],
        "score": score,
        "max_score": max_score,
        "accuracy_pct": accuracy_pct,
        "weak_topics": sorted(set(weak_concepts)),
        "recommended_lessons": list(dict.fromkeys(recommended_lessons)),
        "results": details,
    }
