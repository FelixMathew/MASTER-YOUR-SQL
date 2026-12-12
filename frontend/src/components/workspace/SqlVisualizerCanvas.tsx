import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Database,
  GitBranch,
  Layers,
  Maximize,
  Pause,
  Play,
  RotateCcw,
  Table2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { LessonDetail, LessonStep, SqlExecuteResponse, VisualizationTableSnapshot } from '../../types';
import { Badge, Button, cn } from '../ui/Primitives';
import { AppPreviewFrame } from './AppPreviewFrame';
import { ExplainPlanTree } from './ExplainPlanTree';

interface Props {
  lesson: LessonDetail;
  currentStep: LessonStep;
  stepIndex: number;
  totalSteps: number;
  onSelectStep: (idx: number) => void;
  autoplay: boolean;
  onToggleAutoplay: () => void;
  onReplay: () => void;
  result: SqlExecuteResponse | null;
  userEditedQuery: boolean;
  onResetDatabase: () => void;
}

function formatCell(val: unknown): React.ReactNode {
  if (val === null || val === undefined) {
    return <span className="italic text-slate-400">NULL</span>;
  }
  if (typeof val === 'boolean') {
    return <span className="font-mono text-indigo-600 dark:text-indigo-400">{val ? 'true' : 'false'}</span>;
  }
  return String(val);
}

const SourceTableCard: React.FC<{
  table: VisualizationTableSnapshot;
  highlightedRowIds: unknown[];
  highlightColumns: string[];
  showHighlights: boolean;
  hasFilter: boolean;
  rowRefs?: React.MutableRefObject<Record<string, HTMLTableRowElement | null>>;
}> = ({ table, highlightedRowIds, highlightColumns, showHighlights, hasFilter, rowRefs }) => {
  const pkCol = table.primary_keys[0];
  const pkIdx = pkCol ? table.columns.indexOf(pkCol) : -1;
  const fkCols = new Set(table.foreign_keys.map((f) => f.column));
  const highlightedSet = new Set(highlightedRowIds.map((v) => String(v)));
  const colHighlightSet = new Set(highlightColumns.map((c) => c.toLowerCase()));
  const highlightAllCols = colHighlightSet.has('*');

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/90 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/70">
        <div className="flex items-center gap-1.5">
          <Table2 className="h-3.5 w-3.5 text-slate-500" />
          <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
            {table.table_name}
          </span>
        </div>
        <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-400">
          {table.rows.length} rows
        </span>
      </div>

      <div className="max-h-[245px] overflow-auto">
        <table className="w-full border-collapse text-left text-[11px]">
          <thead className="sticky top-0 bg-white/95 dark:bg-slate-900/95">
            <tr className="border-b border-slate-100 dark:border-slate-800">
              {table.columns.slice(0, 6).map((col) => {
                const isPk = table.primary_keys.includes(col);
                const isFk = fkCols.has(col);
                const isColSelected =
                  showHighlights && (highlightAllCols || colHighlightSet.has(col.toLowerCase()));
                return (
                  <th
                    key={col}
                    title={
                      table.column_details?.find((d) => d.name === col)?.data_type
                        ? `${col}: ${table.column_details.find((d) => d.name === col)?.data_type}`
                        : col
                    }
                    className={cn(
                      'px-2.5 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap',
                      isColSelected && 'bg-indigo-50/70 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
                    )}
                  >
                    {col.toUpperCase()}
                    {isPk && <span className="ml-1 text-[8px] text-amber-600">PK</span>}
                    {isFk && <span className="ml-1 text-[8px] text-indigo-500">FK</span>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {table.rows.length === 0 && (
              <tr>
                <td
                  colSpan={Math.max(1, Math.min(6, table.columns.length))}
                  className="px-3 py-4 text-center text-[11px] text-slate-400"
                >
                  Empty table structure ({table.columns.length} columns defined, 0 rows).
                </td>
              </tr>
            )}
            {table.rows.slice(0, 10).map((row, rIdx) => {
              const rowPk = pkIdx >= 0 ? String(row[pkIdx]) : String(rIdx);
              const isPicked = showHighlights && highlightedSet.has(rowPk);
              const dimUnmatched = showHighlights && hasFilter && highlightedSet.size > 0 && !isPicked;

              return (
                <tr
                  key={`${table.table_name}-${rowPk}-${rIdx}`}
                  ref={(el) => {
                    if (rowRefs) rowRefs.current[`${table.table_name}:${rowPk}`] = el;
                  }}
                  className={cn(
                    'transition-all duration-200',
                    isPicked &&
                      'bg-[#FFF4ED] ring-1 ring-inset ring-orange-300/70 dark:bg-orange-950/35 dark:ring-orange-700/50',
                    dimUnmatched && 'opacity-45'
                  )}
                >
                  {table.columns.slice(0, 6).map((col, cIdx) => (
                    <td
                      key={cIdx}
                      className="max-w-[130px] truncate px-2.5 py-1.5 font-mono text-[11px] text-slate-700 dark:text-slate-200"
                    >
                      {formatCell(row[cIdx])}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const SqlVisualizerCanvas: React.FC<Props> = ({
  lesson,
  currentStep,
  stepIndex,
  totalSteps,
  onSelectStep,
  autoplay,
  onToggleAutoplay,
  onReplay,
  result,
  userEditedQuery,
  onResetDatabase,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  // Pan & Zoom state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, input, table, a')) return;
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    setPan({
      x: dragStart.current.panX + (e.clientX - dragStart.current.x),
      y: dragStart.current.panY + (e.clientY - dragStart.current.y),
    });
  };

  const handleMouseUp = () => setDragging(false);

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      setZoom((z) => Math.min(1.5, Math.max(0.65, Number((z + delta).toFixed(2)))));
    }
  };

  const fitView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const analysis = result?.analysis;
  const strategy = analysis?.visual_strategy || 'table_projection';

  // If user edited query manually, show result immediately regardless of step phase
  const showPicked = userEditedQuery || currentStep.phase !== 'SETUP';
  const showResultCard = userEditedQuery || currentStep.show_result_table;
  const effectiveAppState = userEditedQuery ? 'populated' : currentStep.app_state;

  // Group-by visual buckets computed dynamically from actual source rows
  const groupBuckets = useMemo(() => {
    if (strategy !== 'group_aggregate' || !result?.source_tables?.length) return [];
    const src = result.source_tables[0];
    const groupColIdx = src.columns.findIndex(
      (c) => c === 'gear_group' || c === 'status' || c === 'department_id' || c === 'payment_method'
    );
    if (groupColIdx === -1) return [];
    const map = new Map<string, number>();
    src.rows.forEach((r) => {
      const key = String(r[groupColIdx] ?? 'NULL');
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries()).map(([label, count]) => ({ label, count }));
  }, [strategy, result]);

  const highlightCols = currentStep.highlight_columns?.length
    ? currentStep.highlight_columns
    : analysis?.selected_columns || ['*'];

  return (
    <div className="relative flex h-full flex-col overflow-hidden canvas-grid-bg select-none">
      {/* Top Canvas Legend & Status Pill Bar */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 bg-white/80 px-3 py-2 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-950/80">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10.5px] font-semibold text-white">
            <Database className="h-3 w-3" />
            {result?.dataset || lesson.dataset}
          </span>

          {result?.source_tables?.map((t) => (
            <span
              key={t.table_name}
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-slate-700 dark:text-slate-300"
            >
              <span className="h-2.5 w-2.5 rounded-xs bg-orange-500" />
              {t.table_name}
            </span>
          ))}

          {showPicked && (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="h-2.5 w-2.5 rounded-xs border border-orange-400 bg-[#FFF4ED]" />
              picked by query
            </span>
          )}

          {analysis && (
            <Badge variant="indigo" className="capitalize">
              {strategy.replace('_', ' ')}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {result?.mutated_database && (
            <Button size="xs" variant="secondary" onClick={onResetDatabase}>
              <RotateCcw className="h-3 w-3" /> Reset DB
            </Button>
          )}
          <span className="hidden md:inline text-[10.5px] text-slate-400">
            drag to pan · scroll to zoom · double-click to fit
          </span>
        </div>
      </div>

      {/* Main Interactive Pan & Zoom Canvas */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onDoubleClick={fitView}
        onWheel={handleWheel}
        className={cn(
          'relative flex-1 overflow-auto p-6',
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        )}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'top center',
          }}
          className="mx-auto flex max-w-[920px] flex-col items-center gap-6 transition-transform duration-75"
        >
          {/* Animated Query Packet Banner during Step 2 / Execution */}
          {(currentStep.show_query_packet || currentStep.phase === 'QUERY') && !userEditedQuery && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-4 py-1.5 text-xs font-medium text-indigo-700 shadow-sm dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300"
            >
              <span className="h-2 w-2 animate-ping rounded-full bg-indigo-500" />
              <span>{currentStep.annotation || 'Sending SQL query to PostgreSQL...'}</span>
            </motion.div>
          )}

          {/* Main Grid: Source Database + Query Result (Left/Center) & Live App Preview (Right) */}
          <div className="flex w-full flex-col items-center justify-center gap-6 lg:flex-row lg:items-start">
            {/* Left Column: A. DATABASE + B. QUERY RESULT */}
            <div className="flex flex-1 flex-col gap-5 min-w-[320px] max-w-[600px]">
              {/* A. SOURCE DATABASE */}
              <div className="rounded-2xl border border-slate-200/90 bg-white/80 p-3.5 shadow-sm backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/80">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Database
                  </span>
                  {result?.join_links && result.join_links.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-indigo-600 dark:text-indigo-400">
                      <GitBranch className="h-3 w-3" /> {result.join_links.length} key links matched
                    </span>
                  )}
                </div>

                {/* Before-and-After Diff View for INSERT / UPDATE / DELETE */}
                {result?.before_snapshot && result?.after_snapshot ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    <div>
                      <div className="mb-1 text-[10px] font-semibold uppercase text-slate-400">
                        Before Mutation
                      </div>
                      <SourceTableCard
                        table={result.before_snapshot}
                        highlightedRowIds={[]}
                        highlightColumns={[]}
                        showHighlights={false}
                        hasFilter={false}
                      />
                    </div>
                    <div>
                      <div className="mb-1 text-[10px] font-semibold uppercase text-emerald-600">
                        After Mutation
                      </div>
                      <SourceTableCard
                        table={result.after_snapshot}
                        highlightedRowIds={result.highlighted_row_ids || []}
                        highlightColumns={['*']}
                        showHighlights={true}
                        hasFilter={false}
                      />
                    </div>
                  </div>
                ) : result?.source_tables && result.source_tables.length > 0 ? (
                  <div
                    className={cn(
                      'grid gap-3',
                      result.source_tables.length > 1 ? 'md:grid-cols-2' : 'grid-cols-1'
                    )}
                  >
                    {result.source_tables.map((tbl) => (
                      <SourceTableCard
                        key={tbl.table_name}
                        table={tbl}
                        highlightedRowIds={result.highlighted_row_ids || []}
                        highlightColumns={highlightCols}
                        showHighlights={showPicked}
                        hasFilter={!!analysis?.has_where}
                        rowRefs={rowRefs}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400 dark:border-slate-700">
                    {lesson.dataset === 'sandbox'
                      ? 'Isolated empty sandbox schema — create tables directly in the SQL editor.'
                      : 'Loading PostgreSQL source tables...'}
                  </div>
                )}

                {/* JOIN Relationship Visual Pills when 2+ tables joined */}
                {result?.join_links && result.join_links.length > 0 && showPicked && (
                  <div className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50/50 p-2.5 dark:border-indigo-900/50 dark:bg-indigo-950/30">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                      Matching Key Pairs Connected ({result.join_links[0].from_table}.{result.join_links[0].from_column} = {result.join_links[0].to_table}.{result.join_links[0].to_column})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.join_links.slice(0, 8).map((link, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-700 dark:border-indigo-800 dark:bg-slate-900 dark:text-slate-300"
                        >
                          {link.from_table}#{String(link.from_pk)}
                          <ArrowRight className="h-2.5 w-2.5 text-indigo-500" />
                          {link.to_table}#{String(link.to_pk)} (key={String(link.join_value)})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* GROUP BY Visual Clusters */}
                {groupBuckets.length > 0 && showPicked && (
                  <div className="mt-3 rounded-lg border border-amber-200/80 bg-amber-50/60 p-2.5 dark:border-amber-900/60 dark:bg-amber-950/30">
                    <div className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      <Layers className="h-3 w-3" /> Rows Grouped Into Buckets
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {groupBuckets.map((b) => (
                        <div
                          key={b.label}
                          className="rounded-lg border border-amber-300/70 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 shadow-2xs dark:border-amber-800 dark:bg-slate-900 dark:text-slate-200"
                        >
                          {b.label} <span className="ml-1 font-mono text-amber-700 dark:text-amber-400">({b.count} rows)</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* EXPLAIN Plan Tree if EXPLAIN query executed */}
              {result?.explain_plan && <ExplainPlanTree planJson={result.explain_plan} />}

              {/* B. QUERY RESULT CARD */}
              <div className="rounded-2xl border border-slate-200/90 bg-white/85 p-3.5 shadow-sm backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/85">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    Query Result
                  </span>
                  {showResultCard && result?.ok && (
                    <span className="font-mono text-[10px] text-slate-400">
                      {result.execution_ms} ms
                    </span>
                  )}
                </div>

                {!showResultCard ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 py-6 text-center text-xs text-slate-400 dark:border-slate-700 dark:bg-slate-950/40">
                    Advance to the Result step or click Run to execute against PostgreSQL.
                  </div>
                ) : result && result.ok ? (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/90 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950/70">
                      <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
                        result
                      </span>
                      <Badge variant="slate" className="font-mono">
                        {result.row_count} row{result.row_count === 1 ? '' : 's'}
                      </Badge>
                    </div>

                    <div className="max-h-[220px] overflow-auto">
                      <table className="w-full border-collapse text-left text-[11px]">
                        <thead className="sticky top-0 bg-white dark:bg-slate-900">
                          <tr className="border-b border-slate-100 dark:border-slate-800">
                            {result.columns.map((c) => (
                              <th
                                key={c}
                                className="px-2.5 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap"
                              >
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                          {result.rows.length === 0 ? (
                            <tr>
                              <td
                                colSpan={Math.max(1, result.columns.length)}
                                className="px-3 py-4 text-center text-xs text-slate-400"
                              >
                                0 rows returned
                              </td>
                            </tr>
                          ) : (
                            result.rows.slice(0, 15).map((row, idx) => (
                              <tr
                                key={idx}
                                className="bg-[#FFF8F4] dark:bg-orange-950/20"
                              >
                                {row.map((cell, ci) => (
                                  <td
                                    key={ci}
                                    className="max-w-[160px] truncate px-2.5 py-1.5 font-mono text-[11px] text-slate-800 dark:text-slate-200"
                                  >
                                    {formatCell(cell)}
                                  </td>
                                ))}
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                    {result?.error_message || 'Run a valid query to view results.'}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column inside Canvas: C. LIVE APPLICATION PREVIEW */}
            <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white/70 p-3.5 shadow-sm backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/70">
              <div className="mb-2 w-full text-left text-[10px] font-bold uppercase tracking-widest text-slate-400">
                App
              </div>
              <AppPreviewFrame
                url={lesson.app_preview_url}
                template={lesson.app_preview_template}
                appState={effectiveAppState}
                result={result}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Floating Bottom-Right Play / Replay / Zoom Controls */}
      <div className="pointer-events-none absolute bottom-14 right-4 z-20 flex items-center gap-1 rounded-xl border border-slate-200 bg-white/95 p-1 shadow-md backdrop-blur-xs pointer-events-auto dark:border-slate-700 dark:bg-slate-900/95">
        <button
          onClick={onToggleAutoplay}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          title="Autoplay steps (Space)"
        >
          {autoplay ? <Pause className="h-3.5 w-3.5 text-indigo-600" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <button
          onClick={onReplay}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          title="Replay lesson from Step 1 (R)"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />
        <button
          onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          title="Zoom out"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={fitView}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          title="Fit view"
        >
          <Maximize className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          title="Zoom in"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Bottom Interactive Stepper Timeline */}
      <div className="z-20 flex items-center gap-1.5 overflow-x-auto border-t border-slate-200 bg-white/95 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/95">
        {lesson.steps.map((st, idx) => {
          const isActive = idx === stepIndex;
          const isPast = idx < stepIndex;
          return (
            <React.Fragment key={st.step_number}>
              <button
                onClick={() => onSelectStep(idx)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800'
                    : isPast
                    ? 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    : 'text-slate-400 hover:bg-slate-100 dark:text-slate-500 dark:hover:bg-slate-800'
                )}
              >
                <span
                  className={cn(
                    'flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold',
                    isActive
                      ? 'bg-[#1E3A8A] text-white dark:bg-indigo-500'
                      : isPast
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  )}
                >
                  {st.step_number}
                </span>
                <span className="max-w-[160px] truncate">{st.title}</span>
              </button>
              {idx < totalSteps - 1 && <span className="h-px w-4 shrink-0 bg-slate-200 dark:bg-slate-700" />}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
