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
  shortLabel: string;
  icon: typeof LayoutDashboard;
  group: 'core' | 'growth' | 'admin';
  colorVar: string;
  softVar: string;
}> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard, group: 'core', colorVar: 'var(--sx-accent)', softVar: 'var(--sx-accent-soft)' },
  { id: 'syllabus', label: 'Syllabus', shortLabel: 'Syllabus', icon: BookOpen, group: 'core', colorVar: 'var(--sx-teal)', softVar: 'var(--sx-teal-soft)' },
  { id: 'planner', label: 'Study Planner', shortLabel: 'Plan', icon: CalendarDays, group: 'core', colorVar: 'var(--sx-sky)', softVar: 'var(--sx-sky-soft)' },
  { id: 'backlog', label: 'Backlog Recovery', shortLabel: 'Backlog', icon: LifeBuoy, group: 'core', colorVar: 'var(--sx-coral)', softVar: 'var(--sx-coral-soft)' },
  { id: 'focus', label: 'Focus Room', shortLabel: 'Focus', icon: Clock, group: 'core', colorVar: 'var(--sx-rose)', softVar: 'var(--sx-rose-soft)' },
  { id: 'consistency', label: 'Consistency', shortLabel: 'Rhythm', icon: HeartHandshake, group: 'growth', colorVar: 'var(--sx-success)', softVar: 'var(--sx-success-soft)' },
  { id: 'revision', label: 'Revision Centre', shortLabel: 'Revision', icon: RefreshCw, group: 'growth', colorVar: 'var(--sx-warning)', softVar: 'var(--sx-warning-soft)' },
  { id: 'analytics', label: 'Analytics', shortLabel: 'Stats', icon: BarChart3, group: 'growth', colorVar: 'var(--sx-violet)', softVar: 'var(--sx-violet-soft)' },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings, group: 'growth', colorVar: 'var(--sx-text-secondary)', softVar: 'var(--sx-surface-subtle)' },
  { id: 'admin', label: 'Admin Panel', shortLabel: 'Admin', icon: ShieldCheck, group: 'admin', colorVar: 'var(--sx-accent)', softVar: 'var(--sx-accent-soft)' },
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

  const activeNav = NAV_ITEMS.find((n) => n.id === route) ?? NAV_ITEMS[0];

  const navigate = (next: AppRoute) => {
    setRoute(next);
    setDrawerOpen(false);
  };

  const renderNavButton = (item: (typeof NAV_ITEMS)[number]) => {
    const Icon = item.icon;
    const active = route === item.id;
    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={() => navigate(item.id)}
          aria-current={active ? 'page' : undefined}
          className={`flex w-full items-center justify-between rounded-2xl px-2.5 py-2 text-sm font-semibold transition-all cursor-pointer ${
            active
              ? 'text-[var(--sx-text)] shadow-sm'
              : 'text-[var(--sx-text-secondary)] hover:bg-[var(--sx-surface-subtle)] hover:text-[var(--sx-text)]'
          }`}
          style={active ? { backgroundColor: item.softVar } : undefined}
        >
          <span className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-transform"
              style={{
                backgroundColor: active ? item.colorVar : item.softVar,
                color: active ? '#ffffff' : item.colorVar,
              }}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span>{item.label}</span>
          </span>
          {item.id === 'backlog' && backlogCount > 0 && (
            <span className="rounded-full bg-[var(--sx-coral-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--sx-coral)] tabular-nums">
              {backlogCount}
            </span>
          )}
          {item.id === 'focus' && timer.status !== 'idle' && (
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-[var(--sx-success)] animate-pulse" aria-label="Timer active" />
          )}
        </button>
      </li>
    );
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center justify-between px-4 py-5">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="flex items-center gap-3 text-left cursor-pointer"
        >
          <span className="sx-sunrise flex h-10 w-10 items-center justify-center !rounded-2xl text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <div className="text-base font-extrabold tracking-tight text-[var(--sx-text)] leading-none">
              {APP_NAME}
            </div>
            <div className="mt-1 text-[11px] font-medium text-[var(--sx-text-muted)] leading-none">
              Your Study Space
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--sx-text-muted)] hover:bg-[var(--sx-surface-subtle)] lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 pb-4">
        <div className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--sx-text-muted)]">
          Study
        </div>
        <ul className="space-y-1.5">
          {NAV_ITEMS.filter((i) => i.group === 'core').map(renderNavButton)}
        </ul>

        <div className="mt-6 mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--sx-text-muted)]">
          Progress
        </div>
        <ul className="space-y-1.5">
          {NAV_ITEMS.filter((i) => i.group === 'growth').map(renderNavButton)}
        </ul>

        {user?.isAdmin && (
          <>
            <div className="mt-6 mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--sx-text-muted)]">
              Owner
            </div>
            <ul className="space-y-1.5">
              {NAV_ITEMS.filter((i) => i.group === 'admin').map(renderNavButton)}
            </ul>
          </>
        )}
      </nav>

      {/* Footer user card */}
      <div className="border-t border-[var(--sx-border)] p-3 space-y-2.5">
        <div className="flex items-center justify-between px-1.5">
          <BackendBadge />
          <button
            type="button"
            onClick={toggleQuick}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--sx-surface-subtle)] text-[var(--sx-text-secondary)] hover:brightness-95 cursor-pointer"
          >
            {resolvedTheme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-500" />}
          </button>
        </div>

        <div className="sx-surface-subtle flex items-center gap-2.5 px-3 py-2.5">
          {data.profile?.avatarUrl ? (
            <img
              src={data.profile.avatarUrl}
              alt={displayName}
              className="h-9 w-9 rounded-full object-cover ring-2 ring-white/80"
            />
          ) : (
            <div className="sx-sunrise flex h-9 w-9 shrink-0 items-center justify-center !rounded-full text-xs font-bold text-white">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-[var(--sx-text)]">{displayName}</div>
            <div className="truncate text-xs text-[var(--sx-text-muted)]">
              {data.profile?.classLevel ?? 'Class 12'} · {data.profile?.educationBoard ?? 'CBSE'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            aria-label="Log out"
            title="Log out"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--sx-text-muted)] hover:bg-[var(--sx-danger-soft)] hover:text-[var(--sx-danger)] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[var(--sx-border)] bg-[var(--sx-surface)]/92 backdrop-blur-md lg:sticky lg:top-0 lg:block lg:h-dvh">
        {renderSidebarContent()}
      </aside>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <button
            type="button"
            aria-label="Close menu backdrop"
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 h-dvh w-72 max-w-[85vw] border-r border-[var(--sx-border)] bg-[var(--sx-surface)] shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[var(--sx-border)] bg-[var(--sx-surface)]/88 px-4 py-3 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--sx-border)] bg-[var(--sx-surface-subtle)] text-[var(--sx-text)] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className="hidden h-2.5 w-2.5 rounded-full sm:inline-block"
                  style={{ backgroundColor: activeNav.colorVar }}
                />
                <span className="truncate text-base font-bold text-[var(--sx-text)]">
                  {activeNav.label}
                </span>
              </div>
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
                className="inline-flex items-center gap-2 rounded-full bg-[var(--sx-rose-soft)] px-3.5 py-1.5 text-xs font-bold text-[var(--sx-rose)] tabular-nums cursor-pointer"
                title="Open active Focus Room session"
              >
                <span className={`h-2 w-2 rounded-full bg-[var(--sx-rose)] ${timer.status === 'running' ? 'animate-pulse' : ''}`} />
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--sx-surface-subtle)] text-[var(--sx-text-secondary)] lg:hidden cursor-pointer"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-500" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-5 pb-24 lg:px-8 lg:py-7">
          {appConfig?.maintenanceBanner && appConfig.maintenanceMessage && (
            <div
              role="status"
              className="mb-5 rounded-2xl border border-[var(--sx-warning)]/30 bg-[var(--sx-warning-soft)] px-4 py-3 text-sm font-medium text-[var(--sx-warning)]"
            >
              {appConfig.maintenanceMessage}
            </div>
          )}
          {children}
        </main>

        {/* Friendly Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Quick mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[var(--sx-border)] bg-[var(--sx-surface)]/95 px-2 py-1.5 backdrop-blur-md lg:hidden"
        >
          {NAV_ITEMS.filter((i) => i.group === 'core').map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className="relative flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold cursor-pointer"
                style={{ color: active ? item.colorVar : 'var(--sx-text-muted)' }}
              >
                <span
                  className="flex h-7 w-10 items-center justify-center rounded-full transition-colors"
                  style={{ backgroundColor: active ? item.softVar : 'transparent' }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.shortLabel}</span>
                {item.id === 'backlog' && backlogCount > 0 && (
                  <span className="absolute right-2 top-0.5 h-2 w-2 rounded-full bg-[var(--sx-coral)]" />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
