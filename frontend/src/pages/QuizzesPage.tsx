import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Award, Clock, HelpCircle } from 'lucide-react';
import { api } from '../api/client';
import { SqlEditorPane } from '../components/workspace/SqlEditorPane';
import { Badge, Button, Card, cn, DifficultyBadge } from '../components/ui/Primitives';
import { useAppStore } from '../store/useAppStore';

export const QuizzesPage: React.FC = () => {
  const refreshProgress = useAppStore((s) => s.refreshProgress);
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [result, setResult] = useState<any>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const loadList = async () => {
    const [qRes, hRes] = await Promise.all([api.getQuizzes(), api.getQuizHistory()]);
    setQuizzes(qRes.quizzes || []);
    setHistory(hRes.attempts || []);
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (!activeQuiz || result) return;
    const t = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [activeQuiz, result]);

  const startQuiz = async (quizId: string) => {
    const detail = await api.getQuiz(quizId);
    const initialAns: Record<string, any> = {};
    detail.questions.forEach((q: any) => {
      if (q.question_type === 'drag_order') initialAns[q.id] = [...q.tokens];
      if (q.question_type === 'write_query') initialAns[q.id] = q.starter_sql || '';
      if (q.question_type === 'er_match') initialAns[q.id] = {};
    });
    setActiveQuiz(detail);
    setAnswers(initialAns);
    setResult(null);
    setElapsedSeconds(0);
  };

  const handleSubmit = async () => {
    if (!activeQuiz) return;
    setSubmitting(true);
    try {
      const res = await api.submitQuiz(activeQuiz.id, answers, elapsedSeconds);
      setResult(res);
      await loadList();
      await refreshProgress();
    } finally {
      setSubmitting(false);
    }
  };

  const moveToken = (qid: string, idx: number, dir: -1 | 1) => {
    const list: string[] = [...(answers[qid] || [])];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    setAnswers((prev) => ({ ...prev, [qid]: list }));
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">SQL Quiz & Assessment Center</h1>
        <p className="text-xs text-slate-500">
          Test comprehension with MCQs, output prediction, error diagnosis, clause ordering, ER relationship matching, and live PostgreSQL query writing.
        </p>
      </div>

      {!activeQuiz ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 grid gap-4 sm:grid-cols-2">
            {quizzes.map((q) => (
              <Card key={q.id} className="p-4 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="indigo">{q.topic}</Badge>
                    <DifficultyBadge difficulty={q.difficulty} />
                  </div>
                  <h2 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">{q.title}</h2>
                  <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
                    <span>{q.question_count} questions</span>
                    {q.is_timed && (
                      <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                        <Clock className="h-3 w-3" /> Timed ({Math.round(q.time_limit_seconds / 60)}m)
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="font-mono text-xs text-slate-500">
                    {q.best_score_pct !== null && q.best_score_pct !== undefined
                      ? `Best: ${q.best_score_pct}%`
                      : 'Not attempted'}
                  </span>
                  <Button variant="primary" size="sm" onClick={() => startQuiz(q.id)}>
                    Start Assessment
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          <Card className="p-4 space-y-3">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <Award className="h-4 w-4 text-amber-500" /> Attempt History
            </h2>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">Complete any quiz to view scores and weak topics.</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {history.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                  >
                    <div>
                      <div className="font-medium text-slate-800 dark:text-slate-200">{a.topic}</div>
                      <div className="text-[11px] text-slate-400">
                        {a.score}/{a.max_score} · {a.duration_seconds}s
                      </div>
                    </div>
                    <Badge variant={a.accuracy_pct >= 75 ? 'emerald' : 'amber'}>
                      {a.accuracy_pct}%
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">{activeQuiz.title}</h2>
              <span className="text-xs text-slate-500">
                Elapsed: <span className="font-mono">{elapsedSeconds}s</span>
                {activeQuiz.is_timed && ` / Limit: ${activeQuiz.time_limit_seconds}s`}
              </span>
            </div>
            <Button variant="secondary" onClick={() => setActiveQuiz(null)}>
              Back to Quiz List
            </Button>
          </div>

          {activeQuiz.questions.map((q: any, idx: number) => {
            const detailResult = result?.results?.find((r: any) => r.question_id === q.id);

            return (
              <Card key={q.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {idx + 1}. {q.prompt}
                  </div>
                  <Badge variant="default">{q.question_type.replace('_', ' ')}</Badge>
                </div>

                {(q.question_type === 'mcq' || q.question_type === 'output_predict' || q.question_type === 'find_error') && (
                  <div className="space-y-1.5">
                    {q.options.map((opt: string, oi: number) => (
                      <button
                        key={oi}
                        disabled={!!result}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                        className={cn(
                          'flex w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors',
                          answers[q.id] === oi
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200'
                            : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800'
                        )}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}

                {q.question_type === 'drag_order' && (
                  <div className="space-y-1.5">
                    {(answers[q.id] || []).map((tok: string, ti: number) => (
                      <div
                        key={tok}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <span>
                          {ti + 1}. {tok}
                        </span>
                        {!result && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveToken(q.id, ti, -1)}
                              className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveToken(q.id, ti, 1)}
                              className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-800"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {q.question_type === 'er_match' && (
                  <div className="space-y-2">
                    {q.left_items.map((left: string) => (
                      <div key={left} className="grid gap-2 sm:grid-cols-2 items-center">
                        <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs font-medium dark:bg-slate-900">
                          {left}
                        </div>
                        <select
                          disabled={!!result}
                          value={answers[q.id]?.[left] || ''}
                          onChange={(e) =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: { ...(prev[q.id] || {}), [left]: e.target.value },
                            }))
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                        >
                          <option value="">Select matching SQL design...</option>
                          {q.right_items.map((rt: string) => (
                            <option key={rt} value={rt}>
                              {rt}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}

                {q.question_type === 'write_query' && (
                  <SqlEditorPane
                    value={answers[q.id] || ''}
                    onChange={(val) => setAnswers((prev) => ({ ...prev, [q.id]: val }))}
                    dataset={q.dataset}
                    onRun={() => {}}
                    onResetQuery={() =>
                      setAnswers((prev) => ({ ...prev, [q.id]: q.starter_sql || '' }))
                    }
                    minHeight="90px"
                    compact
                  />
                )}

                {detailResult && (
                  <div
                    className={cn(
                      'rounded-lg border p-2.5 text-xs',
                      detailResult.is_correct
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200'
                        : 'border-rose-200 bg-rose-50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200'
                    )}
                  >
                    <div className="font-semibold">
                      {detailResult.is_correct ? '✓ Correct' : '✗ Incorrect'} · {detailResult.concept}
                    </div>
                    <p className="mt-1">{detailResult.explanation}</p>
                    {!detailResult.is_correct && detailResult.related_lesson_id && (
                      <Link
                        to={`/learn/${detailResult.related_lesson_id}`}
                        className="mt-1 inline-block font-medium text-indigo-700 underline"
                      >
                        Review related lesson →
                      </Link>
                    )}
                  </div>
                )}
              </Card>
            );
          })}

          {!result ? (
            <Button variant="primary" size="md" onClick={handleSubmit} disabled={submitting}>
              <HelpCircle className="h-4 w-4" />
              <span>{submitting ? 'Grading against PostgreSQL...' : 'Submit Quiz'}</span>
            </Button>
          ) : (
            <Card className="p-5 space-y-2 border-indigo-200 bg-indigo-50/40 dark:border-indigo-900 dark:bg-indigo-950/20">
              <div className="text-lg font-bold">
                Score: {result.score} / {result.max_score} ({result.accuracy_pct}%)
              </div>
              {result.weak_topics.length > 0 && (
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>Recommended topics to revise:</strong> {result.weak_topics.join(', ')}
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
