import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Circle, Database, Lightbulb, Table2 } from 'lucide-react';
import { api } from '../api/client';
import { SqlEditorPane } from '../components/workspace/SqlEditorPane';
import { Badge, Button, Card, cn, DifficultyBadge } from '../components/ui/Primitives';
import { useAppStore } from '../store/useAppStore';

export const ProjectsPage: React.FC = () => {
  const { projectSlug } = useParams();
  const refreshProgress = useAppStore((s) => s.refreshProgress);

  const [projects, setProjects] = useState<any[]>([]);
  const [activeProj, setActiveProj] = useState<any>(null);
  const [schemaTables, setSchemaTables] = useState<any[]>([]);
  const [activeCpIdx, setActiveCpIdx] = useState(0);
  const [sql, setSql] = useState('');
  const [runResult, setRunResult] = useState<any>(null);
  const [cpResult, setCpResult] = useState<any>(null);
  const [showHint, setShowHint] = useState(false);

  const loadProjects = async () => {
    const res = await api.getProjects();
    setProjects(res.projects || []);
    if (projectSlug) {
      openProject(projectSlug);
    } else if (!activeProj && res.projects?.length) {
      openProject(res.projects[0].slug);
    }
  };

  useEffect(() => {
    loadProjects();
  }, [projectSlug]);

  const openProject = async (slug: string) => {
    const [detail, sc] = await Promise.all([api.getProject(slug), api.getSchema(slug === 'student-management-system' ? 'college' : slug === 'ecommerce-database' ? 'ecommerce' : slug === 'banking-database' ? 'banking' : slug === 'employee-analytics' ? 'employees' : 'sales')]);
    setActiveProj(detail);
    setSchemaTables(sc.tables || []);
    setActiveCpIdx(0);
    setSql(detail.checkpoints[0]?.last_sql || detail.checkpoints[0]?.starter_sql || '');
    setRunResult(null);
    setCpResult(null);
    setShowHint(false);
  };

  const selectCheckpoint = (idx: number) => {
    if (!activeProj) return;
    setActiveCpIdx(idx);
    const cp = activeProj.checkpoints[idx];
    setSql(cp.last_sql || cp.starter_sql);
    setRunResult(null);
    setCpResult(null);
    setShowHint(false);
  };

  const handleRun = async () => {
    if (!activeProj) return;
    const res = await api.executeSql({ sql, dataset: activeProj.dataset });
    setRunResult(res);
  };

  const handleVerifyCheckpoint = async () => {
    if (!activeProj) return;
    const cp = activeProj.checkpoints[activeCpIdx];
    const res = await api.submitProjectCheckpoint(activeProj.slug, cp.id, sql);
    setCpResult(res);
    if (res.is_correct) {
      await openProject(activeProj.slug);
      setActiveCpIdx(activeCpIdx);
      await loadProjects();
      await refreshProgress();
    }
  };

  const currentCp = activeProj?.checkpoints?.[activeCpIdx];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
          <Database className="h-5 w-5 text-indigo-600" /> Guided Real-World Database Projects
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          5 end-to-end PostgreSQL databases (Student Management, E-Commerce, Banking, Employee Analytics, Sales Analytics) with live tables and verified checkpoints.
        </p>
      </div>

      {/* 5 Project Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {projects.map((p) => (
          <Link
            key={p.slug}
            to={`/projects/${p.slug}`}
            onClick={() => openProject(p.slug)}
            className={cn(
              'rounded-xl border p-3.5 transition-all hover:border-indigo-300 dark:hover:border-indigo-700',
              activeProj?.slug === p.slug
                ? 'border-indigo-500 bg-indigo-50/50 shadow-sm dark:border-indigo-500 dark:bg-indigo-950/30'
                : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold text-indigo-600">PROJECT {p.number}</span>
              <DifficultyBadge difficulty={p.difficulty} />
            </div>
            <div className="mt-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
              {p.title.replace(/^Project \d+:\s*/, '')}
            </div>
            <div className="mt-2 font-mono text-[11px] text-slate-500">
              {p.completed_checkpoints}/{p.total_checkpoints} checkpoints
            </div>
          </Link>
        ))}
      </div>

      {activeProj && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left: Checkpoints & Schema */}
          <div className="lg:col-span-4 space-y-4">
            <Card className="p-4 space-y-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{activeProj.title}</h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{activeProj.summary}</p>
              </div>

              <div className="flex flex-wrap gap-1">
                {activeProj.skills_practiced.map((sk: string) => (
                  <Badge key={sk} variant="indigo">{sk}</Badge>
                ))}
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Checkpoints
                </div>
                {activeProj.checkpoints.map((cp: any, idx: number) => (
                  <button
                    key={cp.id}
                    onClick={() => selectCheckpoint(idx)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors',
                      activeCpIdx === idx
                        ? 'bg-indigo-50 font-semibold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                        : 'hover:bg-slate-50 text-slate-700 dark:text-slate-300 dark:hover:bg-slate-800/50'
                    )}
                  >
                    {cp.completed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-slate-300" />
                    )}
                    <span className="truncate">{idx + 1}. {cp.title}</span>
                  </button>
                ))}
              </div>
            </Card>

            <Card className="p-3.5 space-y-2.5 max-h-[340px] overflow-y-auto">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Project Tables (<span className="font-mono text-indigo-600">{activeProj.dataset}</span>)
              </div>
              {schemaTables.map((t) => (
                <div key={t.table_name} className="rounded-lg bg-slate-50 p-2 text-[11px] dark:bg-slate-950">
                  <div className="flex items-center justify-between font-mono font-semibold">
                    <span className="flex items-center gap-1">
                      <Table2 className="h-3 w-3 text-indigo-500" /> {t.table_name}
                    </span>
                    <span className="text-slate-400">{t.row_count} rows</span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-slate-500">
                    {t.columns.map((c: any) => c.name).join(', ')}
                  </div>
                </div>
              ))}
            </Card>
          </div>

          {/* Right: Active Checkpoint + Editor */}
          {currentCp && (
            <div className="lg:col-span-8 space-y-4">
              <Card className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <Badge variant="indigo">Checkpoint {activeCpIdx + 1} of {activeProj.checkpoints.length}</Badge>
                  {currentCp.completed && <Badge variant="emerald">Completed ✓</Badge>}
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{currentCp.title}</h3>
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {currentCp.instructions}
                </p>
              </Card>

              <SqlEditorPane
                value={sql}
                onChange={setSql}
                dataset={activeProj.dataset}
                onRun={handleRun}
                onCheckAnswer={handleVerifyCheckpoint}
                checkLabel="Verify Checkpoint"
                onResetQuery={() => setSql(currentCp.starter_sql)}
                onResetDatabase={() => api.resetDatabase(activeProj.dataset)}
                result={runResult}
                minHeight="155px"
              />

              <div className="flex items-center gap-2">
                <Button size="xs" variant="secondary" onClick={() => setShowHint((h) => !h)}>
                  <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                  {showHint ? 'Hide Hint' : 'Show Hint'}
                </Button>
              </div>

              {showHint && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  {currentCp.hint}
                </div>
              )}

              {cpResult && (
                <Card
                  className={cn(
                    'p-4 text-xs',
                    cpResult.is_correct
                      ? 'border-emerald-300 bg-emerald-50/60 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200'
                      : 'border-rose-300 bg-rose-50/60 text-rose-900 dark:bg-rose-950/30 dark:text-rose-200'
                  )}
                >
                  <div className="font-bold">
                    {cpResult.is_correct ? '✓ Checkpoint Verified & Saved!' : '✗ Result Mismatch'}
                  </div>
                  <p className="mt-1">{cpResult.feedback}</p>
                </Card>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
