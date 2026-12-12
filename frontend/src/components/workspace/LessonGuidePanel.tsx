import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Lightbulb,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import type { LessonDetail, LessonStep, PracticeSubmitResponse, SqlExecuteResponse } from '../../types';
import { Badge, Button, cn, DifficultyBadge } from '../ui/Primitives';
import { SqlEditorPane } from './SqlEditorPane';

interface Props {
  lesson: LessonDetail;
  stepIndex: number;
  currentStep: LessonStep;
  onPrevStep: () => void;
  onNextStep: () => void;
  sqlText: string;
  onSqlChange: (sql: string) => void;
  onRunSql: () => void;
  onResetQuery: () => void;
  onResetDatabase: () => void;
  runningSql: boolean;
  result: SqlExecuteResponse | null;
  onNavigateLesson: (lessonId: string) => void;
}

export const LessonGuidePanel: React.FC<Props> = ({
  lesson,
  stepIndex,
  currentStep,
  onPrevStep,
  onNextStep,
  sqlText,
  onSqlChange,
  onRunSql,
  onResetQuery,
  onResetDatabase,
  runningSql,
  result,
  onNavigateLesson,
}) => {
  const { language, progress, refreshProgress } = useAppStore();
  const [activeTab, setActiveTab] = useState<'guide' | 'concepts' | 'try' | 'quiz'>('guide');

  // Try It state
  const [trySql, setTrySql] = useState(lesson.try_it_starter_sql);
  const [hintsShown, setHintsShown] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [checkingTryIt, setCheckingTryIt] = useState(false);
  const [tryItResult, setTryItResult] = useState<PracticeSubmitResponse | null>(null);

  // Quiz state
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // Sync Try It starter when switching lessons
  React.useEffect(() => {
    setTrySql(lesson.try_it_starter_sql);
    setHintsShown(0);
    setShowSolution(false);
    setTryItResult(null);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setActiveTab('guide');
  }, [lesson.id, lesson.try_it_starter_sql]);

  const lessonState = progress?.lesson_states?.[lesson.id];
  const isCompleted = lessonState?.status === 'completed';
  const tryPassed = lessonState?.try_it_passed || !!tryItResult?.is_correct;
  const quizAllAnswered = lesson.quick_quiz.every((q) => quizAnswers[q.id] !== undefined);
  const quizCorrectCount = lesson.quick_quiz.filter((q) => quizAnswers[q.id] === q.correct_index).length;
  const quizPassed =
    lessonState?.quiz_passed ||
    (quizSubmitted && quizCorrectCount >= Math.max(1, lesson.quick_quiz.length - 1));

  const nextStep = lesson.steps[stepIndex + 1];

  const handleCheckTryIt = async () => {
    setCheckingTryIt(true);
    try {
      const res = await api.checkTryIt(lesson.id, trySql);
      setTryItResult(res);
      await refreshProgress();
    } catch (err: any) {
      setTryItResult({
        is_correct: false,
        feedback: err.message || 'Check failed',
        execution_ms: 0,
        user_columns: [],
        user_rows: [],
        expected_columns: [],
        expected_rows: [],
        hidden_checks_passed: 0,
        hidden_checks_total: 1,
      });
    } finally {
      setCheckingTryIt(false);
    }
  };

  const handleSubmitQuiz = async () => {
    setQuizSubmitted(true);
    const passed = quizCorrectCount >= Math.max(1, lesson.quick_quiz.length - 1);
    if (passed) {
      await api.updateProgress({ lesson_id: lesson.id, quiz_passed: true });
      await refreshProgress();
    }
  };

  const handleMarkComplete = async () => {
    await api.updateProgress({
      lesson_id: lesson.id,
      status: 'completed',
      current_step: lesson.steps.length,
    });
    await refreshProgress();
  };

  return (
    <aside className="flex h-full flex-col border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      {/* Lesson Title & Sub-Navigation Tabs */}
      <div className="border-b border-slate-100 px-3.5 pt-3 pb-2 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Module {lesson.module_order} · {lesson.module_title}
          </span>
          <DifficultyBadge difficulty={lesson.difficulty} />
        </div>
        <h2 className="mt-1 text-sm font-bold leading-snug text-slate-900 dark:text-slate-100">
          {lesson.title}
        </h2>

        {/* Tabs */}
        <div className="mt-2.5 grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-0.5 text-[11px] font-medium dark:bg-slate-900">
          {[
            { id: 'guide', label: 'Step Guide' },
            { id: 'concepts', label: 'Learn A-Z' },
            { id: 'try', label: tryPassed ? 'Try It ✓' : 'Try It' },
            { id: 'quiz', label: quizPassed ? 'Quiz ✓' : 'Quiz' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={cn(
                'rounded-md py-1 text-center transition-colors',
                activeTab === t.id
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Guide / Concepts / Try It / Quiz Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
        {activeTab === 'guide' && (
          <>
            {/* Step header matching screenshot */}
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                STEP {currentStep.step_number} / {lesson.steps.length}
              </span>
              <Badge variant="indigo">{currentStep.phase}</Badge>
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {currentStep.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {currentStep.explanation}
              </p>

              {language === 'en_ta' && (currentStep.tamil_explanation || lesson.tamil_explanation) && (
                <div className="mt-2.5 rounded-lg border border-indigo-100 bg-indigo-50/60 p-2.5 text-xs leading-relaxed text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
                  <span className="font-semibold">தமிழ் / Tanglish: </span>
                  {currentStep.tamil_explanation || lesson.tamil_explanation}
                </div>
              )}
            </div>

            {/* Back / Next Step buttons matching screenshot */}
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="md"
                onClick={onPrevStep}
                disabled={stepIndex === 0}
                className="shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={onNextStep}
                disabled={stepIndex >= lesson.steps.length - 1}
                className="flex-1 justify-between truncate"
              >
                <span className="truncate">
                  {nextStep ? `Next: ${nextStep.title}` : 'Final Step Reached'}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </Button>
            </div>
            <div className="text-center text-[10.5px] text-slate-400">
              <kbd className="rounded border border-slate-200 px-1 dark:border-slate-700">←</kbd>{' '}
              <kbd className="rounded border border-slate-200 px-1 dark:border-slate-700">→</kbd> step ·{' '}
              <kbd className="rounded border border-slate-200 px-1 dark:border-slate-700">R</kbd> replay ·{' '}
              <kbd className="rounded border border-slate-200 px-1 dark:border-slate-700">Space</kbd> autoplay
            </div>

            {/* Result set summary matching screenshot */}
            {result?.ok && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Result set
                  </span>
                  <Badge variant="slate" className="font-mono">
                    {result.row_count} row{result.row_count === 1 ? '' : 's'}
                  </Badge>
                </div>
                <div className="max-h-36 overflow-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
                  <table className="w-full text-left text-[10.5px]">
                    <thead className="border-b border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-900">
                      <tr>
                        {result.columns.slice(0, 5).map((col) => (
                          <th key={col} className="px-2 py-1 font-mono text-[9.5px] uppercase text-slate-400">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {result.rows.slice(0, 6).map((row, i) => (
                        <tr key={i}>
                          {row.slice(0, 5).map((cell, j) => (
                            <td key={j} className="max-w-[100px] truncate px-2 py-1 font-mono text-slate-700 dark:text-slate-300">
                              {cell === null ? 'NULL' : String(cell)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'concepts' && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-300">
                <BookOpen className="h-3.5 w-3.5" /> 1. Learning Objective
              </div>
              <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                {lesson.learning_objective}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="mb-1 font-semibold text-slate-900 dark:text-slate-100">
                2. Real-Life Analogy
              </div>
              <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                {lesson.real_life_analogy}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="mb-1 font-semibold text-slate-900 dark:text-slate-100">
                3. Simple Definition
              </div>
              <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                {lesson.simple_definition}
              </p>
            </div>

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 dark:border-indigo-900 dark:bg-indigo-950/30">
              <div className="mb-1 font-semibold text-indigo-800 dark:text-indigo-300">
                4. Tamil / Tanglish Explanation
              </div>
              <p className="leading-relaxed text-indigo-950 dark:text-indigo-200">
                {lesson.tamil_explanation}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="mb-1.5 font-semibold text-slate-900 dark:text-slate-100">
                5. Line-by-Line SQL Breakdown
              </div>
              <div className="space-y-2">
                {lesson.line_explanations.map((le, i) => (
                  <div key={i} className="rounded-lg bg-slate-50 p-2 dark:bg-slate-900">
                    <div className="font-mono text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      {le.clause}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                      {le.meaning}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="mb-1 font-semibold text-slate-900 dark:text-slate-100">
                6. Why This Result?
              </div>
              <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                {lesson.why_this_result}
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-900/60 dark:bg-amber-950/20">
              <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" /> 7. Common Mistakes
              </div>
              <div className="space-y-2">
                {lesson.common_mistakes.map((cm, i) => (
                  <div key={i} className="rounded-lg bg-white p-2 text-[11px] dark:bg-slate-900">
                    <div className="font-mono text-rose-700 dark:text-rose-400">{cm.wrong_sql}</div>
                    <div className="mt-1 text-slate-600 dark:text-slate-300">{cm.error_explanation}</div>
                    <div className="mt-1 font-mono text-emerald-700 dark:text-emerald-400">
                      Fix: {cm.fixed_sql}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-900 dark:bg-emerald-950/20">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" /> Lesson Summary
              </div>
              <p className="leading-relaxed text-emerald-950 dark:text-emerald-200">
                {lesson.lesson_summary}
              </p>
            </div>
          </div>
        )}

        {activeTab === 'try' && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3 dark:border-indigo-900 dark:bg-indigo-950/30">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-indigo-800 dark:text-indigo-200">
                <Terminal className="h-3.5 w-3.5" /> Try It Yourself
              </div>
              <p className="leading-relaxed text-slate-700 dark:text-slate-200">
                {lesson.try_it_prompt}
              </p>
            </div>

            <SqlEditorPane
              value={trySql}
              onChange={setTrySql}
              dataset={lesson.dataset}
              onRun={handleCheckTryIt}
              onCheckAnswer={handleCheckTryIt}
              checkLabel="Check Answer"
              onResetQuery={() => {
                setTrySql(lesson.try_it_starter_sql);
                setTryItResult(null);
              }}
              onResetDatabase={onResetDatabase}
              checking={checkingTryIt}
              running={checkingTryIt}
              minHeight="120px"
              compact
            />

            {/* Progressive Hints */}
            <div className="flex items-center justify-between">
              <Button
                size="xs"
                variant="secondary"
                onClick={() => setHintsShown((h) => Math.min(lesson.hints.length, h + 1))}
                disabled={hintsShown >= lesson.hints.length}
              >
                <Lightbulb className="h-3 w-3 text-amber-500" />
                Show Hint ({hintsShown}/{lesson.hints.length})
              </Button>
              <Button
                size="xs"
                variant="ghost"
                onClick={() => setShowSolution((s) => !s)}
              >
                {showSolution ? 'Hide Solution' : 'Reveal Solution'}
              </Button>
            </div>

            {hintsShown > 0 && (
              <div className="space-y-1.5">
                {lesson.hints.slice(0, hintsShown).map((hint, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                  >
                    <strong>Hint {idx + 1}:</strong> {hint}
                  </div>
                ))}
              </div>
            )}

            {showSolution && (
              <div className="rounded-lg border border-slate-200 bg-slate-900 p-2.5 font-mono text-[11px] text-slate-100">
                <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
                  <span>Reference Solution</span>
                  <button
                    onClick={() => setTrySql(lesson.try_it_solution_sql)}
                    className="text-indigo-400 hover:underline"
                  >
                    Load into editor
                  </button>
                </div>
                <pre className="whitespace-pre-wrap">{lesson.try_it_solution_sql}</pre>
              </div>
            )}

            {tryItResult && (
              <div
                className={cn(
                  'rounded-xl border p-3 text-xs',
                  tryItResult.is_correct
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                )}
              >
                <div className="font-semibold">
                  {tryItResult.is_correct ? '✓ Correct Answer!' : '✗ Not quite yet'}
                </div>
                <p className="mt-1">{tryItResult.feedback}</p>
                {tryItResult.error_message && (
                  <p className="mt-1 font-mono text-[11px]">{tryItResult.error_message}</p>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'quiz' && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                <HelpCircle className="h-4 w-4 text-indigo-600" />
                Quick Check ({lesson.quick_quiz.length} questions)
              </div>
              {quizSubmitted && (
                <Badge variant={quizPassed ? 'emerald' : 'amber'}>
                  {quizCorrectCount}/{lesson.quick_quiz.length}
                </Badge>
              )}
            </div>

            {lesson.quick_quiz.map((q, qIdx) => {
              const selected = quizAnswers[q.id];
              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200 p-3 space-y-2 dark:border-slate-800"
                >
                  <div className="font-medium text-slate-800 dark:text-slate-100">
                    {qIdx + 1}. {q.prompt}
                  </div>
                  <div className="space-y-1">
                    {q.options.map((opt, optIdx) => {
                      const isSel = selected === optIdx;
                      const isRight = q.correct_index === optIdx;
                      return (
                        <button
                          key={optIdx}
                          onClick={() => {
                            setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                            setQuizSubmitted(false);
                          }}
                          className={cn(
                            'flex w-full items-center rounded-lg border px-2.5 py-1.5 text-left text-[11.5px] transition-colors',
                            quizSubmitted
                              ? isRight
                                ? 'border-emerald-400 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                                : isSel
                                ? 'border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                                : 'border-slate-200 dark:border-slate-800'
                              : isSel
                              ? 'border-indigo-500 bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200'
                              : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900'
                          )}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizSubmitted && (
                    <div className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                      <strong>{q.concept}:</strong> {q.explanation}
                    </div>
                  )}
                </div>
              );
            })}

            <Button
              variant="primary"
              className="w-full"
              disabled={!quizAllAnswered}
              onClick={handleSubmitQuiz}
            >
              Submit Quick Quiz
            </Button>
          </div>
        )}

        {/* Interactive SQL Editor always accessible at bottom of Guide tab (matching screenshot!) */}
        {activeTab === 'guide' && (
          <SqlEditorPane
            value={sqlText}
            onChange={onSqlChange}
            dataset={lesson.dataset}
            onRun={onRunSql}
            onResetQuery={onResetQuery}
            onResetDatabase={onResetDatabase}
            running={runningSql}
            result={result}
            minHeight="95px"
            compact
          />
        )}
      </div>

      {/* Footer: Completion Check + Previous / Next Lesson */}
      <div className="border-t border-slate-200 bg-slate-50/80 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <span className={cn(tryPassed ? 'text-emerald-600 font-semibold' : '')}>
              {tryPassed ? '✓ Try-It' : '○ Try-It'}
            </span>
            <span>·</span>
            <span className={cn(quizPassed ? 'text-emerald-600 font-semibold' : '')}>
              {quizPassed ? '✓ Quiz' : '○ Quiz'}
            </span>
          </div>

          <Button
            size="xs"
            variant={isCompleted ? 'success' : 'secondary'}
            onClick={handleMarkComplete}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{isCompleted ? 'Completed' : 'Mark Complete'}</span>
          </Button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button
            size="xs"
            variant="ghost"
            disabled={!lesson.prev_lesson_id}
            onClick={() => lesson.prev_lesson_id && onNavigateLesson(lesson.prev_lesson_id)}
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev Lesson
          </Button>
          <Button
            size="xs"
            variant="secondary"
            disabled={!lesson.next_lesson_id}
            onClick={() => lesson.next_lesson_id && onNavigateLesson(lesson.next_lesson_id)}
          >
            Next Lesson <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </aside>
  );
};
