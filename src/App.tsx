import { Suspense, lazy } from 'react';
import { AlertCircle, GraduationCap, Loader2, RefreshCw } from 'lucide-react';
import { AppProvider } from './context/AppContext';
import { useApp } from './context/appContextStore';
import { ThemeProvider } from './context/ThemeContext';
import { AppShell } from './components/layout/AppShell';
import { Button } from './components/ui/Button';
import { ToastContainer } from './components/ui/ToastContainer';
import { AuthPage } from './pages/AuthPage';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const SyllabusPage = lazy(() => import('./pages/SyllabusPage').then((m) => ({ default: m.SyllabusPage })));
const PlannerPage = lazy(() => import('./pages/PlannerPage').then((m) => ({ default: m.PlannerPage })));
const BacklogPage = lazy(() => import('./pages/BacklogPage').then((m) => ({ default: m.BacklogPage })));
const FocusRoomPage = lazy(() => import('./pages/FocusRoomPage').then((m) => ({ default: m.FocusRoomPage })));
const ConsistencyPage = lazy(() => import('./pages/ConsistencyPage').then((m) => ({ default: m.ConsistencyPage })));
const RevisionPage = lazy(() => import('./pages/RevisionPage').then((m) => ({ default: m.RevisionPage })));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

function PageLoader() {
  return (
    <div className="flex min-h-[240px] items-center justify-center gap-2 text-sm text-[var(--sx-text-muted)]">
      <Loader2 className="h-4 w-4 animate-spin text-[var(--sx-accent)]" />
      Loading view…
    </div>
  );
}

function ScholarXRouter() {
  const { user, authLoading, dataLoading, dataError, refreshData, route } = useApp();

  if (authLoading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-[var(--sx-bg)]">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--sx-accent)] text-white shadow-sm">
          <GraduationCap className="h-6 w-6" />
        </span>
        <div className="flex items-center gap-2 text-sm text-[var(--sx-text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading ScholarX…
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthPage />
        <ToastContainer />
      </>
    );
  }

  return (
    <AppShell>
      {dataError && (
        <div
          role="alert"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--sx-danger-soft)] px-4 py-3 text-sm text-[var(--sx-danger)]"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {dataError}
          </span>
          <Button size="sm" variant="secondary" onClick={() => void refreshData()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {dataLoading && (
        <div className="mb-4 flex items-center gap-2 text-xs text-[var(--sx-text-muted)]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Syncing your workspace…
        </div>
      )}

      <Suspense fallback={<PageLoader />}>
        {route === 'dashboard' && <DashboardPage />}
        {route === 'syllabus' && <SyllabusPage />}
        {route === 'planner' && <PlannerPage />}
        {route === 'backlog' && <BacklogPage />}
        {route === 'focus' && <FocusRoomPage />}
        {route === 'consistency' && <ConsistencyPage />}
        {route === 'revision' && <RevisionPage />}
        {route === 'analytics' && <AnalyticsPage />}
        {route === 'settings' && <SettingsPage />}
        {route === 'admin' && <AdminPage />}
      </Suspense>

      <ToastContainer />
    </AppShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <ScholarXRouter />
      </AppProvider>
    </ThemeProvider>
  );
}
