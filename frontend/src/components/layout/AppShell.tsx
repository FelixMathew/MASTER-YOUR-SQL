import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  Code2,
  Database,
  GraduationCap,
  LayoutDashboard,
  Terminal,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../ui/Primitives';
import { CommandSearchModal } from './CommandSearchModal';
import { TopNav } from './TopNav';

const MOBILE_NAV = [
  { to: '/', label: 'Home', icon: LayoutDashboard },
  { to: '/learn', label: 'Learn', icon: GraduationCap },
  { to: '/playground', label: 'SQL', icon: Terminal },
  { to: '/practice', label: 'Practice', icon: Code2 },
  { to: '/reference', label: 'Book', icon: BookOpen },
  { to: '/projects', label: 'Projects', icon: Database },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const bootstrap = useAppStore((s) => s.bootstrap);
  const backendOffline = useAppStore((s) => s.backendOffline);
  const [dismissedNotice, setDismissedNotice] = useState(false);
  const location = useLocation();

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      <TopNav />
      {backendOffline && !dismissedNotice && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/50 dark:text-amber-200">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                PostgreSQL/FastAPI backend is not reachable at{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono dark:bg-amber-900/60">
                  {import.meta.env.VITE_API_URL || '/api'}
                </code>
                . Run locally with <code className="font-mono">.\start-dev.ps1</code> or deploy{' '}
                <code className="font-mono">backend/</code> and set{' '}
                <code className="font-mono">VITE_API_URL</code> in GitHub repository variables.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDismissedNotice(true)}
              aria-label="Dismiss backend notice"
              className="rounded p-1 hover:bg-amber-100 dark:hover:bg-amber-900/60"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
      <CommandSearchModal />
      <main className="flex-1 flex flex-col pb-14 xl:pb-0">{children}</main>

      {/* Responsive bottom nav bar on mobile/tablet */}
      <nav className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white py-1.5 xl:hidden dark:border-slate-800 dark:bg-slate-950">
        {MOBILE_NAV.map(({ to, label, icon: Icon }) => {
          const active = to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);
          return (
            <Link
              key={to}
              to={to}
              className={cn(
                'flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium',
                active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
