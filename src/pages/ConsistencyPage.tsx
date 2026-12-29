import { useMemo } from 'react';
import { CalendarDays, CheckCircle2, Clock, HeartHandshake } from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/appContextStore';
import {
  formatDurationMinutes,
  formatHoursCompact,
  formatShortDate,
  todayKey,
} from '../shared/dateUtils';
import { buildConsistencySummary } from '../shared/engines/consistencyEngine';
import { Badge } from '../components/ui/Badge';
import { ProgressBar } from '../components/ui/ProgressBar';

const LEVEL_COLORS: Record<number, string> = {
  0: 'var(--sx-surface-subtle)',
  1: 'color-mix(in srgb, var(--sx-success) 24%, var(--sx-surface-subtle))',
  2: 'color-mix(in srgb, var(--sx-success) 48%, var(--sx-surface-subtle))',
  3: 'color-mix(in srgb, var(--sx-success) 74%, var(--sx-surface-subtle))',
  4: 'var(--sx-success)',
};

export function ConsistencyPage() {
  const { data, updatePreferences } = useApp();
  const weeklyTarget = data.preferences?.weeklyTargetDays ?? 5;

  const summary = useMemo(
    () => buildConsistencySummary(data.activity, weeklyTarget, todayKey()),
    [data.activity, weeklyTarget]
  );

  const recentActivity = useMemo(
    () =>
      [...data.activity]
        .filter((a) => a.focusedSeconds > 0 || a.tasksCompleted > 0 || a.revisionsCompleted > 0)
        .sort((a, b) => b.activityDate.localeCompare(a.activityDate))
        .slice(0, 10),
    [data.activity]
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Consistency Centre</h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--sx-text-secondary)]">
            Sustainable progress matters more than perfection. Rest days never erase your history or reset what you have built.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <label htmlFor="weekly-target" className="text-xs font-medium text-[var(--sx-text-muted)]">
            Weekly goal:
          </label>
          <select
            id="weekly-target"
            value={weeklyTarget}
            onChange={(e) => void updatePreferences({ weeklyTargetDays: Number(e.target.value) })}
            className="sx-input !w-auto !min-h-[36px] !py-1 !text-sm"
          >
            {[2, 3, 4, 5, 6, 7].map((d) => (
              <option key={d} value={d}>{d} days / week</option>
            ))}
          </select>
        </div>
      </section>

      {/* Encouraging Banner */}
      <section className="sx-card p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--sx-success-soft)] text-[var(--sx-success)]">
            <HeartHandshake className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">{summary.currentRhythmLabel}</h2>
              <Badge tone="success">No streak penalties</Badge>
            </div>
            <p className="mt-1 text-sm text-[var(--sx-text-secondary)]">{summary.encouragingMessage}</p>
          </div>
        </div>
        <div className="w-full md:w-56 space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span className="text-[var(--sx-text-muted)]">Weekly Rhythm</span>
            <span className="tabular-nums">{summary.activeDaysLast7}/{summary.weeklyTargetDays} days</span>
          </div>
          <ProgressBar
            value={summary.weeklyTargetProgressPercent}
            color="var(--sx-success)"
            height={8}
            label="Weekly active days target progress"
          />
        </div>
      </section>

      {/* Core Metrics */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Total Active Days</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{summary.totalActiveDays}</div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">Always preserved</div>
        </div>
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Active (Last 30 Days)</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{summary.activeDaysLast30}</div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">out of 30 days</div>
        </div>
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Completed Sessions</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{summary.totalSessionsCompleted}</div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">{formatHoursCompact(summary.totalFocusedSeconds)} focused</div>
        </div>
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Completed Tasks</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{summary.totalTasksCompleted}</div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">Logged cumulatively</div>
        </div>
      </section>

      {/* 12-week Study Activity Calendar */}
      <section className="sx-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Study Activity Calendar (Last 12 Weeks)</h2>
            <p className="text-xs text-[var(--sx-text-muted)]">
              Hover or tap any day to view focused time, completed tasks, and revisions.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--sx-text-muted)]">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((lvl) => (
              <span
                key={lvl}
                className="h-3.5 w-3.5 rounded-sm border border-[var(--sx-border)]"
                style={{ backgroundColor: LEVEL_COLORS[lvl] }}
              />
            ))}
            <span>More</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="grid grid-flow-col grid-rows-7 gap-1.5 min-w-[540px]">
            {summary.calendar84Days.map((cell) => {
              const title = `${cell.date}: ${Math.round(cell.focusedSeconds / 60)}m focused, ${cell.tasksCompleted} tasks, ${cell.revisionsCompleted} revisions`;
              return (
                <div
                  key={cell.date}
                  title={title}
                  aria-label={title}
                  className={`h-6 rounded-md border transition-transform hover:scale-110 ${
                    cell.isToday ? 'border-[var(--sx-accent)] ring-1 ring-[var(--sx-accent)]' : 'border-[var(--sx-border)]'
                  }`}
                  style={{ backgroundColor: LEVEL_COLORS[cell.level] }}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* Weekly Chart + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="sx-card p-6 lg:col-span-7">
          <h2 className="text-lg font-semibold">Weekly Focus Minutes</h2>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.weeklySeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: 'var(--sx-text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--sx-text-muted)' }} axisLine={false} tickLine={false} unit="m" />
                <Tooltip
                  cursor={{ fill: 'var(--sx-accent-soft)' }}
                  contentStyle={{
                    backgroundColor: 'var(--sx-surface)',
                    border: '1px solid var(--sx-border)',
                    borderRadius: '0.75rem',
                  }}
                  formatter={(val: unknown) => [`${String(val)} min`, 'Focused']}
                />
                <Bar dataKey="minutes" fill="var(--sx-accent)" radius={[8, 8, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="sx-card p-6 lg:col-span-5">
          <h2 className="text-lg font-semibold">Recent Active Days</h2>
          {recentActivity.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--sx-text-muted)]">
              Complete a task, revision, or focus session to see your recent activity timeline here.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {recentActivity.map((item) => (
                <li
                  key={item.id}
                  className="sx-surface-subtle flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <div className="font-medium flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-[var(--sx-accent)]" />
                      {formatShortDate(item.activityDate)}
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-2 text-xs text-[var(--sx-text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3 text-[var(--sx-success)]" />
                        {item.tasksCompleted} tasks
                      </span>
                      {item.revisionsCompleted > 0 && <span>· {item.revisionsCompleted} rev</span>}
                      {item.backlogRecovered > 0 && <span>· {item.backlogRecovered} recovered</span>}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--sx-accent-text)] tabular-nums">
                    <Clock className="h-3.5 w-3.5" />
                    {formatDurationMinutes(Math.round(item.focusedSeconds / 60))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
