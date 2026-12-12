from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class SqlExecuteRequest(BaseModel):
    sql: str = Field(..., min_length=1, max_length=20000)
    dataset: str = Field(default="trail_base")
    mode: Literal["read_only", "sandbox_write", "explain"] = "sandbox_write"
    lesson_id: Optional[str] = None
    step_index: Optional[int] = None
    capture_diff: bool = False
    preview_rollback: bool = False


class SqlValidateRequest(BaseModel):
    sql: str = Field(..., min_length=1, max_length=20000)
    dataset: str = Field(default="trail_base")
    mode: Literal["read_only", "sandbox_write", "explain"] = "sandbox_write"


class SqlResetRequest(BaseModel):
    dataset: str = Field(default="trail_base")


class ColumnSchemaDetail(BaseModel):
    name: str
    data_type: str
    nullable: bool = True
    default_value: Optional[str] = None
    is_primary_key: bool = False
    is_unique: bool = False
    check_constraints: List[str] = Field(default_factory=list)


class VisualizationTableSnapshot(BaseModel):
    table_name: str
    columns: List[str]
    rows: List[List[Any]]
    primary_keys: List[str] = Field(default_factory=list)
    foreign_keys: List[Dict[str, str]] = Field(default_factory=list)
    column_details: List[ColumnSchemaDetail] = Field(default_factory=list)
    table_constraints: List[str] = Field(default_factory=list)


class SqlAnalysisMetadata(BaseModel):
    statement_types: List[str] = Field(default_factory=list)
    referenced_tables: List[str] = Field(default_factory=list)
    selected_columns: List[str] = Field(default_factory=list)
    execution_order: List[str] = Field(default_factory=list)
    has_where: bool = False
    has_join: bool = False
    join_types: List[str] = Field(default_factory=list)
    has_group_by: bool = False
    has_having: bool = False
    has_window: bool = False
    has_cte: bool = False
    has_subquery: bool = False
    has_order_by: bool = False
    has_limit: bool = False
    is_mutation: bool = False
    is_ddl: bool = False
    visual_strategy: str = "table_projection"


class SqlExecuteResponse(BaseModel):
    ok: bool
    dataset: str
    workspace_schema: str
    columns: List[str] = Field(default_factory=list)
    rows: List[List[Any]] = Field(default_factory=list)
    row_count: int = 0
    truncated: bool = False
    execution_ms: float = 0.0
    statement_type: str = "SELECT"
    mutated_database: bool = False
    status_message: str = ""
    error_message: Optional[str] = None
    error_hint: Optional[str] = None
    analysis: Optional[SqlAnalysisMetadata] = None
    source_tables: List[VisualizationTableSnapshot] = Field(default_factory=list)
    before_snapshot: Optional[VisualizationTableSnapshot] = None
    after_snapshot: Optional[VisualizationTableSnapshot] = None
    explain_plan: Optional[Dict[str, Any]] = None
    highlighted_row_ids: List[Any] = Field(default_factory=list)
    join_links: List[Dict[str, Any]] = Field(default_factory=list)


class SqlValidateResponse(BaseModel):
    valid: bool
    allowed: bool
    statement_types: List[str] = Field(default_factory=list)
    referenced_tables: List[str] = Field(default_factory=list)
    is_mutation: bool = False
    reason: Optional[str] = None
    analysis: Optional[SqlAnalysisMetadata] = None
