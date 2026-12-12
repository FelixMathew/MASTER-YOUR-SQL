import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, Clock, Search } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { Badge, Card, DifficultyBadge } from '../components/ui/Primitives';

export const CurriculumPage: React.FC = () => {
  const { modules, totalLessons, progress } = useAppStore();
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState<string>('All');
  const completedSet = new Set(progress?.completed_lesson_ids || []);

  const q = search.trim().toLowerCase();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Badge variant="indigo">12 Modules · {totalLessons} Interactive Lessons</Badge>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            Complete PostgreSQL Curriculum
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Every lesson teaches with real-life analogies, optional Tamil/Tanglish notes, live PostgreSQL queries, visual execution steps, hands-on Try-It checks, and quick quizzes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lessons..."
              className="rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          {['All', 'Beginner', 'Intermediate', 'Advanced'].map((d) => (
            <button
              key={d}
              onClick={() => setDifficulty(d)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                difficulty === d
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-5">
        {modules.map((mod) => {
          const visibleLessons = mod.lessons.filter((l) => {
            if (difficulty !== 'All' && l.difficulty !== difficulty) return false;
            if (q && !l.title.toLowerCase().includes(q) && !l.learning_objective.toLowerCase().includes(q)) {
              return false;
            }
            return true;
          });
          if (visibleLessons.length === 0) return null;
          const done = mod.lessons.filter((l) => completedSet.has(l.id)).length;

          return (
            <Card key={mod.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-indigo-600">
                      MODULE {String(mod.order).padStart(2, '0')}
                    </span>
                    <DifficultyBadge difficulty={mod.difficulty} />
                  </div>
                  <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-white">
                    {mod.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{mod.description}</p>
                </div>
                <div className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {done} / {mod.lessons.length} completed
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleLessons.map((lesson) => {
                  const isDone = completedSet.has(lesson.id);
                  return (
                    <Link
                      key={lesson.id}
                      to={`/learn/${lesson.slug}`}
                      className="flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-indigo-50/40 dark:hover:bg-slate-800/50"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        {isDone ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300 dark:text-slate-700" />
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {lesson.order}. {lesson.title}
                          </div>
                          <div className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                            {lesson.learning_objective}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" /> {lesson.estimated_minutes}m
                        </span>
                        <DifficultyBadge difficulty={lesson.difficulty} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
