import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Bookmark,
  Briefcase,
  Code2,
  Database,
  FolderKanban,
  Globe,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Maximize2,
  Minimize2,
  Moon,
  Search,
  Settings,
  Sun,
  Terminal,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../ui/Primitives';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/learn', label: 'Learn', icon: GraduationCap },
  { to: '/curriculum', label: 'Curriculum', icon: FolderKanban },
  { to: '/playground', label: 'Playground', icon: Terminal },
  { to: '/practice', label: 'Practice', icon: Code2 },
  { to: '/quizzes', label: 'Quizzes', icon: HelpCircle },
  { to: '/reference', label: 'Reference', icon: BookOpen },
  { to: '/interview', label: 'Interview', icon: Briefcase },
  { to: '/projects', label: 'Projects', icon: Database },
];

export const TopNav: React.FC = () => {
  const location = useLocation();
  const {
    theme,
    setTheme,
    language,
    setLanguage,
    setSearchOpen,
    user,
    fullscreenWorkspace,
    setFullscreenWorkspace,
  } = useAppStore();

  const isLearn = location.pathname.startsWith('/learn');

  return (
    <header className="sticky top-0 z-40 flex h-13 w-full items-center justify-between border-b border-slate-200 bg-white px-3 lg:px-4 dark:border-slate-800 dark:bg-slate-950">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F172A] text-white shadow-xs transition-transform group-hover:scale-105 dark:bg-indigo-600">
            <Database className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              SQL Mastery Lab
            </span>
          </div>
        </Link>

        {/* Primary nav */}
        <nav className="ml-2 hidden xl:flex items-center gap-0.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active =
              to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(to);
            return (
              <Link
                key={to}
                to={to}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Right utilities */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setSearchOpen(true)}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-500 transition-colors hover:border-slate-300 hover:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-600"
          title="Search lessons, SQL keywords, errors (Ctrl+K)"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Search lessons, clauses...</span>
          <kbd className="hidden md:inline-block rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400 dark:border-slate-700 dark:bg-slate-800">
            Ctrl K
          </kbd>
        </button>

        {/* Language Toggle (English vs English + Tamil/Tanglish) */}
        <button
          onClick={() => setLanguage(language === 'en' ? 'en_ta' : 'en')}
          className={cn(
            'inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors',
            language === 'en_ta'
              ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          )}
          title="Toggle optional Tamil / Tanglish beginner explanations"
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{language === 'en_ta' ? 'EN + தமிழ்' : 'EN'}</span>
        </button>

        {/* Theme toggle */}
        <button
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          aria-label="Toggle color theme"
        >
          {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
        </button>

        <Link
          to="/analytics"
          className="hidden sm:inline-flex rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          title="Progress Analytics"
        >
          <BarChart3 className="h-3.5 w-3.5" />
        </Link>

        <Link
          to="/saved"
          className="hidden sm:inline-flex rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          title="Saved Queries"
        >
          <Bookmark className="h-3.5 w-3.5" />
        </Link>

        {isLearn && (
          <button
            onClick={() => setFullscreenWorkspace(!fullscreenWorkspace)}
            className="hidden md:inline-flex rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            title={fullscreenWorkspace ? 'Exit full-screen workspace' : 'Full-screen workspace'}
          >
            {fullscreenWorkspace ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        )}

        <Link
          to="/settings"
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1.5 pr-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          title="Account & Settings"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-semibold text-white">
            {(user?.display_name || 'G')[0].toUpperCase()}
          </span>
          <span className="hidden md:inline max-w-[100px] truncate">
            {user?.display_name || 'Guest Learner'}
          </span>
          <Settings className="h-3 w-3 text-slate-400 xl:hidden" />
        </Link>
      </div>
    </header>
  );
};
