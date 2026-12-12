import React, { useState } from 'react';
import { RotateCcw, Settings, Shield, User } from 'lucide-react';
import { api } from '../api/client';
import { useAppStore } from '../store/useAppStore';
import { Badge, Button, Card } from '../components/ui/Primitives';

export const SettingsPage: React.FC = () => {
  const {
    user,
    setUser,
    theme,
    setTheme,
    language,
    setLanguage,
    editorFontSize,
    setEditorFontSize,
    bootstrap,
    refreshProgress,
  } = useAppStore();

  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res =
        authMode === 'register'
          ? await api.register({ username, display_name: displayName || username, password })
          : await api.login({ username, password });
      localStorage.setItem('sql_mastery_token', res.access_token);
      setUser(res.user);
      await bootstrap();
      setStatusMsg(`Signed in as ${res.user.display_name}!`);
      setPassword('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication failed');
    }
  };

  const handleSignOutToGuest = async () => {
    localStorage.removeItem('sql_mastery_token');
    setUser(null);
    await bootstrap();
    setStatusMsg('Switched back to local Guest Mode.');
  };

  const handleResetAllPracticeDbs = async () => {
    for (const ds of ['trail_base', 'ecommerce', 'college', 'banking', 'employees', 'sales', 'sandbox']) {
      await api.resetDatabase(ds);
    }
    setStatusMsg('All 7 isolated practice datasets restored to clean seed state.');
  };

  const handleResetProgress = async () => {
    await api.resetProgress();
    await refreshProgress();
    setStatusMsg('Learning progress cleared cleanly.');
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
          <Settings className="h-5 w-5 text-indigo-600" /> Preferences & Environment
        </h1>
        <p className="text-xs text-slate-500">
          Customize theme, Tamil/Tanglish beginner notes, editor size, account persistence, and reset practice databases.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Appearance & Learning Language</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Color Theme
            </label>
            <div className="flex gap-2">
              <Button variant={theme === 'light' ? 'primary' : 'secondary'} onClick={() => setTheme('light')}>
                Light
              </Button>
              <Button variant={theme === 'dark' ? 'primary' : 'secondary'} onClick={() => setTheme('dark')}>
                Dark
              </Button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Explanations Language
            </label>
            <div className="flex gap-2">
              <Button variant={language === 'en' ? 'primary' : 'secondary'} onClick={() => setLanguage('en')}>
                English Only
              </Button>
              <Button variant={language === 'en_ta' ? 'primary' : 'secondary'} onClick={() => setLanguage('en_ta')}>
                EN + தமிழ்
              </Button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
              SQL Editor Font Size ({editorFontSize}px)
            </label>
            <input
              type="range"
              min={12}
              max={20}
              value={editorFontSize}
              onChange={(e) => setEditorFontSize(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <User className="h-4 w-4 text-indigo-600" /> Learner Profile
          </h2>
          <Badge variant={user?.is_guest ? 'amber' : 'emerald'}>
            {user?.is_guest ? 'Local Guest Mode' : `Signed in: ${user?.username}`}
          </Badge>
        </div>

        {user && !user.is_guest ? (
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300">
              Progress persists permanently in PostgreSQL under account <strong>{user.username}</strong>.
            </span>
            <Button variant="secondary" onClick={handleSignOutToGuest}>
              Sign Out to Guest Mode
            </Button>
          </div>
        ) : (
          <form onSubmit={handleAuthSubmit} className="space-y-3">
            <div className="flex gap-2 text-xs">
              <Button
                type="button"
                size="xs"
                variant={authMode === 'register' ? 'primary' : 'secondary'}
                onClick={() => setAuthMode('register')}
              >
                Create Local Account
              </Button>
              <Button
                type="button"
                size="xs"
                variant={authMode === 'login' ? 'primary' : 'secondary'}
                onClick={() => setAuthMode('login')}
              >
                Sign In
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              {authMode === 'register' && (
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Display Name"
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              )}
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (6+ chars)"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <Button type="submit" variant="primary">
              {authMode === 'register' ? 'Create Account & Sync Progress' : 'Sign In'}
            </Button>
          </form>
        )}
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Shield className="h-4 w-4 text-rose-600" /> Sandbox & Reset Controls
        </h2>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={handleResetAllPracticeDbs}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset All Practice Datasets
          </Button>
          <Button variant="danger" onClick={handleResetProgress}>
            Reset Learning Progress
          </Button>
        </div>
      </Card>
    </div>
  );
};
