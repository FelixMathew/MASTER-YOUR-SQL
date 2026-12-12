from fastapi import APIRouter

from app.api.routes import (
    auth,
    courses,
    health,
    interview,
    practice,
    progress,
    projects,
    quizzes,
    reference,
    saved_queries,
    sql,
)

api_router = APIRouter(prefix="/api")

api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(courses.router)
api_router.include_router(sql.router)
api_router.include_router(practice.router)
api_router.include_router(quizzes.router)
api_router.include_router(progress.router)
api_router.include_router(saved_queries.router)
api_router.include_router(reference.router)
api_router.include_router(interview.router)
api_router.include_router(projects.router)
