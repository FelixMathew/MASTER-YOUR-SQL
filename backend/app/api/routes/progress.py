from collections import defaultdict
from datetime import date, timedelta
from typing import Any, Dict, List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.app_models import (
    LessonProgress,
    PracticeSubmission,
    ProjectCheckpoint,
    QueryHistory,
    QuizAttempt,
    User,
    utcnow,
)
from app.schemas.user import ProgressUpdateRequest
from app.services.curriculum_service import curriculum_service

router = APIRouter(prefix="/progress", tags=["progress"])


def _compute_streak_days(activity_dates: List[date]) -> int:
    if not activity_dates:
        return 0
    unique_days = sorted(set(activity_dates), reverse=True)
    today = utcnow().date()
    if unique_days[0] < today - timedelta(days=1):
        return 0
    streak = 1
    for i in range(len(unique_days) - 1):
        if unique_days[i] - timedelta(days=1) == unique_days[i + 1]:
            streak += 1
        else:
            break
    return streak


@router.get("")
def get_progress_dashboard(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lessons = curriculum_service.lessons
    total_lessons = len(lessons)

    prog_rows = db.query(LessonProgress).filter(LessonProgress.user_id == user.id).all()
    prog_by_id = {p.lesson_id: p for p in prog_rows}

    completed_ids = [p.lesson_id for p in prog_rows if p.status == "completed"]
    completed_set = set(completed_ids)
    bookmarked_ids = [p.lesson_id for p in prog_rows if p.bookmarked]
    time_spent_seconds = sum(p.time_spent_seconds for p in prog_rows)

    # Determine recommended next lesson / resume target
    in_progress = sorted(
        [p for p in prog_rows if p.status == "in_progress"],
        key=lambda x: x.updated_at,
        reverse=True,
    )
    if in_progress and curriculum_service.get_lesson(in_progress[0].lesson_id):
        resume_lesson = curriculum_service.get_lesson(in_progress[0].lesson_id)
    else:
        resume_lesson = next((l for l in lessons if l["id"] not in completed_set), lessons[0])

    # Practice stats
    practice_subs = (
        db.query(PracticeSubmission)
        .filter(PracticeSubmission.user_id == user.id)
        .order_by(PracticeSubmission.created_at.desc())
        .all()
    )
    solved_problem_ids = sorted({s.problem_id for s in practice_subs if s.is_correct})
    total_practice_attempts = len(practice_subs)
    correct_practice_attempts = sum(1 for s in practice_subs if s.is_correct)
    accuracy_pct = (
        round((correct_practice_attempts / total_practice_attempts) * 100, 1)
        if total_practice_attempts > 0
        else 0.0
    )

    # Topic breakdown from real practice + quiz records
    topic_stats: Dict[str, Dict[str, int]] = defaultdict(lambda: {"attempts": 0, "correct": 0})
    for s in practice_subs:
        topic_stats[s.topic]["attempts"] += 1
        if s.is_correct:
            topic_stats[s.topic]["correct"] += 1

    quiz_attempts = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.user_id == user.id)
        .order_by(QuizAttempt.created_at.desc())
        .all()
    )
    for qa in quiz_attempts:
        topic_stats[qa.topic]["attempts"] += qa.max_score
        topic_stats[qa.topic]["correct"] += qa.score

    topic_breakdown = []
    for topic, counts in sorted(topic_stats.items()):
        acc = round((counts["correct"] / counts["attempts"]) * 100, 1) if counts["attempts"] else 0.0
        topic_breakdown.append(
            {
                "topic": topic,
                "attempts": counts["attempts"],
                "correct": counts["correct"],
                "accuracy_pct": acc,
            }
        )

    weakest_topics = sorted(
        [t for t in topic_breakdown if t["attempts"] > 0],
        key=lambda x: x["accuracy_pct"],
    )[:3]

    quiz_avg_pct = (
        round(sum(q.accuracy_pct for q in quiz_attempts) / len(quiz_attempts), 1)
        if quiz_attempts
        else 0.0
    )

    # Query history + active dates for real streak
    recent_queries = (
        db.query(QueryHistory)
        .filter(QueryHistory.user_id == user.id)
        .order_by(QueryHistory.created_at.desc())
        .limit(10)
        .all()
    )
    activity_dates: List[date] = []
    for p in prog_rows:
        if p.updated_at:
            activity_dates.append(p.updated_at.date())
    for s in practice_subs:
        activity_dates.append(s.created_at.date())
    for q in quiz_attempts:
        activity_dates.append(q.created_at.date())
    for h in recent_queries:
        activity_dates.append(h.created_at.date())

    streak_days = _compute_streak_days(activity_dates)

    # Module-level completion progress for Recharts & Curriculum sidebar
    module_progress = []
    for mod in curriculum_service.modules:
        mod_total = len(mod["lessons"])
        mod_done = sum(1 for l in mod["lessons"] if l["id"] in completed_set)
        module_progress.append(
            {
                "module_id": mod["id"],
                "title": mod["title"],
                "completed": mod_done,
                "total": mod_total,
                "pct": round((mod_done / mod_total) * 100, 1) if mod_total else 0.0,
            }
        )

    project_cps = db.query(ProjectCheckpoint).filter(ProjectCheckpoint.user_id == user.id).count()

    # Recent activity feed
    recent_activity: List[Dict[str, Any]] = []
    for p in sorted(prog_rows, key=lambda x: x.updated_at, reverse=True)[:5]:
        les = curriculum_service.get_lesson(p.lesson_id)
        if les:
            recent_activity.append(
                {
                    "kind": "lesson",
                    "title": les["title"],
                    "status": p.status,
                    "timestamp": p.updated_at,
                    "target_id": les["id"],
                }
            )
    for s in practice_subs[:4]:
        prob = curriculum_service.practice_by_id.get(s.problem_id)
        recent_activity.append(
            {
                "kind": "practice",
                "title": prob["title"] if prob else s.problem_id,
                "status": "solved" if s.is_correct else "attempted",
                "timestamp": s.created_at,
                "target_id": s.problem_id,
            }
        )
    recent_activity.sort(key=lambda x: x["timestamp"], reverse=True)

    return {
        "total_lessons": total_lessons,
        "completed_lessons": len(completed_ids),
        "lessons_remaining": total_lessons - len(completed_ids),
        "completion_pct": round((len(completed_ids) / total_lessons) * 100, 1) if total_lessons else 0.0,
        "current_streak_days": streak_days,
        "practice_problems_solved": len(solved_problem_ids),
        "total_practice_attempts": total_practice_attempts,
        "accuracy_pct": accuracy_pct,
        "quizzes_taken": len(quiz_attempts),
        "quiz_avg_pct": quiz_avg_pct,
        "project_checkpoints_completed": project_cps,
        "time_spent_seconds": time_spent_seconds,
        "completed_lesson_ids": completed_ids,
        "bookmarked_lesson_ids": bookmarked_ids,
        "lesson_states": {
            lid: {
                "status": p.status,
                "current_step": p.current_step,
                "try_it_passed": p.try_it_passed,
                "quiz_passed": p.quiz_passed,
                "bookmarked": p.bookmarked,
                "last_query": p.last_query,
            }
            for lid, p in prog_by_id.items()
        },
        "recommended_next_lesson": {
            "id": resume_lesson["id"],
            "slug": resume_lesson["slug"],
            "title": resume_lesson["title"],
            "module_title": resume_lesson["module_title"],
            "difficulty": resume_lesson["difficulty"],
            "learning_objective": resume_lesson["learning_objective"],
        },
        "weakest_topics": weakest_topics,
        "topic_breakdown": topic_breakdown,
        "module_progress": module_progress,
        "recent_activity": recent_activity[:8],
    }


@router.post("")
def update_lesson_progress(
    payload: ProgressUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    lesson = curriculum_service.get_lesson(payload.lesson_id)
    lesson_id = lesson["id"] if lesson else payload.lesson_id

    prog = (
        db.query(LessonProgress)
        .filter(LessonProgress.user_id == user.id, LessonProgress.lesson_id == lesson_id)
        .first()
    )
    if not prog:
        prog = LessonProgress(
            user_id=user.id,
            lesson_id=lesson_id,
            status=payload.status or "in_progress",
            current_step=payload.current_step or 1,
            try_it_passed=False,
            quiz_passed=False,
            bookmarked=False,
            time_spent_seconds=0,
        )
        db.add(prog)

    if payload.current_step is not None and payload.current_step >= 1:
        prog.current_step = payload.current_step
    if payload.try_it_passed is not None:
        prog.try_it_passed = payload.try_it_passed
    if payload.quiz_passed is not None:
        prog.quiz_passed = payload.quiz_passed
    if payload.bookmarked is not None:
        prog.bookmarked = payload.bookmarked
    if payload.time_spent_delta > 0:
        prog.time_spent_seconds = (prog.time_spent_seconds or 0) + min(payload.time_spent_delta, 3600)
    if payload.last_query is not None:
        prog.last_query = payload.last_query

    if payload.status in ("not_started", "in_progress", "completed"):
        prog.status = payload.status
        if payload.status == "completed" and prog.completed_at is None:
            prog.completed_at = utcnow()

    prog.updated_at = utcnow()
    db.commit()
    db.refresh(prog)

    return {
        "ok": True,
        "lesson_id": prog.lesson_id,
        "status": prog.status,
        "current_step": prog.current_step,
        "try_it_passed": prog.try_it_passed,
        "quiz_passed": prog.quiz_passed,
        "bookmarked": prog.bookmarked,
        "time_spent_seconds": prog.time_spent_seconds,
    }


@router.post("/reset")
def reset_all_progress(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(LessonProgress).filter(LessonProgress.user_id == user.id).delete()
    db.query(PracticeSubmission).filter(PracticeSubmission.user_id == user.id).delete()
    db.query(QuizAttempt).filter(QuizAttempt.user_id == user.id).delete()
    db.query(ProjectCheckpoint).filter(ProjectCheckpoint.user_id == user.id).delete()
    db.commit()
    return {"ok": True, "message": "Learning progress reset cleanly."}
