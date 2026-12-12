import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Code2,
  Database,
  FolderOpen,
  Search,
  Settings,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../ui/Primitives';

interface Props {
  activeLessonId?: string;
  onSelectLesson: (lessonIdOrSlug: string) => void;
}

export const CurriculumSidebar: React.FC<Props> = ({ activeLessonId, onSelectLesson }) => {
  const { modules, totalLessons, progress, refreshProgress } = useAppStore();
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'bookmarked'>('all');
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({ m01: true });

  const lessonStates = progress?.lesson_states || {};
  const completedSet = new Set(progress?.completed_lesson_ids || []);
  const bookmarkedSet = new Set(progress?.bookmarked_lesson_ids || []);

  // Automatically expand module containing the currently opened lesson
  useEffect(() => {
    if (!activeLessonId || !modules.length) return;
    const owner = modules.find((m) =>
      m.lessons.some((l) => l.id === activeLessonId || l.slug === activeLessonId)
    );
    if (owner) {
      setExpandedModules((prev) => ({ ...prev, [owner.id]: true }));
    }
  }, [activeLessonId, modules]);

  const toggleModule = (modId: string) => {
    setExpandedModules((prev) => ({ ...prev, [modId]: !prev[modId] }));
  };

  const toggleBookmark = async (e: React.MouseEvent, lessonId: string) => {
    e.stopPropagation();
    const isBookmarked = bookmarkedSet.has(lessonId);
    await api.updateProgress({ lesson_id: lessonId, bookmarked: !isBookmarked });
    await refreshProgress();
  };

  const q = search.trim().toLowerCase();

  return (
    <aside className="flex h-full flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950 select-none">
      {/* Header */}
      <div className="border-b border-slate-100 p-3 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
            <FolderOpen className="h-3.5 w-3.5 text-indigo-600" />
            <span>Course</span>
          </div>
          <span className="text-[11px] font-medium text-slate-400">{totalLessons} lessons</span>
        </div>

        {/* Search + Filter */}
        <div className="mt-2.5 flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter lessons..."
              className="w-full rounded-md border border-slate-200 bg-slate-50 py-1 pl-6 pr-2 text-xs text-slate-800 outline-none focus:border-indigo-400 focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            />
          </div>
          <button
            onClick={() => setFilterMode(filterMode === 'all' ? 'bookmarked' : 'all')}
            className={cn(
              'rounded-md border p-1.5 transition-colors',
              filterMode === 'bookmarked'
                ? 'border-amber-300 bg-amber-50 text-amber-600 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                : 'border-slate-200 bg-white text-slate-400 hover:text-slate-600 dark:border-slate-700 dark:bg-slate-900'
            )}
            title="Show bookmarked lessons only"
          >
            <Bookmark className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Expandable Chapters & Lessons */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
        {modules.map((mod) => {
          const filteredLessons = mod.lessons.filter((l) => {
            if (filterMode === 'bookmarked' && !bookmarkedSet.has(l.id)) return false;
            if (q && !l.title.toLowerCase().includes(q) && !mod.title.toLowerCase().includes(q)) {
              return false;
            }
            return true;
          });

          if ((q || filterMode === 'bookmarked') && filteredLessons.length === 0) return null;

          const doneCount = mod.lessons.filter((l) => completedSet.has(l.id)).length;
          const isOpen = q || filterMode === 'bookmarked' ? true : !!expandedModules[mod.id];

          return (
            <div key={mod.id} className="rounded-lg">
              <button
                onClick={() => toggleModule(mod.id)}
                className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-900"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  {isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  )}
                  <span className="font-mono text-[10px] font-semibold text-slate-400">
                    {String(mod.order).padStart(2, '0')}
                  </span>
                  <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                    {mod.title}
                  </span>
                </div>
                <span className="ml-2 shrink-0 font-mono text-[10px] text-slate-400">
                  {doneCount}/{mod.lessons.length}
                </span>
              </button>

              {isOpen && (
                <div className="ml-3 border-l border-slate-100 pl-2 py-0.5 space-y-0.5 dark:border-slate-800">
                  {filteredLessons.map((lesson) => {
                    const isActive =
                      activeLessonId === lesson.id || activeLessonId === lesson.slug;
                    const isDone = completedSet.has(lesson.id);
                    const isStarted = lessonStates[lesson.id]?.status === 'in_progress';
                    const isSaved = bookmarkedSet.has(lesson.id);

                    return (
                      <div
                        key={lesson.id}
                        onClick={() => onSelectLesson(lesson.slug)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') onSelectLesson(lesson.slug);
                        }}
                        className={cn(
                          'group flex cursor-pointer items-center justify-between gap-1.5 rounded-md px-2 py-1.5 text-[11.5px] transition-colors',
                          isActive
                            ? 'bg-indigo-50 font-medium text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-200'
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          {isDone ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          ) : isStarted ? (
                            <Circle className="h-3.5 w-3.5 shrink-0 fill-amber-100 text-amber-500" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-slate-700" />
                          )}
                          <span className="truncate">{lesson.title}</span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <span
                            className={cn(
                              'rounded px-1 text-[9px] font-medium',
                              lesson.difficulty === 'Beginner'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : lesson.difficulty === 'Intermediate'
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            )}
                          >
                            {lesson.difficulty.slice(0, 3)}
                          </span>
                          <button
                            onClick={(e) => toggleBookmark(e, lesson.id)}
                            className={cn(
                              'opacity-0 group-hover:opacity-100 transition-opacity',
                              isSaved && 'opacity-100 text-amber-500'
                            )}
                            title={isSaved ? 'Remove bookmark' : 'Bookmark lesson'}
                          >
                            <Bookmark
                              className={cn('h-3 w-3', isSaved && 'fill-amber-400 text-amber-500')}
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Quick Links & Overall Progress Bar */}
      <div className="border-t border-slate-100 p-3 space-y-2.5 dark:border-slate-800">
        <div className="grid grid-cols-2 gap-1 text-[11px]">
          <Link
            to="/practice"
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900"
          >
            <Code2 className="h-3 w-3 text-indigo-500" /> Practice
          </Link>
          <Link
            to="/interview"
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900"
          >
            <Briefcase className="h-3 w-3 text-indigo-500" /> Interview
          </Link>
          <Link
            to="/projects"
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900"
          >
            <Database className="h-3 w-3 text-indigo-500" /> Projects
          </Link>
          <Link
            to="/settings"
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900"
          >
            <Settings className="h-3 w-3 text-indigo-500" /> Settings
          </Link>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-600 dark:text-slate-400">Progress</span>
            <span className="font-mono text-slate-700 dark:text-slate-300">
              {progress?.completed_lessons || 0} / {progress?.total_lessons || totalLessons}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${progress?.completion_pct || 0}%` }}
            />
          </div>
        </div>
      </div>
    </aside>
  );
};
