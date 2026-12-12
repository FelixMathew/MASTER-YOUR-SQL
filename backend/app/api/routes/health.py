from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db, get_practice_learner_conn
from app.services.curriculum_service import curriculum_service

router = APIRouter(tags=["health"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    app_ok = False
    practice_ok = False
    pg_version = None

    try:
        db.execute(text("SELECT 1"))
        app_ok = True
    except Exception:
        app_ok = False

    try:
        conn = get_practice_learner_conn()
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT version()")
                pg_version = cur.fetchone()[0]
                practice_ok = True
        finally:
            conn.close()
    except Exception:
        practice_ok = False

    return {
        "status": "ok" if (app_ok and practice_ok) else "degraded",
        "app_database": "connected" if app_ok else "error",
        "practice_database": "connected" if practice_ok else "error",
        "postgres_version": pg_version,
        "modules_count": len(curriculum_service.modules),
        "lessons_count": len(curriculum_service.lessons),
    }
