import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { Card } from '../components/ui/Primitives';

export const AnalyticsPage: React.FC = () => {
  const { progress } = useAppStore();

  const moduleData = (progress?.module_progress || []).map((m) => ({
    name: m.module_id.toUpperCase(),
    fullTitle: m.title,
    completed: m.completed,
    remaining: Math.max(0, m.total - m.completed),
    pct: m.pct,
  }));

  const topicData = progress?.topic_breakdown || [];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
          <BarChart3 className="h-5 w-5 text-indigo-600" /> Learning Progress Analytics
        </h1>
        <p className="text-xs text-slate-500">
          Real-time statistics persisted in your SQL Mastery Lab PostgreSQL application database—never fabricated.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs text-slate-500">Overall Completion</div>
          <div className="mt-1 font-mono text-2xl font-bold text-indigo-600">
            {progress?.completion_pct ?? 0}%
          </div>
          <div className="text-[11px] text-slate-400">
            {progress?.completed_lessons ?? 0} / {progress?.total_lessons ?? 136} lessons
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">Practice Accuracy</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-600">
            {progress?.accuracy_pct ?? 0}%
          </div>
          <div className="text-[11px] text-slate-400">
            {progress?.practice_problems_solved ?? 0} problems solved
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">Quiz Average</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-600">
            {progress?.quiz_avg_pct ?? 0}%
          </div>
          <div className="text-[11px] text-slate-400">
            {progress?.quizzes_taken ?? 0} quiz attempts
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">Project Checkpoints</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white">
            {progress?.project_checkpoints_completed ?? 0} / 20
          </div>
          <div className="text-[11px] text-slate-400">across 5 guided projects</div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
            Module Completion Progress (%)
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={moduleData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="pct" name="Completed %" fill="#4F46E5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
            Topic Accuracy Breakdown (%)
          </h2>
          {topicData.length === 0 ? (
            <div className="flex h-72 items-center justify-center text-center text-xs text-slate-400">
              Complete practice exercises or quizzes to populate live topic accuracy charts.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topicData} layout="vertical" margin={{ left: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="topic" type="category" width={110} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="accuracy_pct" name="Accuracy %" fill="#10B981" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
