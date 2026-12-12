import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Clock,
  Code2,
  Database,
  Flame,
  GraduationCap,
  Play,
  Target,
  Terminal,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { Badge, Button, Card, DifficultyBadge } from '../components/ui/Primitives';

export const DashboardPage: React.FC = () => {
  const { progress, modules, totalLessons } = useAppStore();

  const recommended = progress?.recommended_next_lesson || {
    id: 'm01-l01',
    slug: 'what-is-a-database-and-how-does-a-website-use-sql',
    title: 'What Is a Database, and How Does a Website Use SQL?',
    module_title: 'Database Foundations',
    difficulty: 'Beginner',
    learning_objective:
      'Understand what a database is, why websites rely on it instead of temporary memory, and how SQL acts as the messenger between an app and stored records.',
  };

  const completed = progress?.completed_lessons || 0;
  const total = progress?.total_lessons || totalLessons || 136;
  const remaining = Math.max(0, total - completed);
  const mins = Math.round((progress?.time_spent_seconds || 0) / 60);
  const hasStarted = completed > 0 || (progress?.total_practice_attempts || 0) > 0;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 space-y-6">
      {/* First-time & Recommended Lesson Card */}
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="indigo">
                {hasStarted ? 'Resume Learning' : 'Start From Zero — Lesson 1'}
              </Badge>
              <DifficultyBadge difficulty={recommended.difficulty} />
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {recommended.module_title}
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              {recommended.title}
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {recommended.learning_objective}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link to={`/learn/${recommended.slug}`}>
              <Button variant="primary" size="md" className="px-5 py-2.5 text-sm">
                <Play className="h-4 w-4 fill-current" />
                <span>{hasStarted ? 'Resume Lesson' : 'Start Learning'}</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/playground">
              <Button variant="secondary" size="md" className="py-2.5 text-sm">
                <Terminal className="h-4 w-4" />
                <span>SQL Playground</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Real overall progress bar */}
        <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              Course Completion ({completed} of {total} lessons completed · {remaining} remaining)
            </span>
            <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400">
              {progress?.completion_pct ?? 0}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${progress?.completion_pct ?? 0}%` }}
            />
          </div>
        </div>
      </Card>

      {/* Honest Metrics Grid (strictly backed by PostgreSQL app DB) */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Lessons Done</span>
            <GraduationCap className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {completed}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">of {total} total</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Learning Streak</span>
            <Flame className="h-4 w-4 text-orange-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {progress?.current_streak_days ?? 0}d
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">consecutive days</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Practice Solved</span>
            <Code2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {progress?.practice_problems_solved ?? 0}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {progress?.total_practice_attempts ?? 0} submissions
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Accuracy</span>
            <Target className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {progress?.accuracy_pct ?? 0}%
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">on practice runs</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Quiz Average</span>
            <Award className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {progress?.quiz_avg_pct ?? 0}%
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {progress?.quizzes_taken ?? 0} quiz attempts
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Time Spent</span>
            <Clock className="h-4 w-4 text-slate-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {mins}m
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">active study</div>
        </Card>
      </div>

      {/* Main Two-Column Section: Module Map + Activity & Weak Topics */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              12-Module PostgreSQL Roadmap
            </h2>
            <Link to="/curriculum" className="text-xs font-medium text-indigo-600 hover:underline">
              View full curriculum →
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {modules.map((mod) => {
              const mp = progress?.module_progress?.find((m) => m.module_id === mod.id);
              const firstLesson = mod.lessons[0];
              return (
                <Link
                  key={mod.id}
                  to={firstLesson ? `/learn/${firstLesson.slug}` : '/curriculum'}
                  className="group rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-indigo-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                      MODULE {String(mod.order).padStart(2, '0')}
                    </span>
                    <DifficultyBadge difficulty={mod.difficulty} />
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-slate-900 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-300">
                    {mod.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    {mod.description}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{mod.lessons.length} lessons</span>
                    <span className="font-mono">
                      {mp?.completed || 0}/{mod.lessons.length} done
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Right Column: Practice, Projects, Weakest Topics, Activity */}
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Quick Practice & Tools</h2>
            <div className="grid gap-2">
              <Link
                to="/practice"
                className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
              >
                <span className="flex items-center gap-2 font-medium">
                  <Code2 className="h-4 w-4 text-emerald-600" /> 36 SQL Practice Problems
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>
              <Link
                to="/projects"
                className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
              >
                <span className="flex items-center gap-2 font-medium">
                  <Database className="h-4 w-4 text-indigo-600" /> 5 Real-World Database Projects
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>
              <Link
                to="/interview"
                className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
              >
                <span className="flex items-center gap-2 font-medium">
                  <Briefcase className="h-4 w-4 text-amber-600" /> SQL Interview Preparation
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>
              <Link
                to="/reference"
                className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
              >
                <span className="flex items-center gap-2 font-medium">
                  <BookOpen className="h-4 w-4 text-slate-600 dark:text-slate-300" /> PostgreSQL Reference Book
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </Link>
            </div>
          </Card>

          <Card className="p-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Weakest Topics</h2>
            {progress?.weakest_topics && progress.weakest_topics.length > 0 ? (
              <div className="mt-3 space-y-2">
                {progress.weakest_topics.map((wt) => (
                  <div key={wt.topic} className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 dark:text-slate-300">{wt.topic}</span>
                    <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                      {wt.accuracy_pct}% ({wt.correct}/{wt.attempts})
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                Solve practice problems or quizzes to identify topics needing extra review.
              </p>
            )}
          </Card>

          <Card className="p-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Recent Activity</h2>
            {progress?.recent_activity && progress.recent_activity.length > 0 ? (
              <div className="mt-3 space-y-2">
                {progress.recent_activity.map((act, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 truncate text-slate-700 dark:text-slate-300">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span className="truncate">{act.title}</span>
                    </span>
                    <Badge variant="default" className="shrink-0 capitalize">
                      {act.status.replace('_', ' ')}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                No activity recorded yet. Start Lesson 1 to begin tracking your real progress!
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
