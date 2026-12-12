import { create } from 'zustand';
import { api } from '../api/client';
import type { LanguageMode, ModuleSummary, ProgressDashboard, ThemeMode, UserProfile } from '../types';

interface AppState {
  user: UserProfile | null;
  theme: ThemeMode;
  language: LanguageMode;
  editorFontSize: number;
  modules: ModuleSummary[];
  totalLessons: number;
  progress: ProgressDashboard | null;
  searchOpen: boolean;
  sidebarCollapsed: boolean;
  fullscreenWorkspace: boolean;
  loadingBootstrap: boolean;
  backendOffline: boolean;

  bootstrap: () => Promise<void>;
  refreshProgress: () => Promise<void>;
  setTheme: (theme: ThemeMode) => void;
  setLanguage: (lang: LanguageMode) => void;
  setEditorFontSize: (size: number) => void;
  setSearchOpen: (open: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setFullscreenWorkspace: (full: boolean) => void;
  setUser: (user: UserProfile | null) => void;
}

function applyThemeClass(theme: ThemeMode) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

const storedTheme = (localStorage.getItem('sql_mastery_theme') as ThemeMode) || 'light';
applyThemeClass(storedTheme);

export const useAppStore = create<AppState>((set, get) => ({
  user: null,
  theme: storedTheme,
  language: (localStorage.getItem('sql_mastery_lang') as LanguageMode) || 'en',
  editorFontSize: Number(localStorage.getItem('sql_mastery_font_size') || '14'),
  modules: [],
  totalLessons: 0,
  progress: null,
  searchOpen: false,
  sidebarCollapsed: false,
  fullscreenWorkspace: false,
  loadingBootstrap: false,
  backendOffline: false,

  bootstrap: async () => {
    if (get().loadingBootstrap) return;
    set({ loadingBootstrap: true });
    try {
      const [user, courses, progress] = await Promise.all([
        api.getMe(),
        api.getCourses(),
        api.getProgress(),
      ]);
      const theme = user.preferred_theme || get().theme;
      const language = user.preferred_language || get().language;
      applyThemeClass(theme);
      set({
        user,
        theme,
        language,
        editorFontSize: user.editor_font_size || 14,
        modules: courses.modules,
        totalLessons: courses.total_lessons,
        progress,
        backendOffline: false,
      });
    } catch {
      set({ backendOffline: true });
    } finally {
      set({ loadingBootstrap: false });
    }
  },

  refreshProgress: async () => {
    try {
      const progress = await api.getProgress();
      set({ progress });
    } catch {
      // ignore transient error
    }
  },

  setTheme: (theme) => {
    applyThemeClass(theme);
    localStorage.setItem('sql_mastery_theme', theme);
    set({ theme });
    api.updateSettings({ preferred_theme: theme }).catch(() => {});
  },

  setLanguage: (language) => {
    localStorage.setItem('sql_mastery_lang', language);
    set({ language });
    api.updateSettings({ preferred_language: language }).catch(() => {});
  },

  setEditorFontSize: (size) => {
    localStorage.setItem('sql_mastery_font_size', String(size));
    set({ editorFontSize: size });
    api.updateSettings({ editor_font_size: size }).catch(() => {});
  },

  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
  setFullscreenWorkspace: (fullscreenWorkspace) => set({ fullscreenWorkspace }),
  setUser: (user) => set({ user }),
}));
