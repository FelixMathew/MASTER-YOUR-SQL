import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, BookOpen, Play, Search } from 'lucide-react';
import { api } from '../api/client';
import { Badge, Button, Card } from '../components/ui/Primitives';

export const ReferencePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [entries, setEntries] = useState<any[]>([]);

  useEffect(() => {
    api.getReference({ category: category || undefined, q: q || undefined }).then((res) => {
      setCategories(res.categories);
      setEntries(res.entries);
    });
  }, [category, q]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
            <BookOpen className="h-5 w-5 text-indigo-600" /> PostgreSQL Reference Book
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Searchable guide covering SQL keywords, operators, joins, window functions, PostgreSQL extras, and common error messages.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search keyword, error, function..."
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setCategory('')}
          className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
            category === ''
              ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
              : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900'
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
              category === cat
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {entries.map((entry) => (
          <Card key={entry.id} className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{entry.title}</h2>
                <Badge variant="indigo">{entry.category}</Badge>
              </div>
              <Link
                to={`/playground?dataset=${encodeURIComponent(entry.dataset)}&sql=${encodeURIComponent(entry.example)}`}
              >
                <Button size="xs" variant="secondary">
                  <Play className="h-3 w-3" /> Try Example in Playground
                </Button>
              </Link>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {entry.definition}
            </p>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-slate-100">
                <div className="mb-1 text-[10px] uppercase text-slate-400">Syntax</div>
                <pre className="whitespace-pre-wrap">{entry.syntax}</pre>
              </div>
              <div className="rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-emerald-300">
                <div className="mb-1 text-[10px] uppercase text-slate-400">Live Example</div>
                <pre className="whitespace-pre-wrap">{entry.example}</pre>
                <div className="mt-2 border-t border-slate-800 pt-1.5 text-[10.5px] text-slate-300">
                  Output: {entry.example_output}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-2.5 text-xs dark:border-amber-900/60 dark:bg-amber-950/20">
              <div className="mb-1 flex items-center gap-1 font-semibold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" /> Common Pitfalls
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300">
                {entry.common_mistakes.map((m: string, idx: number) => (
                  <li key={idx}>{m}</li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">Related lessons:</span>
              {entry.related_lessons.map((lid: string) => (
                <Link
                  key={lid}
                  to={`/learn/${lid}`}
                  className="rounded border border-slate-200 px-2 py-0.5 font-mono text-indigo-600 hover:bg-indigo-50 dark:border-slate-700 dark:text-indigo-400"
                >
                  {lid}
                </Link>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
