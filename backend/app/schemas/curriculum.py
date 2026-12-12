from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class LessonStep(BaseModel):
    step_number: int
    phase: str  # SETUP, QUERY, EXECUTION, RESULT, APP, MUTATION, EXPLAIN
    title: str
    explanation: str
    tamil_explanation: Optional[str] = None
    highlight_clauses: List[str] = Field(default_factory=list)
    highlight_columns: List[str] = Field(default_factory=list)
    highlight_rows_filter: Optional[str] = None
    show_source_tables: bool = True
    show_query_packet: bool = False
    show_result_table: bool = False
    show_app_preview: bool = False
    app_state: str = "empty"  # empty, loading, populated, updated
    run_sql_override: Optional[str] = None
    annotation: Optional[str] = None


class LineExplanation(BaseModel):
    clause: str
    meaning: str


class CommonMistake(BaseModel):
    wrong_sql: str
    error_explanation: str
    fixed_sql: str


class QuickQuizQuestion(BaseModel):
    id: str
    question_type: str = "mcq"  # mcq, output_predict, find_error
    prompt: str
    options: List[str]
    correct_index: int
    explanation: str
    concept: str


class LessonDetail(BaseModel):
    id: str
    slug: str
    module_id: str
    module_title: str
    module_order: int
    order: int
    title: str
    difficulty: str  # Beginner, Intermediate, Advanced
    estimated_minutes: int = 8
    dataset: str = "trail_base"
    tables_used: List[str] = Field(default_factory=list)
    learning_objective: str
    real_life_analogy: str
    simple_definition: str
    tamil_explanation: str
    sql_query: str
    line_explanations: List[LineExplanation]
    why_this_result: str
    common_mistakes: List[CommonMistake]
    try_it_prompt: str
    try_it_starter_sql: str
    try_it_solution_sql: str
    try_it_order_sensitive: bool = False
    try_it_strict_columns: bool = False
    hints: List[str]
    quick_quiz: List[QuickQuizQuestion]
    lesson_summary: str
    app_preview_template: str = "products"
    app_preview_url: str = "trail.example/products"
    steps: List[LessonStep]
    prev_lesson_id: Optional[str] = None
    next_lesson_id: Optional[str] = None


class LessonSummary(BaseModel):
    id: str
    slug: str
    module_id: str
    module_order: int
    order: int
    title: str
    difficulty: str
    estimated_minutes: int
    dataset: str
    learning_objective: str


class ModuleSummary(BaseModel):
    id: str
    order: int
    title: str
    description: str
    difficulty: str
    lessons: List[LessonSummary]


class PracticeProblemSummary(BaseModel):
    id: str
    slug: str
    title: str
    difficulty: str
    topic: str
    dataset: str
    prompt: str
    tables_used: List[str]
    starter_sql: str


class PracticeProblemDetail(PracticeProblemSummary):
    hints: List[str]
    solution_sql: str
    explanation: str
    order_sensitive: bool = False
    strict_columns: bool = False


class PracticeSubmitRequest(BaseModel):
    problem_id: str
    sql: str = Field(..., min_length=1, max_length=20000)


class PracticeSubmitResponse(BaseModel):
    is_correct: bool
    feedback: str
    execution_ms: float
    user_columns: List[str] = Field(default_factory=list)
    user_rows: List[List[Any]] = Field(default_factory=list)
    expected_columns: List[str] = Field(default_factory=list)
    expected_rows: List[List[Any]] = Field(default_factory=list)
    hidden_checks_passed: int = 0
    hidden_checks_total: int = 0
    explanation: Optional[str] = None
    error_message: Optional[str] = None


class QuizSubmitRequest(BaseModel):
    answers: Dict[str, Any] = Field(default_factory=dict)
    duration_seconds: int = 0


class QuizSummary(BaseModel):
    id: str
    title: str
    topic: str
    difficulty: str
    is_timed: bool = False
    time_limit_seconds: Optional[int] = None
    question_count: int
