import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Clock,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { useApp, type AppRoute } from '../../context/appContextStore';
import { useTheme } from '../../context/themeContextStore';
import { APP_NAME, APP_TAGLINE } from '../../shared/constants';
import { formatDurationSeconds } from '../../shared/dateUtils';
import { getBacklogTasks } from '../../shared/engines/backlogEngine';
import { BackendBadge } from './BackendBadge';

const NAV_ITEMS: Array<{
  id: AppRoute;
  label: string;
  icon: typeof LayoutDashboard;
  group: 'core' | 'growth' | 'admin';
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'core' },
  { id: 'syllabus', label: 'Syllabus', icon: BookOpen, group: 'core' },
  { id: 'planner', label: 'Study Planner', icon: CalendarDays, group: 'core' },
  { id: 'backlog', label: 'Backlog Recovery', icon: LifeBuoy, group: 'core' },
  { id: 'focus', label: 'Focus Room', icon: Clock, group: 'core' },
  { id: 'consistency', label: 'Consistency', icon: HeartHandshake, group: 'growth' },
  { id: 'revision', label: 'Revision Centre', icon: RefreshCw, group: 'growth' },
  { id: 'analytics', label: 'Analytics', icon: BarChart3, group: 'growth' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'growth' },
  { id: 'admin', label: 'Admin Panel', icon: ShieldCheck, group: 'admin' },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, data, appConfig, route, setRoute, signOut, timer } = useApp();
  const { resolvedTheme, toggleQuick } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const backlogCount = getBacklogTasks(data.tasks).length;
  const displayName = data.profile?.fullName || user?.fullName || 'Student';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'SX';

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === route)?.label ?? 'Dashboard';

  const navigate = (next: AppRoute) => {
    setRoute(next);
    setDrawerOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center justify-between px-4 py-5">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--sx-accent)] text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <div className="font-bold tracking-tight text-[var(--sx-text)] leading-none">{APP_NAME}</div>
            <div className="mt-1 text-[11px] text-[var(--sx-text-muted)] leading-none">Student OS</div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--sx-text-muted)] hover:bg-[var(--sx-surface-subtle)] lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 pb-4">
        <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--sx-text-muted)]">
          Core Study
        </div>
        <ul className="space-y-1">
          {NAV_ITEMS.filter((i) => i.group === 'core').map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => navigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--sx-accent-soft)] text-[var(--sx-accent-text)]'
                      : 'text-[var(--sx-text-secondary)] hover:bg-[var(--sx-surface-subtle)] hover:text-[var(--sx-text)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'backlog' && backlogCount > 0 && (
                    <span className="rounded-full bg-[var(--sx-warning-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sx-warning)] tabular-nums">
                      {backlogCount}
                    </span>
                  )}
                  {item.id === 'focus' && timer.status !== 'idle' && (
                    <span className="inline-flex h-2 w-2 rounded-full bg-[var(--sx-success)]" aria-label="Timer active" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--sx-text-muted)]">
          Progress &amp; Account
        </div>
        <ul className="space-y-1">
          {NAV_ITEMS.filter((i) => i.group === 'growth').map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => navigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--sx-accent-soft)] text-[var(--sx-accent-text)]'
                      : 'text-[var(--sx-text-secondary)] hover:bg-[var(--sx-surface-subtle)] hover:text-[var(--sx-text)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {user?.isAdmin && (
          <>
            <div className="mt-6 mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--sx-text-muted)]">
              Owner
            </div>
            <ul className="space-y-1">
              {NAV_ITEMS.filter((i) => i.group === 'admin').map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => navigate(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--sx-accent-soft)] text-[var(--sx-accent-text)]'
                          : 'text-[var(--sx-text-secondary)] hover:bg-[var(--sx-surface-subtle)] hover:text-[var(--sx-text)]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </nav>

      {/* Footer user card */}
      <div className="border-t border-[var(--sx-border)] p-3 space-y-2">
        <div className="flex items-center justify-between px-2">
          <BackendBadge />
          <button
            type="button"
            onClick={toggleQuick}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--sx-text-secondary)] hover:bg-[var(--sx-surface-subtle)] cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="sx-surface-subtle flex items-center gap-2.5 px-3 py-2.5">
          {data.profile?.avatarUrl ? (
            <img
              src={data.profile.avatarUrl}
              alt={displayName}
              className="h-9 w-9 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--sx-accent-soft)] text-xs font-bold text-[var(--sx-accent-text)]">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-[var(--sx-text)]">{displayName}</div>
            <div className="truncate text-xs text-[var(--sx-text-muted)]">
              {data.profile?.classLevel ?? 'Class 12'} · {data.profile?.educationBoard ?? 'CBSE'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            aria-label="Log out"
            title="Log out"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--sx-text-muted)] hover:bg-[var(--sx-danger-soft)] hover:text-[var(--sx-danger)] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-[var(--sx-bg)]">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[var(--sx-border)] bg-[var(--sx-surface)] lg:sticky lg:top-0 lg:block lg:h-dvh">
        {renderSidebarContent()}
      </aside>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <button
            type="button"
            aria-label="Close menu backdrop"
            className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 h-dvh w-72 max-w-[85vw] border-r border-[var(--sx-border)] bg-[var(--sx-surface)] shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[var(--sx-border)] bg-[var(--sx-surface)]/92 px-4 py-3 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--sx-border)] bg-[var(--sx-surface-subtle)] text-[var(--sx-text)] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="truncate text-base font-semibold text-[var(--sx-text)]">{activeNavLabel}</div>
              <div className="hidden truncate text-xs text-[var(--sx-text-muted)] sm:block">
                {APP_TAGLINE}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {timer.status !== 'idle' && (
              <button
                type="button"
                onClick={() => navigate('focus')}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--sx-success-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--sx-success)] tabular-nums cursor-pointer"
                title="Open active Focus Room session"
              >
                <span className={`h-2 w-2 rounded-full bg-[var(--sx-success)] ${timer.status === 'running' ? 'animate-pulse' : ''}`} />
                {timer.status === 'paused' ? 'Paused' : 'Focusing'} · {formatDurationSeconds(timer.elapsedSeconds)}
              </button>
            )}
            <div className="sm:hidden">
              <BackendBadge compact />
            </div>
            <button
              type="button"
              onClick={toggleQuick}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--sx-text-secondary)] hover:bg-[var(--sx-surface-subtle)] lg:hidden cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 lg:px-8 lg:py-7">
          {appConfig?.maintenanceBanner && appConfig.maintenanceMessage && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-[var(--sx-warning)]/30 bg-[var(--sx-warning-soft)] px-4 py-3 text-sm text-[var(--sx-warning)]"
            >
              {appConfig.maintenanceMessage}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
