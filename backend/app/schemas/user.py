from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    display_name: str = Field(..., min_length=2, max_length=100)
    password: str = Field(..., min_length=6, max_length=128)
    email: Optional[str] = None


class LoginRequest(BaseModel):
    username: str
    password: str


class UserSettingsUpdate(BaseModel):
    display_name: Optional[str] = None
    preferred_language: Optional[str] = None  # en, en_ta
    preferred_theme: Optional[str] = None  # light, dark
    editor_font_size: Optional[int] = None


class UserProfile(BaseModel):
    id: int
    username: str
    display_name: str
    is_guest: bool
    preferred_language: str
    preferred_theme: str
    editor_font_size: int


class ProgressUpdateRequest(BaseModel):
    lesson_id: str
    status: Optional[str] = None  # not_started, in_progress, completed
    current_step: Optional[int] = None
    try_it_passed: Optional[bool] = None
    quiz_passed: Optional[bool] = None
    bookmarked: Optional[bool] = None
    time_spent_delta: int = 0
    last_query: Optional[str] = None


class SavedQueryCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=140)
    dataset: str = "trail_base"
    sql_text: str = Field(..., min_length=1, max_length=20000)
    notes: Optional[str] = None
    tags: List[str] = Field(default_factory=list)


class SavedQueryResponse(BaseModel):
    id: int
    title: str
    dataset: str
    sql_text: str
    notes: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
