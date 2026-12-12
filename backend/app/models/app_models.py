from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import declarative_base, relationship

AppBase = declarative_base()


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(AppBase):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(80), unique=True, nullable=False, index=True)
    email = Column(String(150), unique=True, nullable=True)
    display_name = Column(String(120), nullable=False)
    password_hash = Column(String(255), nullable=True)
    is_guest = Column(Boolean, nullable=False, default=False)
    preferred_language = Column(String(16), nullable=False, default="en")
    preferred_theme = Column(String(16), nullable=False, default="light")
    editor_font_size = Column(Integer, nullable=False, default=14)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    last_active_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    lesson_progress = relationship("LessonProgress", back_populates="user", cascade="all, delete-orphan")
    practice_submissions = relationship("PracticeSubmission", back_populates="user", cascade="all, delete-orphan")
    quiz_attempts = relationship("QuizAttempt", back_populates="user", cascade="all, delete-orphan")
    saved_queries = relationship("SavedQuery", back_populates="user", cascade="all, delete-orphan")
    query_history = relationship("QueryHistory", back_populates="user", cascade="all, delete-orphan")
    project_checkpoints = relationship("ProjectCheckpoint", back_populates="user", cascade="all, delete-orphan")


class LessonProgress(AppBase):
    __tablename__ = "lesson_progress"
    __table_args__ = (UniqueConstraint("user_id", "lesson_id", name="uq_user_lesson"),)

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    lesson_id = Column(String(100), nullable=False, index=True)
    status = Column(String(24), nullable=False, default="in_progress")  # not_started, in_progress, completed
    current_step = Column(Integer, nullable=False, default=1)
    try_it_passed = Column(Boolean, nullable=False, default=False)
    quiz_passed = Column(Boolean, nullable=False, default=False)
    bookmarked = Column(Boolean, nullable=False, default=False)
    time_spent_seconds = Column(Integer, nullable=False, default=0)
    last_query = Column(Text, nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user = relationship("User", back_populates="lesson_progress")


class PracticeSubmission(AppBase):
    __tablename__ = "practice_submissions"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    problem_id = Column(String(100), nullable=False, index=True)
    topic = Column(String(80), nullable=False, index=True)
    difficulty = Column(String(24), nullable=False)
    submitted_sql = Column(Text, nullable=False)
    is_correct = Column(Boolean, nullable=False, default=False)
    execution_ms = Column(Float, nullable=True)
    feedback = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    user = relationship("User", back_populates="practice_submissions")


class QuizAttempt(AppBase):
    __tablename__ = "quiz_attempts"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    quiz_id = Column(String(100), nullable=False, index=True)
    topic = Column(String(80), nullable=False, index=True)
    score = Column(Integer, nullable=False)
    max_score = Column(Integer, nullable=False)
    accuracy_pct = Column(Float, nullable=False)
    duration_seconds = Column(Integer, nullable=False, default=0)
    answers_json = Column(JSONB, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    user = relationship("User", back_populates="quiz_attempts")


class SavedQuery(AppBase):
    __tablename__ = "saved_queries"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(140), nullable=False)
    dataset = Column(String(40), nullable=False, default="trail_base")
    sql_text = Column(Text, nullable=False)
    notes = Column(Text, nullable=True)
    tags = Column(JSONB, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    user = relationship("User", back_populates="saved_queries")


class QueryHistory(AppBase):
    __tablename__ = "query_history"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    dataset = Column(String(40), nullable=False, default="trail_base")
    sql_text = Column(Text, nullable=False)
    succeeded = Column(Boolean, nullable=False, default=True)
    row_count = Column(Integer, nullable=False, default=0)
    execution_ms = Column(Float, nullable=True)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    user = relationship("User", back_populates="query_history")


class ProjectCheckpoint(AppBase):
    __tablename__ = "project_checkpoints"
    __table_args__ = (
        UniqueConstraint("user_id", "project_slug", "checkpoint_id", name="uq_user_project_cp"),
    )

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    project_slug = Column(String(80), nullable=False, index=True)
    checkpoint_id = Column(String(80), nullable=False)
    completed = Column(Boolean, nullable=False, default=True)
    submitted_sql = Column(Text, nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    user = relationship("User", back_populates="project_checkpoints")
