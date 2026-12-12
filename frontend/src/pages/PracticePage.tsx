import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lightbulb, Search, Table2 } from 'lucide-react';
import { api } from '../api/client';
import { SqlEditorPane } from '../components/workspace/SqlEditorPane';
import { Badge, Button, Card, cn, DifficultyBadge } from '../components/ui/Primitives';
import { useAppStore } from '../store/useAppStore';
import type { PracticeProblem, PracticeSubmitResponse, SqlExecuteResponse } from '../types';

export const PracticePage: React.FC = () => {
  const refreshProgress = useAppStore((s) => s.refreshProgress);
  const [problems, setProblems] = useState<PracticeProblem[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState('');
  const [topic, setTopic] = useState('');
  const [search, setSearch] = useState('');

  const [active, setActive] = useState<PracticeProblem | null>(null);
  const [schemaTables, setSchemaTables] = useState<any[]>([]);
  const [sql, setSql] = useState('');
  const [runResult, setRunResult] = useState<SqlExecuteResponse | null>(null);
  const [submitResult, setSubmitResult] = useState<PracticeSubmitResponse | null>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadProblems = async () => {
    const res = await api.getPracticeProblems({
      difficulty: difficulty || undefined,
      topic: topic || undefined,
      search: search || undefined,
    });
    setProblems(res.problems);
    setTopics(res.topics);
    if (!active && res.problems.length > 0) {
      selectProblem(res.problems[0].id);
    }
  };

  useEffect(() => {
    loadProblems();
  }, [difficulty, topic, search]);

  const selectProblem = async (id: string) => {
    const detail = await api.getPracticeProblem(id);
    setActive(detail);
    setSql(detail.starter_sql);
    setRunResult(null);
    setSubmitResult(null);
    setHintsShown(0);
    setShowSolution(false);

    const [sc, subs] = await Promise.all([
      api.getSchema(detail.dataset),
      api.getPracticeSubmissions(detail.id),
    ]);
    setSchemaTables(
      sc.tables.filter((t) => detail.tables_used.includes(t.table_name))
    );
    setSubmissions(subs.submissions || []);
  };

  const handleRun = async () => {
    if (!active) return;
    setRunning(true);
    try {
      const res = await api.executeSql({ sql, dataset: active.dataset });
      setRunResult(res);
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = async () => {
    if (!active) return;
    setSubmitting(true);
    try {
      const res = await api.submitPractice(active.id, sql);
      setSubmitResult(res);
      await refreshProgress();
      await loadProblems();
      const subs = await api.getPracticeSubmissions(active.id);
      setSubmissions(subs.submissions || []);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">SQL Practice Problems</h1>
          <p className="text-xs text-slate-500">
            Solved by comparing normalized PostgreSQL result sets—formatting and capitalization never penalize valid solutions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search problems..."
              className="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All Difficulties</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All Topics</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Problem List */}
        <Card className="lg:col-span-4 max-h-[700px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {problems.map((p) => (
            <button
              key={p.id}
              onClick={() => selectProblem(p.id)}
              className={cn(
                'flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left text-xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50',
                active?.id === p.id && 'bg-indigo-50/80 dark:bg-indigo-950/50'
              )}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {p.solved && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                  <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                    {p.title}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {p.topic} · <span className="font-mono">{p.dataset}</span>
                </div>
              </div>
              <DifficultyBadge difficulty={p.difficulty} />
            </button>
          ))}
        </Card>

        {/* Active Problem Solver */}
        {active && (
          <div className="space-y-4 lg:col-span-8">
            <Card className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {active.title}
                  </h2>
                  <DifficultyBadge difficulty={active.difficulty} />
                </div>
                <Badge variant="indigo">{active.topic}</Badge>
              </div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {active.prompt}
              </p>

              {/* Table Schema Summary */}
              <div className="grid gap-2 sm:grid-cols-2">
                {schemaTables.map((t) => (
                  <div
                    key={t.table_name}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-[11px] dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="mb-1 flex items-center gap-1.5 font-mono font-semibold text-slate-800 dark:text-slate-200">
                      <Table2 className="h-3 w-3 text-indigo-500" />
                      {t.table_name}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {t.columns.map((c: any) => `${c.name} (${c.data_type})`).join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <SqlEditorPane
              value={sql}
              onChange={setSql}
              dataset={active.dataset}
              onRun={handleRun}
              onCheckAnswer={handleSubmit}
              checkLabel="Submit Solution"
              onResetQuery={() => setSql(active.starter_sql)}
              onResetDatabase={() => api.resetDatabase(active.dataset)}
              running={running}
              checking={submitting}
              result={runResult}
              minHeight="145px"
            />

            {/* Hints & Reveal Solution */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                size="xs"
                variant="secondary"
                disabled={hintsShown >= (active.hints?.length || 0)}
                onClick={() => setHintsShown((h) => h + 1)}
              >
                <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                Hint ({hintsShown}/{active.hints?.length || 0})
              </Button>
              <Button size="xs" variant="ghost" onClick={() => setShowSolution((s) => !s)}>
                {showSolution ? 'Hide Solution' : 'Reveal Solution'}
              </Button>
            </div>

            {hintsShown > 0 && active.hints && (
              <div className="space-y-1.5">
                {active.hints.slice(0, hintsShown).map((h, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
                  >
                    <strong>Hint {i + 1}:</strong> {h}
                  </div>
                ))}
              </div>
            )}

            {showSolution && active.solution_sql && (
              <Card className="bg-slate-900 p-3 font-mono text-xs text-slate-100">
                <pre className="whitespace-pre-wrap">{active.solution_sql}</pre>
              </Card>
            )}

            {/* Submission Result Feedback + Actual vs Expected Output */}
            {submitResult && (
              <Card
                className={cn(
                  'p-4 space-y-3',
                  submitResult.is_correct
                    ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/20'
                    : 'border-rose-300 bg-rose-50/40 dark:border-rose-800 dark:bg-rose-950/20'
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">
                    {submitResult.is_correct ? '✓ Accepted Solution!' : '✗ Result Differs'}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    Checks passed: {submitResult.hidden_checks_passed}/{submitResult.hidden_checks_total} · {submitResult.execution_ms} ms
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300">{submitResult.feedback}</p>
                {submitResult.explanation && (
                  <p className="text-xs text-emerald-800 dark:text-emerald-300">
                    <strong>Concept Note:</strong> {submitResult.explanation}
                  </p>
                )}

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="overflow-auto rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                    <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">Your Output</div>
                    <table className="w-full text-[10.5px] font-mono">
                      <thead>
                        <tr className="border-b">
                          {submitResult.user_columns.map((c) => (
                            <th key={c} className="p-1 text-left">{c}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {submitResult.user_rows.slice(0, 8).map((r, i) => (
                          <tr key={i} className="border-b border-slate-100 dark:border-slate-800">
                            {r.map((cell, j) => (
                              <td key={j} className="p-1">{cell === null ? 'NULL' : String(cell)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="overflow-auto rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
                    <div className="mb-1 text-[10px] font-bold uppercase text-emerald-600">Expected Output</div>
                    <table className="w-full text-[10.5px] font-mono">
                      <thead>
                        <tr className="border-b">
                          {submitResult.expected_columns.map((c) => (
                            <th key={c} className="p-1 text-left">{c}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {submitResult.expected_rows.slice(0, 8).map((r, i) => (
                          <tr key={i} className="border-b border-slate-100 dark:border-slate-800">
                            {r.map((cell, j) => (
                              <td key={j} className="p-1">{cell === null ? 'NULL' : String(cell)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </Card>
            )}

            {/* Previous Submissions */}
            {submissions.length > 0 && (
              <Card className="p-3">
                <h3 className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                  Recent Submissions
                </h3>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {submissions.slice(0, 5).map((s) => (
                    <div
                      key={s.id}
                      onClick={() => setSql(s.submitted_sql)}
                      className="flex cursor-pointer items-center justify-between rounded border border-slate-100 px-2.5 py-1.5 text-[11px] hover:bg-slate-50 dark:border-slate-800"
                    >
                      <span className={s.is_correct ? 'font-semibold text-emerald-600' : 'text-rose-600'}>
                        {s.is_correct ? '✓ Passed' : '✗ Failed'}
                      </span>
                      <span className="font-mono text-slate-400">{s.execution_ms} ms</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
