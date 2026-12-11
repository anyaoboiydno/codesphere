/** Кореневий компонент: таблиця маршрутів застосунку. */
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, RoleGate } from './components/ProtectedRoute';
import { FullScreenSpinner } from './components/ui';
import AdminPage from './pages/AdminPage';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import LabEditorPage from './pages/LabEditorPage';
import ProfilePage from './pages/ProfilePage';
import ResultsPage from './pages/ResultsPage';

// Сторінки з редактором коду завантажуються окремим чанком (CodeMirror — найважча залежність)
const WorkspacePage = lazy(() => import('./pages/WorkspacePage'));
const SubmissionPage = lazy(() => import('./pages/SubmissionPage'));

export default function App() {
  return (
    <Suspense fallback={<FullScreenSpinner />}>
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/labs/new" element={<RoleGate roles={['TEACHER', 'ADMIN']}><LabEditorPage /></RoleGate>} />
          <Route path="/labs/:labId/edit" element={<RoleGate roles={['TEACHER', 'ADMIN']}><LabEditorPage /></RoleGate>} />
          <Route path="/labs/:labId" element={<WorkspacePage />} />
          <Route path="/submissions/:id" element={<SubmissionPage />} />
          <Route path="/results" element={<RoleGate roles={['TEACHER', 'ADMIN']}><ResultsPage /></RoleGate>} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/admin" element={<RoleGate roles={['ADMIN']}><AdminPage /></RoleGate>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
