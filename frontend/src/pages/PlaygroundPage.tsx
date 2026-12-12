import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, Database, Download, History, RotateCcw, Table2 } from 'lucide-react';
import { api } from '../api/client';
import { ExplainPlanTree } from '../components/workspace/ExplainPlanTree';
import { SqlEditorPane } from '../components/workspace/SqlEditorPane';
import { Badge, Button, Card, cn } from '../components/ui/Primitives';
import type { SqlExecuteResponse } from '../types';

const DATASETS = [
  { key: 'trail_base', label: 'Trail Gear (Beginner)' },
  { key: 'ecommerce', label: 'E-Commerce Store' },
  { key: 'college', label: 'College Management' },
  { key: 'banking', label: 'Banking Ledger' },
  { key: 'employees', label: 'Employees & HR' },
  { key: 'sales', label: 'Sales & 5k Events' },
  { key: 'sandbox', label: 'Blank Sandbox (DDL)' },
];

const DEFAULT_QUERIES: Record<string, string> = {
  trail_base: 'SELECT * FROM gear_catalog ORDER BY record_id;',
  ecommerce: 'SELECT p.product_name, c.category_name, p.price FROM products p JOIN categories c ON c.category_id = p.category_id ORDER BY p.price DESC;',
  college: 'SELECT s.full_name, d.department_name, s.gpa FROM students s JOIN departments d ON d.department_id = s.department_id ORDER BY s.gpa DESC NULLS LAST;',
  banking: 'SELECT a.account_number, c.full_name, a.account_type, a.balance FROM accounts a JOIN customers c ON c.customer_id = a.customer_id ORDER BY a.account_id;',
  employees: 'SELECT full_name, department_id, salary, DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) AS dept_rank FROM employees;',
  sales: "EXPLAIN (ANALYZE, BUFFERS)\nSELECT region_code, COUNT(*), ROUND(SUM(amount), 2) AS total_rev FROM sales_events WHERE event_date >= '2026-01-01' GROUP BY region_code;",
  sandbox: 'CREATE TABLE IF NOT EXISTS my_tasks (\n    task_id INTEGER PRIMARY KEY,\n    title TEXT NOT NULL,\n    done BOOLEAN DEFAULT FALSE\n);\nINSERT INTO my_tasks VALUES (1, \'Learn PostgreSQL\', TRUE) ON CONFLICT DO NOTHING;\nSELECT * FROM my_tasks;',
};

export const PlaygroundPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialDs = searchParams.get('dataset') || 'trail_base';
  const initialSql = searchParams.get('sql') || DEFAULT_QUERIES[initialDs] || DEFAULT_QUERIES.trail_base;

  const [dataset, setDataset] = useState(initialDs);
  const [sql, setSql] = useState(initialSql);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SqlExecuteResponse | null>(null);
  const [schemaInfo, setSchemaInfo] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [rightPanel, setRightPanel] = useState<'results' | 'explain' | 'history'>('results');

  const loadSchemaAndHistory = useCallback(async (ds: string) => {
    try {
      const [sc, hist] = await Promise.all([api.getSchema(ds), api.getQueryHistory()]);
      setSchemaInfo(sc);
      setHistory(hist.history || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadSchemaAndHistory(dataset);
  }, [dataset, loadSchemaAndHistory]);

  const handleRun = useCallback(async () => {
    if (!sql.trim()) return;
    setRunning(true);
    try {
      const res = await api.executeSql({ sql, dataset, capture_diff: true });
      setResult(res);
      if (res.explain_plan) setRightPanel('explain');
      else setRightPanel('results');
      await loadSchemaAndHistory(dataset);
    } finally {
      setRunning(false);
    }
  }, [sql, dataset, loadSchemaAndHistory]);

  const handleResetDb = async () => {
    await api.resetDatabase(dataset);
    await loadSchemaAndHistory(dataset);
    setResult(null);
  };

  const handleExportCsv = () => {
    if (!result?.ok || !result.columns.length) return;
    const csvRows = [
      result.columns.join(','),
      ...result.rows.map((r) =>
        r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dataset}_result.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            PostgreSQL Playground
          </h1>
          <p className="text-xs text-slate-500">
            Execute real SQL against your isolated PostgreSQL workspace schemas. Switch datasets or inspect tables anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={dataset}
            onChange={(e) => {
              const ds = e.target.value;
              setDataset(ds);
              setSql(DEFAULT_QUERIES[ds] || '');
              setResult(null);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {DATASETS.map((d) => (
              <option key={d.key} value={d.key}>
                {d.label}
              </option>
            ))}
          </select>
          <Button variant="secondary" size="sm" onClick={handleResetDb}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset Dataset
          </Button>
        </div>
      </div>

      <div className="grid flex-1 gap-4 lg:grid-cols-12">
        {/* Left Schema Browser */}
        <Card className="p-3 lg:col-span-3 overflow-y-auto max-h-[680px]">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Database className="h-3.5 w-3.5 text-indigo-600" />
              Schema Browser
            </span>
            <Badge variant="indigo" className="font-mono text-[10px]">
              {schemaInfo?.tables?.length || 0} tables
            </Badge>
          </div>

          <div className="space-y-3">
            {schemaInfo?.tables?.length === 0 && (
              <p className="text-xs text-slate-400 py-4 text-center">
                Empty sandbox — create tables with CREATE TABLE!
              </p>
            )}
            {schemaInfo?.tables?.map((t: any) => (
              <div
                key={t.table_name}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex items-center justify-between">
                  <button
                    onClick={() => setSql(`SELECT * FROM ${t.table_name} LIMIT 25;`)}
                    className="flex items-center gap-1.5 font-mono text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-400"
                    title="Click to load preview SELECT"
                  >
                    <Table2 className="h-3.5 w-3.5" />
                    {t.table_name}
                  </button>
                  <span className="font-mono text-[10px] text-slate-400">{t.row_count} rows</span>
                </div>
                <div className="mt-2 space-y-1">
                  {t.columns.map((c: any) => (
                    <div
                      key={c.name}
                      className="flex items-center justify-between text-[10.5px] font-mono"
                    >
                      <span className="text-slate-700 dark:text-slate-300">
                        {c.name}
                        {t.primary_keys.includes(c.name) && (
                          <span className="ml-1 text-[9px] font-bold text-amber-600">PK</span>
                        )}
                      </span>
                      <span className="text-slate-400">{c.data_type}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Right Editor + Output */}
        <div className="space-y-4 lg:col-span-9">
          <SqlEditorPane
            value={sql}
            onChange={setSql}
            dataset={dataset}
            onRun={handleRun}
            onResetQuery={() => setSql(DEFAULT_QUERIES[dataset] || '')}
            onResetDatabase={handleResetDb}
            running={running}
            result={result}
            minHeight="170px"
          />

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex items-center gap-1">
                {[
                  { id: 'results', label: `Results${result?.ok ? ` (${result.row_count})` : ''}` },
                  { id: 'explain', label: 'EXPLAIN Plan' },
                  { id: 'history', label: 'Query History' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setRightPanel(tab.id as any)}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-xs font-medium',
                      rightPanel === tab.id
                        ? 'bg-white text-indigo-700 shadow-2xs dark:bg-slate-800 dark:text-indigo-300'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {result?.ok && rightPanel === 'results' && (
                <div className="flex items-center gap-2">
                  {result.truncated && (
                    <Badge variant="amber">Showing first {result.row_count} rows</Badge>
                  )}
                  <Button size="xs" variant="secondary" onClick={handleExportCsv}>
                    <Download className="h-3 w-3" /> Export CSV
                  </Button>
                </div>
              )}
            </div>

            <div className="p-3">
              {rightPanel === 'results' && (
                <>
                  {!result ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      Click <strong>Run</strong> (or press Ctrl+Enter) to execute your query against PostgreSQL.
                    </div>
                  ) : result.ok ? (
                    <div className="max-h-[340px] overflow-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900">
                          <tr className="border-b border-slate-200 dark:border-slate-700">
                            {result.columns.map((c) => (
                              <th key={c} className="px-3 py-2 font-mono text-[10.5px] uppercase text-slate-500">
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {result.rows.map((row, ri) => (
                            <tr key={ri} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              {row.map((cell, ci) => (
                                <td key={ci} className="px-3 py-1.5 font-mono text-xs text-slate-800 dark:text-slate-200">
                                  {cell === null ? (
                                    <span className="italic text-slate-400">NULL</span>
                                  ) : (
                                    String(cell)
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="py-6 text-center text-xs text-rose-600">
                      See error hint above editor.
                    </div>
                  )}
                </>
              )}

              {rightPanel === 'explain' && (
                <div className="flex justify-center overflow-auto py-2">
                  {result?.explain_plan ? (
                    <ExplainPlanTree planJson={result.explain_plan} />
                  ) : (
                    <div className="py-8 text-center text-xs text-slate-400">
                      Prefix your query with <code className="font-mono text-indigo-600">EXPLAIN (ANALYZE, BUFFERS)</code> and click Run to visualize PostgreSQL&apos;s execution plan tree.
                    </div>
                  )}
                </div>
              )}

              {rightPanel === 'history' && (
                <div className="max-h-[320px] space-y-2 overflow-y-auto">
                  {history.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No recent queries yet.
                    </div>
                  ) : (
                    history.map((h) => (
                      <div
                        key={h.id}
                        onClick={() => {
                          setDataset(h.dataset);
                          setSql(h.sql_text);
                        }}
                        className="cursor-pointer rounded-lg border border-slate-200 p-2.5 hover:border-indigo-300 dark:border-slate-800"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <div className="flex items-center gap-2">
                            <History className="h-3 w-3 text-slate-400" />
                            <Badge variant="indigo">{h.dataset}</Badge>
                            <Badge variant={h.succeeded ? 'emerald' : 'rose'}>
                              {h.succeeded ? `${h.row_count} rows` : 'Error'}
                            </Badge>
                          </div>
                          <span className="flex items-center gap-1 font-mono text-slate-400">
                            <Clock className="h-3 w-3" /> {h.execution_ms ?? 0} ms
                          </span>
                        </div>
                        <pre className="mt-1.5 overflow-x-auto font-mono text-[11px] text-slate-700 dark:text-slate-300">
                          {h.sql_text}
                        </pre>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
