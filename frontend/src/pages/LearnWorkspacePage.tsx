import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { api } from '../api/client';
import { CurriculumSidebar } from '../components/workspace/CurriculumSidebar';
import { LessonGuidePanel } from '../components/workspace/LessonGuidePanel';
import { SqlVisualizerCanvas } from '../components/workspace/SqlVisualizerCanvas';
import { cn } from '../components/ui/Primitives';
import { useAppStore } from '../store/useAppStore';
import type { LessonDetail, SqlExecuteResponse } from '../types';

export const LearnWorkspacePage: React.FC = () => {
  const { lessonSlug } = useParams();
  const navigate = useNavigate();
  const { fullscreenWorkspace, sidebarCollapsed, setSidebarCollapsed, refreshProgress } =
    useAppStore();

  const targetKey = lessonSlug || 'm01-l01';
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [loadingLesson, setLoadingLesson] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(false);

  const [sqlText, setSqlText] = useState('');
  const [userEditedQuery, setUserEditedQuery] = useState(false);
  const [runningSql, setRunningSql] = useState(false);
  const [result, setResult] = useState<SqlExecuteResponse | null>(null);

  // Mobile panel tab switcher
  const [mobileTab, setMobileTab] = useState<'course' | 'visualizer' | 'guide'>('visualizer');

  // Resizable panel widths on desktop (px)
  const [leftWidth, setLeftWidth] = useState(268);
  const [rightWidth, setRightWidth] = useState(405);
  const resizingRef = useRef<'left' | 'right' | null>(null);

  // Load lesson + execute initial PostgreSQL query for real source/result state
  useEffect(() => {
    let active = true;
    setLoadingLesson(true);
    setAutoplay(false);
    setUserEditedQuery(false);

    (async () => {
      try {
        const data = await api.getLesson(targetKey);
        if (!active) return;
        setLesson(data);
        setStepIndex(0);
        setSqlText(data.sql_query);

        // Mark lesson started & execute real query against PostgreSQL
        api.updateProgress({ lesson_id: data.id, current_step: 1 }).catch(() => {});

        const execRes = await api.executeSql({
          sql: data.sql_query,
          dataset: data.dataset,
          lesson_id: data.id,
          preview_rollback: true,
        });
        if (!active) return;
        setResult(execRes);
      } finally {
        if (active) setLoadingLesson(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [targetKey]);

  const handleRunSql = useCallback(async () => {
    if (!lesson || !sqlText.trim()) return;
    setRunningSql(true);
    setUserEditedQuery(true);
    try {
      const execRes = await api.executeSql({
        sql: sqlText,
        dataset: lesson.dataset,
        lesson_id: lesson.id,
        capture_diff: true,
      });
      setResult(execRes);
    } finally {
      setRunningSql(false);
    }
  }, [lesson, sqlText]);

  const handleResetQuery = useCallback(async () => {
    if (!lesson) return;
    setSqlText(lesson.sql_query);
    setUserEditedQuery(false);
    const execRes = await api.executeSql({
      sql: lesson.sql_query,
      dataset: lesson.dataset,
      lesson_id: lesson.id,
      preview_rollback: true,
    });
    setResult(execRes);
  }, [lesson]);

  const handleResetDatabase = useCallback(async () => {
    if (!lesson) return;
    await api.resetDatabase(lesson.dataset);
    const execRes = await api.executeSql({
      sql: sqlText || lesson.sql_query,
      dataset: lesson.dataset,
      lesson_id: lesson.id,
      preview_rollback: true,
    });
    setResult(execRes);
  }, [lesson, sqlText]);

  // Step changes & persistence
  const selectStep = useCallback(
    (idx: number) => {
      if (!lesson) return;
      const clamped = Math.max(0, Math.min(lesson.steps.length - 1, idx));
      setStepIndex(clamped);
      api.updateProgress({ lesson_id: lesson.id, current_step: clamped + 1 }).catch(() => {});
    },
    [lesson]
  );

  // Autoplay timer
  useEffect(() => {
    if (!autoplay || !lesson) return;
    const timer = setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= lesson.steps.length - 1) {
          setAutoplay(false);
          return prev;
        }
        return prev + 1;
      });
    }, 2400);
    return () => clearInterval(timer);
  }, [autoplay, lesson]);

  // Track study time every 30s
  useEffect(() => {
    if (!lesson) return;
    const timer = setInterval(() => {
      api.updateProgress({ lesson_id: lesson.id, time_spent_delta: 30 }).then(() => {
        refreshProgress();
      }).catch(() => {});
    }, 30000);
    return () => clearInterval(timer);
  }, [lesson, refreshProgress]);

  // Keyboard navigation (← / → step, R replay, Space autoplay) outside editors/inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input, textarea, select, [contenteditable="true"], .cm-editor')) {
        return;
      }
      if (!lesson) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        selectStep(stepIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        selectStep(stepIndex - 1);
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        setAutoplay(false);
        selectStep(0);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setAutoplay((a) => !a);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lesson, stepIndex, selectStep]);

  // Desktop horizontal drag resizers
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!resizingRef.current) return;
      if (resizingRef.current === 'left') {
        setLeftWidth(Math.min(380, Math.max(210, e.clientX)));
      } else if (resizingRef.current === 'right') {
        setRightWidth(Math.min(580, Math.max(320, window.innerWidth - e.clientX)));
      }
    };
    const onMouseUp = () => {
      resizingRef.current = null;
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  if (loadingLesson || !lesson) {
    return (
      <div className="flex flex-1 items-center justify-center p-10 text-sm text-slate-500">
        Loading interactive SQL lesson from PostgreSQL...
      </div>
    );
  }

  const currentStep = lesson.steps[stepIndex] || lesson.steps[0];
  const hideLeft = fullscreenWorkspace || sidebarCollapsed;

  return (
    <div className="flex h-[calc(100vh-52px)] flex-col overflow-hidden">
      {/* Mobile / Tablet Panel Tabs */}
      <div className="flex border-b border-slate-200 bg-white px-2 py-1.5 lg:hidden dark:border-slate-800 dark:bg-slate-950">
        {[
          { id: 'course', label: 'Curriculum' },
          { id: 'visualizer', label: 'SQL Visualizer' },
          { id: 'guide', label: 'Lesson & Editor' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setMobileTab(t.id as any)}
            className={cn(
              'flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors',
              mobileTab === t.id
                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                : 'text-slate-500'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Three-Panel Desktop + Mobile Tab Container */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* LEFT SIDEBAR */}
        <div
          style={{ width: hideLeft ? 0 : leftWidth }}
          className={cn(
            'shrink-0 overflow-hidden transition-[width] duration-150',
            mobileTab === 'course' ? 'block !w-full lg:!w-auto' : 'hidden lg:block',
            hideLeft && 'lg:hidden'
          )}
        >
          <CurriculumSidebar
            activeLessonId={lesson.id}
            onSelectLesson={(slugOrId) => {
              navigate(`/learn/${slugOrId}`);
              setMobileTab('visualizer');
            }}
          />
        </div>

        {/* Left Resize Handle */}
        {!hideLeft && (
          <div
            onMouseDown={() => {
              resizingRef.current = 'left';
            }}
            className="hidden lg:block w-1 cursor-col-resize bg-transparent hover:bg-indigo-400/50 transition-colors"
            title="Drag to resize sidebar"
          />
        )}

        {/* CENTER WORKSPACE */}
        <div
          className={cn(
            'relative flex-1 min-w-0 overflow-hidden',
            mobileTab === 'visualizer' ? 'block' : 'hidden lg:block'
          )}
        >
          {/* Sidebar collapse toggle button */}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden lg:flex absolute left-2.5 top-12 z-20 rounded-lg border border-slate-200 bg-white/90 p-1.5 text-slate-600 shadow-xs hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            title={hideLeft ? 'Show course sidebar' : 'Hide course sidebar'}
          >
            {hideLeft ? <PanelLeftOpen className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
          </button>

          <SqlVisualizerCanvas
            lesson={lesson}
            currentStep={currentStep}
            stepIndex={stepIndex}
            totalSteps={lesson.steps.length}
            onSelectStep={selectStep}
            autoplay={autoplay}
            onToggleAutoplay={() => setAutoplay((a) => !a)}
            onReplay={() => {
              setAutoplay(false);
              selectStep(0);
            }}
            result={result}
            userEditedQuery={userEditedQuery}
            onResetDatabase={handleResetDatabase}
          />
        </div>

        {/* Right Resize Handle */}
        <div
          onMouseDown={() => {
            resizingRef.current = 'right';
          }}
          className="hidden lg:block w-1 cursor-col-resize bg-transparent hover:bg-indigo-400/50 transition-colors"
          title="Drag to resize lesson panel"
        />

        {/* RIGHT GUIDE + SQL PANEL */}
        <div
          style={{ width: rightWidth }}
          className={cn(
            'shrink-0 overflow-hidden',
            mobileTab === 'guide' ? 'block !w-full lg:!w-auto' : 'hidden lg:block'
          )}
        >
          <LessonGuidePanel
            lesson={lesson}
            stepIndex={stepIndex}
            currentStep={currentStep}
            onPrevStep={() => selectStep(stepIndex - 1)}
            onNextStep={() => selectStep(stepIndex + 1)}
            sqlText={sqlText}
            onSqlChange={(val) => setSqlText(val)}
            onRunSql={handleRunSql}
            onResetQuery={handleResetQuery}
            onResetDatabase={handleResetDatabase}
            runningSql={runningSql}
            result={result}
            onNavigateLesson={(nextId) => navigate(`/learn/${nextId}`)}
          />
        </div>
      </div>
    </div>
  );
};
