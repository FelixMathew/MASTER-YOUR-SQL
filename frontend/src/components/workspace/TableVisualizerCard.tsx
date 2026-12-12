import React from 'react';
import { CheckCircle2, Eye, KeyRound, Plus, ShieldCheck, Table2 } from 'lucide-react';
import type { VisualizationTableSnapshot } from '../../types';
import { Badge, Button, cn } from '../ui/Primitives';

interface Props {
  tables: VisualizationTableSnapshot[];
  mode: 'postgres_preview' | 'postgres_saved' | 'live_blueprint';
  onInsertSampleRow?: (table: VisualizationTableSnapshot) => void;
  onGenerateSelect?: (tableName: string) => void;
}

function formatPgTypeLabel(rawType: string): string {
  const lower = rawType.toLowerCase();
  if (lower.startsWith('character varying')) {
    return rawType.replace(/character varying/i, 'VARCHAR');
  }
  return rawType.toUpperCase();
}

export const TableVisualizerCard: React.FC<Props> = ({
  tables,
  mode,
  onInsertSampleRow,
  onGenerateSelect,
}) => {
  if (!tables.length) {
    return (
      <div className="py-10 text-center text-xs text-slate-400">
        Type a <code className="font-mono text-indigo-600">CREATE TABLE</code> or{' '}
        <code className="font-mono text-indigo-600">INSERT INTO</code> statement above to see the table structure and inserted rows visually.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {tables.map((tbl) => {
        const details =
          tbl.column_details && tbl.column_details.length > 0
            ? tbl.column_details
            : tbl.columns.map((col) => ({
                name: col,
                data_type: 'TEXT',
                nullable: !tbl.primary_keys.includes(col),
                default_value: null,
                is_primary_key: tbl.primary_keys.includes(col),
                is_unique: false,
                check_constraints: [],
              }));

        const checkList = details.flatMap((d) =>
          d.check_constraints.map((chk) => ({ column: d.name, rule: chk }))
        );

        return (
          <div
            key={tbl.table_name}
            className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-700 dark:bg-slate-900"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1.5 font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Table2 className="h-4 w-4 text-indigo-600" />
                  {tbl.table_name}
                </span>
                <Badge variant="indigo" className="font-mono text-[10px]">
                  {details.length} cols · {tbl.rows.length} {tbl.rows.length === 1 ? 'row' : 'rows'}
                </Badge>

                {mode === 'postgres_preview' && (
                  <Badge variant="amber" className="flex items-center gap-1">
                    <Eye className="h-3 w-3" />
                    PostgreSQL Preview (Not Saved)
                  </Badge>
                )}
                {mode === 'live_blueprint' && (
                  <Badge variant="slate" className="flex items-center gap-1">
                    <Eye className="h-3 w-3" />
                    Live Blueprint (Press Run to validate constraints)
                  </Badge>
                )}
                {mode === 'postgres_saved' && (
                  <Badge variant="emerald" className="flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Saved in Workspace
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {onInsertSampleRow && (
                  <Button
                    size="xs"
                    variant="secondary"
                    onClick={() => onInsertSampleRow(tbl)}
                    title="Append sample INSERT INTO statement without saving to DB"
                  >
                    <Plus className="h-3 w-3" /> Insert Sample Row
                  </Button>
                )}
                {onGenerateSelect && (
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => onGenerateSelect(tbl.table_name)}
                  >
                    Append SELECT *
                  </Button>
                )}
              </div>
            </div>

            {/* Visual Table Grid */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/70">
                    {details.map((col) => (
                      <th
                        key={col.name}
                        className="min-w-[125px] border-r border-slate-100 px-3 py-2 align-top last:border-r-0 dark:border-slate-800"
                      >
                        <div className="flex items-center gap-1 font-mono text-[11px] font-bold text-slate-800 dark:text-slate-100">
                          {col.is_primary_key && (
                            <span title="PRIMARY KEY" className="inline-flex">
                              <KeyRound className="h-3 w-3 shrink-0 text-amber-500" />
                            </span>
                          )}
                          <span>{col.name}</span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            {formatPgTypeLabel(col.data_type)}
                          </span>
                          {col.is_primary_key && (
                            <span className="rounded bg-amber-50 px-1 py-0.5 font-mono text-[9px] font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                              PK
                            </span>
                          )}
                          {!col.nullable && !col.is_primary_key && (
                            <span className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-[9px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              NOT NULL
                            </span>
                          )}
                          {col.is_unique && (
                            <span className="rounded bg-cyan-50 px-1 py-0.5 font-mono text-[9px] font-semibold text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300">
                              UNIQUE
                            </span>
                          )}
                          {col.check_constraints.length > 0 && (
                            <span
                              className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1 py-0.5 font-mono text-[9px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                              title={col.check_constraints.join('; ')}
                            >
                              <ShieldCheck className="h-2.5 w-2.5" /> CHECK
                            </span>
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {tbl.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={details.length}
                        className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400"
                      >
                        Table schema created visually with <strong>{details.length} columns</strong> and{' '}
                        <strong>0 rows</strong>. Write an <code className="font-mono text-indigo-600">INSERT INTO {tbl.table_name} ...</code>{' '}
                        below your <code className="font-mono">CREATE TABLE</code> statement (or click <strong>+ Insert Sample Row</strong>) to preview data without saving it.
                      </td>
                    </tr>
                  ) : (
                    tbl.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={cn(
                          'transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40',
                          mode !== 'postgres_saved' && 'bg-emerald-50/35 dark:bg-emerald-950/15'
                        )}
                      >
                        {details.map((col, cIdx) => {
                          const cell = row[cIdx];
                          return (
                            <td
                              key={`${rIdx}-${col.name}`}
                              className="border-r border-slate-100 px-3 py-1.5 font-mono text-xs text-slate-800 last:border-r-0 whitespace-nowrap dark:border-slate-800 dark:text-slate-200"
                            >
                              {cell === null || cell === undefined ? (
                                <span className="italic text-slate-400">NULL</span>
                              ) : (
                                String(cell)
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Constraint Legend Footer */}
            {checkList.length > 0 && (
              <div className="border-t border-slate-100 bg-slate-50/80 px-3.5 py-2 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5" /> Active Table Rules:
                  </span>
                  {checkList.map((item, idx) => (
                    <span
                      key={idx}
                      className="rounded border border-emerald-200 bg-white px-2 py-0.5 font-mono text-[10.5px] text-slate-700 dark:border-emerald-900/60 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <strong className="text-indigo-600 dark:text-indigo-400">{item.column}</strong>:{' '}
                      {item.rule}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
