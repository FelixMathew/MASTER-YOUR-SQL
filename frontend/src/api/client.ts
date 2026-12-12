import type {
  LessonDetail,
  ModuleSummary,
  PracticeProblem,
  PracticeSubmitResponse,
  ProgressDashboard,
  SavedQueryItem,
  SqlExecuteResponse,
  UserProfile,
} from '../types';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

function getGuestId(): string {
  const key = 'sql_mastery_guest_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = 'guest_' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(key, id);
  }
  return id;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('sql_mastery_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Guest-Id': getGuestId(),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        detail = typeof errBody.detail === 'string' ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // ignore non-json body
    }
    throw new Error(detail);
  }

  return res.json() as Promise<T>;
}

export const api = {
  health: () =>
    request<{
      status: string;
      app_database: string;
      practice_database: string;
      postgres_version: string | null;
      modules_count: number;
      lessons_count: number;
    }>('/health'),

  getMe: () => request<UserProfile>('/auth/me'),

  register: (payload: { username: string; display_name: string; password: string; email?: string }) =>
    request<{ access_token: string; user: UserProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { username: string; password: string }) =>
    request<{ access_token: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSettings: (payload: Partial<Pick<UserProfile, 'display_name' | 'preferred_language' | 'preferred_theme' | 'editor_font_size'>>) =>
    request<UserProfile>('/auth/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getCourses: () =>
    request<{
      course_title: string;
      total_modules: number;
      total_lessons: number;
      modules: ModuleSummary[];
    }>('/courses'),

  getLesson: (lessonId: string) => request<LessonDetail>(`/lessons/${encodeURIComponent(lessonId)}`),

  checkTryIt: (lessonId: string, sql: string) =>
    request<PracticeSubmitResponse & { lesson_id: string }>(`/lessons/${encodeURIComponent(lessonId)}/check-try-it`, {
      method: 'POST',
      body: JSON.stringify({ sql }),
    }),

  executeSql: (payload: {
    sql: string;
    dataset: string;
    mode?: 'read_only' | 'sandbox_write' | 'explain';
    lesson_id?: string;
    capture_diff?: boolean;
    preview_rollback?: boolean;
  }) =>
    request<SqlExecuteResponse>('/sql/execute', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetDatabase: (dataset: string) =>
    request<{ ok: boolean; dataset: string; workspace_schema: string; message: string }>('/sql/reset', {
      method: 'POST',
      body: JSON.stringify({ dataset }),
    }),

  getSchema: (dataset: string) =>
    request<{
      dataset: string;
      workspace_schema: string;
      tables: {
        table_name: string;
        row_count: number;
        primary_keys: string[];
        foreign_keys: { column: string; references_table: string; references_column: string }[];
        columns: { name: string; data_type: string; nullable: boolean; default: string | null }[];
      }[];
    }>(`/sql/schema?dataset=${encodeURIComponent(dataset)}`),

  getProgress: () => request<ProgressDashboard>('/progress'),

  updateProgress: (payload: {
    lesson_id: string;
    status?: 'not_started' | 'in_progress' | 'completed';
    current_step?: number;
    try_it_passed?: boolean;
    quiz_passed?: boolean;
    bookmarked?: boolean;
    time_spent_delta?: number;
    last_query?: string;
  }) =>
    request<Record<string, unknown>>('/progress', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetProgress: () => request<{ ok: boolean; message: string }>('/progress/reset', { method: 'POST' }),

  getPracticeProblems: (params?: { difficulty?: string; topic?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.difficulty) qs.set('difficulty', params.difficulty);
    if (params?.topic) qs.set('topic', params.topic);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ total: number; topics: string[]; solved_problem_ids: string[]; problems: PracticeProblem[] }>(
      `/practice/problems${suffix}`
    );
  },

  getPracticeProblem: (id: string) => request<PracticeProblem>(`/practice/problems/${encodeURIComponent(id)}`),

  submitPractice: (problem_id: string, sql: string) =>
    request<PracticeSubmitResponse>('/practice/submit', {
      method: 'POST',
      body: JSON.stringify({ problem_id, sql }),
    }),

  getPracticeSubmissions: (problemId?: string) =>
    request<{ submissions: any[] }>(`/practice/submissions${problemId ? `?problem_id=${encodeURIComponent(problemId)}` : ''}`),

  getQuizzes: () => request<{ quizzes: any[] }>('/quizzes'),

  getQuiz: (quizId: string) => request<any>(`/quizzes/${encodeURIComponent(quizId)}`),

  submitQuiz: (quizId: string, answers: Record<string, unknown>, duration_seconds: number) =>
    request<any>(`/quizzes/${encodeURIComponent(quizId)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers, duration_seconds }),
    }),

  getQuizHistory: () => request<{ attempts: any[] }>('/quizzes/attempts/history'),

  getSavedQueries: () => request<{ queries: SavedQueryItem[] }>('/saved-queries'),

  saveQuery: (payload: { title: string; dataset: string; sql_text: string; notes?: string; tags?: string[] }) =>
    request<SavedQueryItem>('/saved-queries', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteSavedQuery: (id: number) =>
    request<{ ok: boolean }>(`/saved-queries/${id}`, { method: 'DELETE' }),

  getQueryHistory: () => request<{ history: any[] }>('/query-history'),

  getReference: (params?: { category?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.q) qs.set('q', params.q);
    return request<{ categories: string[]; entries: any[] }>(`/reference${qs.toString() ? `?${qs.toString()}` : ''}`);
  },

  globalSearch: (q: string) =>
    request<{ lessons: any[]; reference: any[]; practice: any[]; interview: any[]; projects: any[] }>(
      `/search?q=${encodeURIComponent(q)}`
    ),

  getInterviewQuestions: (params?: { difficulty?: string; category?: string }) => {
    const qs = new URLSearchParams();
    if (params?.difficulty) qs.set('difficulty', params.difficulty);
    if (params?.category) qs.set('category', params.category);
    return request<{ categories: string[]; questions: any[] }>(`/interview${qs.toString() ? `?${qs.toString()}` : ''}`);
  },

  submitInterview: (question_id: string, sql: string) =>
    request<PracticeSubmitResponse & { question_id: string; explanation: string }>('/interview/submit', {
      method: 'POST',
      body: JSON.stringify({ question_id, sql }),
    }),

  getProjects: () => request<{ projects: any[] }>('/projects'),

  getProject: (slug: string) => request<any>(`/projects/${encodeURIComponent(slug)}`),

  submitProjectCheckpoint: (slug: string, checkpoint_id: string, sql: string) =>
    request<PracticeSubmitResponse & { project_slug: string; checkpoint_id: string }>(
      `/projects/${encodeURIComponent(slug)}/checkpoint`,
      {
        method: 'POST',
        body: JSON.stringify({ checkpoint_id, sql }),
      }
    ),
};
