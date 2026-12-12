import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Compass, Globe, Loader2, Package, ShoppingBag, Star, User } from 'lucide-react';
import type { SqlExecuteResponse } from '../../types';

interface Props {
  url: string;
  template: string;
  appState: string; // empty, loading, populated, updated
  result: SqlExecuteResponse | null;
}

export const AppPreviewFrame: React.FC<Props> = ({ url, template, appState, result }) => {
  const rows = result?.ok ? result.rows : [];
  const cols = result?.ok ? result.columns : [];

  const getVal = (row: unknown[], candidates: string[], fallbackIdx?: number): string | null => {
    for (const c of candidates) {
      const idx = cols.indexOf(c);
      if (idx !== -1 && row[idx] !== null && row[idx] !== undefined) {
        return String(row[idx]);
      }
    }
    if (fallbackIdx !== undefined && row[fallbackIdx] !== null && row[fallbackIdx] !== undefined) {
      return String(row[fallbackIdx]);
    }
    return null;
  };

  const titleLabel =
    template === 'orders'
      ? 'Orders'
      : template === 'table'
      ? 'Directory'
      : 'Products';

  return (
    <div className="relative flex flex-col">
      {/* Top sync badge matching reference layout */}
      {appState === 'populated' && result?.ok && (
        <div className="mb-2 flex items-center justify-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-700 shadow-xs dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-200">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span>
              {rows.length} row{rows.length === 1 ? '' : 's'} · {rows.length} card{rows.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      )}

      <div className="w-[240px] overflow-hidden rounded-2xl border border-slate-300/90 bg-white shadow-md dark:border-slate-700 dark:bg-slate-900">
        {/* Mini Browser Header */}
        <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
          <div className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
          </div>
          <div className="flex flex-1 items-center gap-1 truncate rounded-md bg-white px-2 py-0.5 text-[10px] text-slate-500 border border-slate-200/80 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400">
            <Globe className="h-2.5 w-2.5 shrink-0 text-slate-400" />
            <span className="truncate font-mono">{url}</span>
          </div>
        </div>

        {/* App Body */}
        <div className="p-3">
          <div className="mb-2.5 flex items-baseline justify-between">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{titleLabel}</h4>
              <p className="text-[10px] text-slate-400">
                {appState === 'empty'
                  ? '0 loaded'
                  : appState === 'loading'
                  ? 'Fetching rows...'
                  : `${rows.length} item${rows.length === 1 ? '' : 's'}`}
              </p>
            </div>
            <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-medium text-white dark:bg-indigo-600">
              All
            </span>
          </div>

          {appState === 'empty' && (
            <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center dark:border-slate-700 dark:bg-slate-950/40">
              <Package className="mb-2 h-7 w-7 text-slate-300 dark:text-slate-600" />
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                No products loaded yet
              </p>
              <p className="mt-1 text-[10px] text-slate-400">
                The page hasn&apos;t sent a SQL query to PostgreSQL yet.
              </p>
            </div>
          )}

          {appState === 'loading' && (
            <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 text-center dark:border-indigo-900/60 dark:bg-indigo-950/20">
              <Loader2 className="mb-2 h-6 w-6 animate-spin text-indigo-600" />
              <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
                Waiting for PostgreSQL rows...
              </p>
            </div>
          )}

          {appState !== 'empty' && appState !== 'loading' && (
            <div className="max-h-[300px] space-y-1.5 overflow-y-auto pr-0.5">
              {rows.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-[11px] text-slate-400 dark:border-slate-700">
                  Query returned 0 rows
                </div>
              ) : (
                rows.slice(0, 8).map((row, idx) => {
                  const primaryTitle =
                    getVal(row, [
                      'display_name',
                      'product_name',
                      'full_name',
                      'department_name',
                      'category_name',
                      'buyer_name',
                      'account_number',
                      'region_name',
                      'title',
                      'course_code',
                      'table_name',
                      'column_name',
                    ]) || String(row[0] ?? `Row ${idx + 1}`);

                  const subtitle =
                    getVal(row, [
                      'gear_group',
                      'category_name',
                      'job_title',
                      'city',
                      'order_status',
                      'status',
                      'grade',
                      'account_type',
                      'data_type',
                      'price_tier',
                    ]) ||
                    (cols.length > 1 && row[1] !== null && String(row[1]) !== primaryTitle
                      ? String(row[1])
                      : cols[0] || 'record');

                  const priceLike = getVal(row, [
                    'unit_price',
                    'price',
                    'salary',
                    'balance',
                    'revenue',
                    'total_spent',
                    'line_total',
                    'amount',
                    'avg_price',
                  ]);

                  const ratingLike = getVal(row, ['rating_score', 'rating', 'gpa', 'score', 'dept_rank']);

                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, delay: Math.min(idx * 0.04, 0.25) }}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 shadow-2xs dark:border-slate-700 dark:bg-slate-800/80"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-600 dark:bg-orange-950/70 dark:text-orange-300">
                          {template === 'orders' ? (
                            <ShoppingBag className="h-3 w-3" />
                          ) : template === 'table' ? (
                            <User className="h-3 w-3" />
                          ) : (
                            <Compass className="h-3 w-3" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                            {primaryTitle}
                          </div>
                          <div className="truncate text-[9.5px] text-slate-400">{subtitle}</div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        {priceLike !== null && (
                          <div className="font-mono text-[11px] font-bold text-slate-900 dark:text-slate-100">
                            ${Number(priceLike).toLocaleString()}
                          </div>
                        )}
                        {ratingLike !== null && (
                          <div className="inline-flex items-center gap-0.5 text-[9.5px] text-amber-600 dark:text-amber-400">
                            <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                            <span>{ratingLike}</span>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })
              )}
              {rows.length > 8 && (
                <div className="pt-1 text-center text-[10px] text-slate-400">
                  + {rows.length - 8} more rows in result table
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
