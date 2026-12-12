import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { CurriculumPage } from './pages/CurriculumPage';
import { DashboardPage } from './pages/DashboardPage';
import { InterviewPage } from './pages/InterviewPage';
import { LearnWorkspacePage } from './pages/LearnWorkspacePage';
import { PlaygroundPage } from './pages/PlaygroundPage';
import { PracticePage } from './pages/PracticePage';
import { ProjectsPage } from './pages/ProjectsPage';
import { QuizzesPage } from './pages/QuizzesPage';
import { ReferencePage } from './pages/ReferencePage';
import { SavedQueriesPage } from './pages/SavedQueriesPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

  return (
    <BrowserRouter basename={basename}>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/curriculum" element={<CurriculumPage />} />
          <Route path="/learn" element={<LearnWorkspacePage />} />
          <Route path="/learn/:lessonSlug" element={<LearnWorkspacePage />} />
          <Route path="/playground" element={<PlaygroundPage />} />
          <Route path="/practice" element={<PracticePage />} />
          <Route path="/quizzes" element={<QuizzesPage />} />
          <Route path="/reference" element={<ReferencePage />} />
          <Route path="/interview" element={<InterviewPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:projectSlug" element={<ProjectsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/saved" element={<SavedQueriesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
