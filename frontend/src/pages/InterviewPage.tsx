import React, { useEffect, useState } from 'react';
import { Briefcase, Clock, Lightbulb } from 'lucide-react';
import { api } from '../api/client';
import { SqlEditorPane } from '../components/workspace/SqlEditorPane';
import { Badge, Button, Card, cn, DifficultyBadge } from '../components/ui/Primitives';

export const InterviewPage: React.FC = () => {
  const [questions, setQuestions] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState('');
  const [category, setCategory] = useState('');
  const [active, setActive] = useState<any>(null);
  const [sql, setSql] = useState('');
  const [runResult, setRunResult] = useState<any>(null);
  const [checkResult, setCheckResult] = useState<any>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [timerOn, setTimerOn] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    api
      .getInterviewQuestions({
        difficulty: difficulty || undefined,
        category: category || undefined,
      })
      .then((res) => {
        setCategories(res.categories);
        setQuestions(res.questions);
        if (!active && res.questions.length > 0) {
          selectQ(res.questions[0]);
        }
      });
  }, [difficulty, category]);

  useEffect(() => {
    if (!timerOn) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [timerOn]);

  const selectQ = (q: any) => {
    setActive(q);
    setSql(q.starter_sql);
    setRunResult(null);
    setCheckResult(null);
    setHintsShown(0);
    setShowSolution(false);
  };

  const handleRun = async () => {
    if (!active) return;
    const res = await api.executeSql({ sql, dataset: active.dataset });
    setRunResult(res);
  };

  const handleSubmit = async () => {
    if (!active) return;
    const res = await api.submitInterview(active.id, sql);
    setCheckResult(res);
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
            <Briefcase className="h-5 w-5 text-indigo-600" /> SQL Interview Preparation
          </h1>
          <p className="text-xs text-slate-500">
            Original SQL interview questions covering Window Functions, JOIN traps, GROUP BY, EXPLAIN optimization, and schema design.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={timerOn ? 'primary' : 'secondary'}
            onClick={() => {
              if (!timerOn) setSeconds(0);
              setTimerOn((t) => !t);
            }}
          >
            <Clock className="h-3.5 w-3.5" />
            {timerOn ? `Mock Timer: ${seconds}s (Stop)` : 'Start Timed Mock'}
          </Button>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All Levels</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4 divide-y divide-slate-100 dark:divide-slate-800 max-h-[650px] overflow-y-auto">
          {questions.map((q) => (
            <button
              key={q.id}
              onClick={() => selectQ(q)}
              className={cn(
                'flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50',
                active?.id === q.id && 'bg-indigo-50/80 dark:bg-indigo-950/50'
              )}
            >
              <div className="min-w-0">
                <div className="truncate font-semibold text-slate-900 dark:text-slate-100">{q.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">{q.category}</div>
              </div>
              <DifficultyBadge difficulty={q.difficulty} />
            </button>
          ))}
        </Card>

        {active && (
          <div className="lg:col-span-8 space-y-4">
            <Card className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{active.title}</h2>
                <div className="flex items-center gap-2">
                  <Badge variant="indigo">{active.category}</Badge>
                  <DifficultyBadge difficulty={active.difficulty} />
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {active.question}
              </p>
            </Card>

            <SqlEditorPane
              value={sql}
              onChange={setSql}
              dataset={active.dataset}
              onRun={handleRun}
              onCheckAnswer={handleSubmit}
              checkLabel="Verify Answer"
              onResetQuery={() => setSql(active.starter_sql)}
              result={runResult}
              minHeight="140px"
            />

            <div className="flex items-center justify-between">
              <Button
                size="xs"
                variant="secondary"
                disabled={hintsShown >= active.hints.length}
                onClick={() => setHintsShown((h) => h + 1)}
              >
                <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                Hint ({hintsShown}/{active.hints.length})
              </Button>
              <Button size="xs" variant="ghost" onClick={() => setShowSolution((s) => !s)}>
                {showSolution ? 'Hide Solution' : 'Show Solution & Explanation'}
              </Button>
            </div>

            {hintsShown > 0 && (
              <div className="space-y-1.5">
                {active.hints.slice(0, hintsShown).map((h: string, i: number) => (
                  <div key={i} className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                    {h}
                  </div>
                ))}
              </div>
            )}

            {showSolution && (
              <Card className="p-4 space-y-2">
                <pre className="rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-100 whitespace-pre-wrap">
                  {active.solution_sql}
                </pre>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>Why interviewers ask this:</strong> {active.explanation}
                </p>
              </Card>
            )}

            {checkResult && (
              <Card
                className={cn(
                  'p-4 text-xs',
                  checkResult.is_correct
                    ? 'border-emerald-300 bg-emerald-50/50 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200'
                    : 'border-rose-300 bg-rose-50/50 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200'
                )}
              >
                <div className="font-bold">
                  {checkResult.is_correct ? '✓ Interview Solution Accepted!' : '✗ Keep Refining'}
                </div>
                <p className="mt-1">{checkResult.feedback}</p>
                {checkResult.is_correct && (
                  <p className="mt-1">
                    <strong>Key Takeaway:</strong> {checkResult.explanation}
                  </p>
                )}
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
