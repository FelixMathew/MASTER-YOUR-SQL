import React from 'react';
import { Cpu, Database, Filter, GitMerge, Layers, Search } from 'lucide-react';
import { Badge } from '../ui/Primitives';

interface PlanNode {
  'Node Type': string;
  'Relation Name'?: string;
  'Index Name'?: string;
  'Startup Cost'?: number;
  'Total Cost'?: number;
  'Plan Rows'?: number;
  'Actual Rows'?: number;
  'Actual Total Time'?: number;
  'Actual Loops'?: number;
  Filter?: string;
  'Index Cond'?: string;
  'Shared Hit Blocks'?: number;
  'Shared Read Blocks'?: number;
  Plans?: PlanNode[];
}

const NodeItem: React.FC<{ node: PlanNode; depth?: number }> = ({ node, depth = 0 }) => {
  const nodeType = node['Node Type'] || 'Operation';
  const isSeq = nodeType.includes('Seq Scan');
  const isIndex = nodeType.includes('Index');
  const isJoin = nodeType.includes('Join') || nodeType.includes('Loop');
  const isAgg = nodeType.includes('Aggregate') || nodeType.includes('Group');

  return (
    <div className={depth > 0 ? 'ml-5 border-l-2 border-indigo-200 pl-3 dark:border-indigo-800' : ''}>
      <div className="mb-2 rounded-lg border border-slate-200 bg-white p-2.5 shadow-2xs dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {isIndex ? (
              <Search className="h-3.5 w-3.5 text-emerald-600" />
            ) : isJoin ? (
              <GitMerge className="h-3.5 w-3.5 text-indigo-600" />
            ) : isAgg ? (
              <Layers className="h-3.5 w-3.5 text-amber-600" />
            ) : isSeq ? (
              <Database className="h-3.5 w-3.5 text-orange-600" />
            ) : (
              <Cpu className="h-3.5 w-3.5 text-slate-500" />
            )}
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{nodeType}</span>
            {node['Relation Name'] && (
              <Badge variant="indigo" className="font-mono">
                {node['Relation Name']}
              </Badge>
            )}
            {node['Index Name'] && (
              <Badge variant="emerald" className="font-mono">
                {node['Index Name']}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2 font-mono text-[10px] text-slate-500">
            <span>cost={node['Total Cost']}</span>
            <span>est={node['Plan Rows']}</span>
            {node['Actual Rows'] !== undefined && (
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                actual={node['Actual Rows']}
              </span>
            )}
            {node['Actual Total Time'] !== undefined && (
              <span className="font-semibold text-indigo-700 dark:text-indigo-400">
                {node['Actual Total Time']} ms
              </span>
            )}
          </div>
        </div>

        {(node.Filter || node['Index Cond']) && (
          <div className="mt-1.5 flex items-center gap-1.5 rounded bg-slate-50 px-2 py-1 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <Filter className="h-3 w-3 shrink-0 text-slate-400" />
            <span className="truncate">{node['Index Cond'] || node.Filter}</span>
          </div>
        )}

        {(node['Shared Hit Blocks'] !== undefined || node['Shared Read Blocks'] !== undefined) && (
          <div className="mt-1 text-[10px] font-mono text-slate-400">
            Buffers: shared hit={node['Shared Hit Blocks'] || 0}, read={node['Shared Read Blocks'] || 0}
            {node['Actual Loops'] && node['Actual Loops'] > 1 ? ` · loops=${node['Actual Loops']}` : ''}
          </div>
        )}
      </div>

      {node.Plans?.map((child, i) => (
        <NodeItem key={i} node={child} depth={depth + 1} />
      ))}
    </div>
  );
};

export const ExplainPlanTree: React.FC<{ planJson: Record<string, any> }> = ({ planJson }) => {
  const rootPlan: PlanNode | undefined = planJson?.Plan;
  if (!rootPlan) return null;

  return (
    <div className="w-[520px] rounded-xl border border-indigo-200 bg-white/95 p-3 shadow-md dark:border-indigo-900 dark:bg-slate-900">
      <div className="mb-2.5 flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
            PostgreSQL Query Execution Plan
          </div>
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
            Read deepest leaf nodes first → flow upward
          </div>
        </div>
        {planJson['Execution Time'] !== undefined && (
          <Badge variant="emerald" className="font-mono">
            Exec: {planJson['Execution Time']} ms
          </Badge>
        )}
      </div>

      <NodeItem node={rootPlan} />
    </div>
  );
};
