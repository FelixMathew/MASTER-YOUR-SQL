import React, { useMemo, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { PostgreSQL, sql as sqlLang } from '@codemirror/lang-sql';
import { keymap } from '@codemirror/view';
import { format as formatSql } from 'sql-formatter';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  Eraser,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import type { SqlExecuteResponse } from '../../types';
import { Badge, Button, Modal } from '../ui/Primitives';

interface SqlEditorPaneProps {
  value: string;
  onChange: (val: string) => void;
  dataset: string;
  onRun: () => void;
  onResetQuery: () => void;
  onResetDatabase?: () => void;
  onCheckAnswer?: () => void;
  checkLabel?: string;
  running?: boolean;
  checking?: boolean;
  result?: SqlExecuteResponse | null;
  minHeight?: string;
  compact?: boolean;
}

export const SqlEditorPane: React.FC<SqlEditorPaneProps> = ({
  value,
  onChange,
  dataset,
  onRun,
  onResetQuery,
  onResetDatabase,
  onCheckAnswer,
  checkLabel = 'Check Answer',
  running = false,
  checking = false,
  result,
  minHeight = '140px',
  compact = false,
}) => {
  const { theme, editorFontSize } = useAppStore();
  const [copied, setCopied] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');
  const [saveNotes, setSaveNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const extensions = useMemo(
    () => [
      sqlLang({ dialect: PostgreSQL }),
      keymap.of([
        {
          key: 'Mod-Enter',
          run: () => {
            onRun();
            return true;
          },
        },
      ]),
    ],
    [onRun]
  );

  const handleFormat = () => {
    try {
      const formatted = formatSql(value, { language: 'postgresql', tabWidth: 4, keywordCase: 'upper' });
      onChange(formatted);
    } catch {
      // keep unformatted if incomplete fragment
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors in restricted environments
    }
  };

  const handleSaveQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveTitle.trim() || !value.trim()) return;
    setSaving(true);
    try {
      await api.saveQuery({
        title: saveTitle.trim(),
        dataset,
        sql_text: value,
        notes: saveNotes.trim() || undefined,
      });
      setSaveOpen(false);
      setSaveTitle('');
      setSaveNotes('');
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const execOrder = result?.analysis?.execution_order || [];

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-200 bg-slate-50/80 px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">SQL</span>
          <Badge variant="default" className="font-mono text-[10px]">
            postgres
          </Badge>
          <span className="hidden sm:inline text-[10px] text-slate-400">Ctrl+Enter to run</span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Button size="xs" variant="ghost" onClick={handleFormat} title="Format SQL">
            <Sparkles className="h-3 w-3" />
            {!compact && <span>Format</span>}
          </Button>
          <Button size="xs" variant="ghost" onClick={handleCopy} title="Copy SQL">
            {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
            {!compact && <span>{copied ? 'Copied' : 'Copy'}</span>}
          </Button>
          <Button size="xs" variant="ghost" onClick={() => setSaveOpen(true)} title="Save Query">
            <BookmarkPlus className="h-3 w-3" />
            {!compact && <span>{savedBanner ? 'Saved!' : 'Save'}</span>}
          </Button>
          <Button size="xs" variant="ghost" onClick={() => onChange('')} title="Clear editor">
            <Eraser className="h-3 w-3" />
          </Button>
          <Button size="xs" variant="ghost" onClick={onResetQuery} title="Reset query to lesson starter">
            <RotateCcw className="h-3 w-3" />
          </Button>
          {onResetDatabase && (
            <Button
              size="xs"
              variant="secondary"
              onClick={onResetDatabase}
              title="Reset practice database to initial clean rows"
            >
              Reset DB
            </Button>
          )}
          {onCheckAnswer && (
            <Button size="xs" variant="success" onClick={onCheckAnswer} disabled={checking}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{checking ? 'Checking...' : checkLabel}</span>
            </Button>
          )}
          <Button size="xs" variant="primary" onClick={onRun} disabled={running}>
            <Play className="h-3 w-3 fill-current" />
            <span>{running ? 'Running...' : 'Run'}</span>
          </Button>
        </div>
      </div>

      {/* CodeMirror 6 SQL Editor */}
      <div className="border-b border-slate-100 dark:border-slate-800" style={{ fontSize: `${editorFontSize}px` }}>
        <CodeMirror
          value={value}
          onChange={onChange}
          extensions={extensions}
          theme={theme === 'dark' ? 'dark' : 'light'}
          minHeight={minHeight}
          maxHeight="260px"
          basicSetup={{
            lineNumbers: true,
            highlightActiveLineGutter: true,
            foldGutter: false,
            autocompletion: true,
          }}
        />
      </div>

      {/* Execution Order & Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 px-2.5 py-1.5 text-[11px] dark:bg-slate-950/60">
        <div className="flex flex-wrap items-center gap-1 text-slate-500 dark:text-slate-400">
          <span className="font-medium">Runs as:</span>
          {execOrder.length > 0 ? (
            execOrder.map((clause, idx) => (
              <React.Fragment key={`${clause}-${idx}`}>
                <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 shadow-2xs border border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700">
                  {clause}
                </span>
                {idx < execOrder.length - 1 && <span className="text-slate-400">→</span>}
              </React.Fragment>
            ))
          ) : (
            <span className="font-mono text-[10px]">FROM → SELECT</span>
          )}
        </div>

        {result && (
          <div className="flex items-center gap-2 font-mono text-[10px]">
            {result.ok ? (
              <>
                <span className="text-emerald-700 dark:text-emerald-400">
                  {result.row_count} row{result.row_count === 1 ? '' : 's'}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-500">{result.execution_ms} ms</span>
                {result.mutated_database && (
                  <Badge variant="amber">DB Modified</Badge>
                )}
              </>
            ) : (
              <span className="text-rose-600 font-medium">Error</span>
            )}
          </div>
        )}
      </div>

      {/* Friendly PostgreSQL Error Banner */}
      {result && !result.ok && (
        <div className="border-t border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <div className="font-mono text-[11px] font-semibold">{result.error_message}</div>
              {result.error_hint && (
                <div className="mt-1 text-[11px] text-rose-700 dark:text-rose-300">
                  <strong>Hint:</strong> {result.error_hint}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Save Query Modal */}
      <Modal open={saveOpen} onClose={() => setSaveOpen(false)} title="Save SQL Query">
        <form onSubmit={handleSaveQuery} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Title
            </label>
            <input
              required
              value={saveTitle}
              onChange={(e) => setSaveTitle(e.target.value)}
              placeholder="e.g., Top 2 Earners per Department"
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              value={saveNotes}
              onChange={(e) => setSaveNotes(e.target.value)}
              placeholder="What does this query calculate?"
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setSaveOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Query'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
