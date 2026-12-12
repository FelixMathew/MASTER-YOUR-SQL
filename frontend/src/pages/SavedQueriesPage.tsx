import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Copy, Play, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { Badge, Button, Card } from '../components/ui/Primitives';
import type { SavedQueryItem } from '../types';

export const SavedQueriesPage: React.FC = () => {
  const [queries, setQueries] = useState<SavedQueryItem[]>([]);
  const [history, setHistory] = useState<any[]>([]);

  const load = async () => {
    const [sq, qh] = await Promise.all([api.getSavedQueries(), api.getQueryHistory()]);
    setQueries(sq.queries || []);
    setHistory(qh.history || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id: number) => {
    await api.deleteSavedQuery(id);
    await load();
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
          <Bookmark className="h-5 w-5 text-indigo-600" /> Saved Queries & History
        </h1>
        <p className="text-xs text-slate-500">
          Reopen your bookmarked SQL snippets or recent query runs directly in the Playground.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Saved Snippets</h2>
          {queries.length === 0 ? (
            <Card className="p-6 text-center text-xs text-slate-500">
              No saved queries yet. Click <strong>Save</strong> inside any SQL editor!
            </Card>
          ) : (
            queries.map((q) => (
              <Card key={q.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{q.title}</span>
                    <Badge variant="indigo">{q.dataset}</Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => navigator.clipboard.writeText(q.sql_text)}
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                    <Link to={`/playground?dataset=${encodeURIComponent(q.dataset)}&sql=${encodeURIComponent(q.sql_text)}`}>
                      <Button size="xs" variant="secondary">
                        <Play className="h-3 w-3" /> Open
                      </Button>
                    </Link>
                    <Button size="xs" variant="ghost" onClick={() => handleDelete(q.id)}>
                      <Trash2 className="h-3 w-3 text-rose-500" />
                    </Button>
                  </div>
                </div>
                {q.notes && <p className="text-xs text-slate-500">{q.notes}</p>}
                <pre className="overflow-x-auto rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-slate-100">
                  {q.sql_text}
                </pre>
              </Card>
            ))
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Recent Executions</h2>
          {history.length === 0 ? (
            <Card className="p-6 text-center text-xs text-slate-500">No executions recorded yet.</Card>
          ) : (
            history.slice(0, 12).map((h) => (
              <Card key={h.id} className="p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="indigo">{h.dataset}</Badge>
                    <Badge variant={h.succeeded ? 'emerald' : 'rose'}>
                      {h.succeeded ? `${h.row_count} rows` : 'Error'}
                    </Badge>
                  </div>
                  <Link
                    to={`/playground?dataset=${encodeURIComponent(h.dataset)}&sql=${encodeURIComponent(h.sql_text)}`}
                    className="text-indigo-600 hover:underline font-medium"
                  >
                    Open in Playground →
                  </Link>
                </div>
                <pre className="overflow-x-auto font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {h.sql_text}
                </pre>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
