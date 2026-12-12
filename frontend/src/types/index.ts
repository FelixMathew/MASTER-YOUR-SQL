export type ThemeMode = 'light' | 'dark';
export type LanguageMode = 'en' | 'en_ta';

export interface UserProfile {
  id: number;
  username: string;
  display_name: string;
  is_guest: boolean;
  preferred_language: LanguageMode;
  preferred_theme: ThemeMode;
  editor_font_size: number;
}

export interface LessonSummary {
  id: string;
  slug: string;
  module_id: string;
  module_order: number;
  order: number;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimated_minutes: number;
  dataset: string;
  learning_objective: string;
}

export interface ModuleSummary {
  id: string;
  order: number;
  title: string;
  description: string;
  difficulty: string;
  lessons: LessonSummary[];
}

export interface LessonStep {
  step_number: number;
  phase: string;
  title: string;
  explanation: string;
  tamil_explanation?: string | null;
  highlight_clauses: string[];
  highlight_columns: string[];
  highlight_rows_filter?: string | null;
  show_source_tables: boolean;
  show_query_packet: boolean;
  show_result_table: boolean;
  show_app_preview: boolean;
  app_state: string;
  run_sql_override?: string | null;
  annotation?: string | null;
}

export interface LineExplanation {
  clause: string;
  meaning: string;
}

export interface CommonMistake {
  wrong_sql: string;
  error_explanation: string;
  fixed_sql: string;
}

export interface QuickQuizQuestion {
  id: string;
  question_type: string;
  prompt: string;
  options: string[];
  correct_index: number;
  explanation: string;
  concept: string;
}

export interface LessonDetail extends LessonSummary {
  module_title: string;
  tables_used: string[];
  real_life_analogy: string;
  simple_definition: string;
  tamil_explanation: string;
  sql_query: string;
  line_explanations: LineExplanation[];
  why_this_result: string;
  common_mistakes: CommonMistake[];
  try_it_prompt: string;
  try_it_starter_sql: string;
  try_it_solution_sql: string;
  hints: string[];
  quick_quiz: QuickQuizQuestion[];
  lesson_summary: string;
  app_preview_template: string;
  app_preview_url: string;
  steps: LessonStep[];
  prev_lesson_id?: string | null;
  next_lesson_id?: string | null;
}

export interface ColumnSchemaDetail {
  name: string;
  data_type: string;
  nullable: boolean;
  default_value?: string | null;
  is_primary_key: boolean;
  is_unique: boolean;
  check_constraints: string[];
}

export interface VisualizationTableSnapshot {
  table_name: string;
  columns: string[];
  rows: unknown[][];
  primary_keys: string[];
  foreign_keys: { column: string; references_table: string; references_column: string }[];
  column_details?: ColumnSchemaDetail[];
  table_constraints?: string[];
}

export interface SqlAnalysisMetadata {
  statement_types: string[];
  referenced_tables: string[];
  selected_columns: string[];
  execution_order: string[];
  has_where: boolean;
  has_join: boolean;
  join_types: string[];
  has_group_by: boolean;
  has_having: boolean;
  has_window: boolean;
  has_cte: boolean;
  has_subquery: boolean;
  has_order_by: boolean;
  has_limit: boolean;
  is_mutation: boolean;
  is_ddl: boolean;
  visual_strategy: string;
}

export interface SqlExecuteResponse {
  ok: boolean;
  dataset: string;
  workspace_schema: string;
  columns: string[];
  rows: unknown[][];
  row_count: number;
  truncated: boolean;
  execution_ms: number;
  statement_type: string;
  mutated_database: boolean;
  status_message: string;
  error_message?: string | null;
  error_hint?: string | null;
  analysis?: SqlAnalysisMetadata | null;
  source_tables: VisualizationTableSnapshot[];
  before_snapshot?: VisualizationTableSnapshot | null;
  after_snapshot?: VisualizationTableSnapshot | null;
  explain_plan?: Record<string, any> | null;
  highlighted_row_ids: unknown[];
  join_links: {
    from_table: string;
    from_pk: unknown;
    to_table: string;
    to_pk: unknown;
    join_value: unknown;
    from_column: string;
    to_column: string;
  }[];
}

export interface LessonProgressState {
  status: 'not_started' | 'in_progress' | 'completed';
  current_step: number;
  try_it_passed: boolean;
  quiz_passed: boolean;
  bookmarked: boolean;
  last_query?: string | null;
}

export interface ProgressDashboard {
  total_lessons: number;
  completed_lessons: number;
  lessons_remaining: number;
  completion_pct: number;
  current_streak_days: number;
  practice_problems_solved: number;
  total_practice_attempts: number;
  accuracy_pct: number;
  quizzes_taken: number;
  quiz_avg_pct: number;
  project_checkpoints_completed: number;
  time_spent_seconds: number;
  completed_lesson_ids: string[];
  bookmarked_lesson_ids: string[];
  lesson_states: Record<string, LessonProgressState>;
  recommended_next_lesson: {
    id: string;
    slug: string;
    title: string;
    module_title: string;
    difficulty: string;
    learning_objective: string;
  };
  weakest_topics: { topic: string; attempts: number; correct: number; accuracy_pct: number }[];
  topic_breakdown: { topic: string; attempts: number; correct: number; accuracy_pct: number }[];
  module_progress: { module_id: string; title: string; completed: number; total: number; pct: number }[];
  recent_activity: { kind: string; title: string; status: string; timestamp: string; target_id: string }[];
}

export interface PracticeProblem {
  id: string;
  slug: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topic: string;
  dataset: string;
  prompt: string;
  tables_used: string[];
  starter_sql: string;
  solved?: boolean;
  hints?: string[];
  solution_sql?: string;
  explanation?: string;
}

export interface PracticeSubmitResponse {
  is_correct: boolean;
  feedback: string;
  execution_ms: number;
  user_columns: string[];
  user_rows: unknown[][];
  expected_columns: string[];
  expected_rows: unknown[][];
  hidden_checks_passed: number;
  hidden_checks_total: number;
  explanation?: string | null;
  error_message?: string | null;
}

export interface SavedQueryItem {
  id: number;
  title: string;
  dataset: string;
  sql_text: string;
  notes?: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}
