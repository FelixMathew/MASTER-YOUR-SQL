import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Briefcase, Code2, Database, GraduationCap, Search, X } from 'lucide-react';
import { api } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { DifficultyBadge } from '../ui/Primitives';

export const CommandSearchModal: React.FC = () => {
  const { searchOpen, setSearchOpen } = useAppStore();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{
    lessons: any[];
    reference: any[];
    practice: any[];
    interview: any[];
    projects: any[];
  }>({ lessons: [], reference: [], practice: [], interview: [], projects: [] });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(!searchOpen);
      } else if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, setSearchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ lessons: [], reference: [], practice: [], interview: [], projects: [] });
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.globalSearch(trimmed);
        setResults(res);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [query, searchOpen]);

  if (!searchOpen) return null;

  const goTo = (path: string) => {
    setSearchOpen(false);
    setQuery('');
    navigate(path);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 pt-16 px-4 backdrop-blur-xs"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
          <Search className="mr-2.5 h-4 w-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 136 lessons, SQL keywords (JOIN, WINDOW, EXPLAIN), errors, practice..."
            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
          />
          <button
            onClick={() => setSearchOpen(false)}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-3 space-y-4">
          {!query.trim() && (
            <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Try searching: <span className="font-mono text-indigo-600">SELECT</span>,{' '}
              <span className="font-mono text-indigo-600">LEFT JOIN</span>,{' '}
              <span className="font-mono text-indigo-600">DENSE_RANK</span>,{' '}
              <span className="font-mono text-indigo-600">NULL</span>,{' '}
              <span className="font-mono text-indigo-600">EXPLAIN</span>
            </div>
          )}

          {loading && <div className="py-4 text-center text-xs text-slate-400">Searching...</div>}

          {results.lessons.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <GraduationCap className="h-3.5 w-3.5" /> Lessons
              </div>
              <div className="space-y-1">
                {results.lessons.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => goTo(`/learn/${l.slug}`)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-indigo-50 dark:hover:bg-slate-800"
                  >
                    <div>
                      <div className="font-medium text-slate-800 dark:text-slate-100">{l.title}</div>
                      <div className="text-[11px] text-slate-500">{l.module_title}</div>
                    </div>
                    <DifficultyBadge difficulty={l.difficulty} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.reference.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <BookOpen className="h-3.5 w-3.5" /> SQL Reference
              </div>
              <div className="space-y-1">
                {results.reference.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => goTo(`/reference?q=${encodeURIComponent(r.title)}`)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-indigo-50 dark:hover:bg-slate-800"
                  >
                    <div>
                      <div className="font-medium text-slate-800 dark:text-slate-100">{r.title}</div>
                      <div className="line-clamp-1 text-[11px] text-slate-500">{r.definition}</div>
                    </div>
                    <span className="text-[11px] text-indigo-600">{r.category}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.practice.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Code2 className="h-3.5 w-3.5" /> Practice Problems
              </div>
              <div className="space-y-1">
                {results.practice.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => goTo(`/practice?id=${p.id}`)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-indigo-50 dark:hover:bg-slate-800"
                  >
                    <div>
                      <div className="font-medium text-slate-800 dark:text-slate-100">{p.title}</div>
                      <div className="text-[11px] text-slate-500">{p.topic}</div>
                    </div>
                    <DifficultyBadge difficulty={p.difficulty} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.interview.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Briefcase className="h-3.5 w-3.5" /> Interview Questions
              </div>
              <div className="space-y-1">
                {results.interview.map((q) => (
                  <button
                    key={q.id}
                    onClick={() => goTo(`/interview?id=${q.id}`)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-indigo-50 dark:hover:bg-slate-800"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-100">{q.title}</span>
                    <DifficultyBadge difficulty={q.difficulty} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.projects.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <Database className="h-3.5 w-3.5" /> Guided Projects
              </div>
              <div className="space-y-1">
                {results.projects.map((p) => (
                  <button
                    key={p.slug}
                    onClick={() => goTo(`/projects/${p.slug}`)}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-indigo-50 dark:hover:bg-slate-800"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-100">{p.title}</span>
                    <DifficultyBadge difficulty={p.difficulty} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
