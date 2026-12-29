import { useMemo } from 'react';
import {
  Clock,
  Info,
  Pause,
  Play,
  Square,
  Trash2,
  X,
} from 'lucide-react';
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
  addDays,
  formatDurationMinutes,
  formatDurationSeconds,
  formatHoursCompact,
  todayKey,
} from '../shared/dateUtils';
import { getSubjectFocusDistribution } from '../shared/engines/analyticsEngine';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';

const PRESET_MINUTES = [25, 45, 60, 90];

export function FocusRoomPage() {
  const {
    data,
    timer,
    configureTimer,
    startFocusSession,
    pauseFocusSession,
    resumeFocusSession,
    endFocusSession,
    deleteFocusSession,
  } = useApp();

  const today = todayKey();
  const subjectById = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects]
  );
  const chapterById = useMemo(
    () => new Map(data.chapters.map((c) => [c.id, c])),
    [data.chapters]
  );

  const completedSessions = useMemo(
    () => data.focusSessions.filter((s) => s.status === 'completed' || s.actualSeconds > 0),
    [data.focusSessions]
  );

  const totalSeconds = completedSessions.reduce((s, x) => s + x.actualSeconds, 0);
  const todaySeconds = completedSessions
    .filter((s) => {
      const dt = new Date(s.startedAt);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      return key === today;
    })
    .reduce((s, x) => s + x.actualSeconds, 0);

  const weekSeconds = useMemo(() => {
    const startKey = addDays(today, -6);
    return completedSessions
      .filter((s) => {
        const dt = new Date(s.startedAt);
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        return key >= startKey && key <= today;
      })
      .reduce((s, x) => s + x.actualSeconds, 0);
  }, [completedSessions, today]);

  const subjectDist = useMemo(
    () => getSubjectFocusDistribution(completedSessions, data.subjects),
    [completedSessions, data.subjects]
  );

  const remainingCountdownSeconds =
    timer.mode === 'countdown'
      ? Math.max(0, timer.plannedMinutes * 60 - timer.elapsedSeconds)
      : 0;

  const displaySeconds =
    timer.mode === 'countdown'
      ? timer.status === 'idle'
        ? timer.plannedMinutes * 60
        : remainingCountdownSeconds
      : timer.elapsedSeconds;

  const countdownProgress =
    timer.mode === 'countdown' && timer.plannedMinutes > 0
      ? Math.min(100, (timer.elapsedSeconds / (timer.plannedMinutes * 60)) * 100)
      : 0;

  const filteredChapters = data.chapters.filter(
    (c) => !timer.subjectId || c.subjectId === timer.subjectId
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Focus Room</h1>
          <p className="mt-1 text-sm text-[var(--sx-text-secondary)]">
            Run distraction-free countdown or stopwatch sessions. Paused time is excluded automatically.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs text-[var(--sx-text-muted)]">
          <Info className="h-3.5 w-3.5 shrink-0" />
          Tracks user-started sessions transparently — no fake attention monitoring.
        </div>
      </section>

      {/* Main Timer Card + Setup */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="sx-card flex flex-col items-center justify-center p-8 text-center lg:col-span-7">
          {/* Mode switch */}
          <div className="sx-inset mb-6 flex p-1">
            <button
              type="button"
              disabled={timer.status !== 'idle'}
              onClick={() => configureTimer({ mode: 'countdown' })}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium cursor-pointer disabled:cursor-not-allowed ${
                timer.mode === 'countdown'
                  ? 'bg-[var(--sx-surface)] text-[var(--sx-text)] shadow-sm'
                  : 'text-[var(--sx-text-muted)]'
              }`}
            >
              Countdown
            </button>
            <button
              type="button"
              disabled={timer.status !== 'idle'}
              onClick={() => configureTimer({ mode: 'stopwatch' })}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium cursor-pointer disabled:cursor-not-allowed ${
                timer.mode === 'stopwatch'
                  ? 'bg-[var(--sx-surface)] text-[var(--sx-text)] shadow-sm'
                  : 'text-[var(--sx-text-muted)]'
              }`}
            >
              Stopwatch
            </button>
          </div>

          {/* Timer Display Ring */}
          <div className="relative flex h-56 w-56 items-center justify-center rounded-full border-4 border-[var(--sx-border)] bg-[var(--sx-surface-elevated)] shadow-inner sm:h-64 sm:w-64">
            {timer.mode === 'countdown' && (
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
                viewBox="0 0 120 120"
                aria-hidden="true"
              >
                <circle
                  cx="60"
                  cy="60"
                  r="56"
                  fill="none"
                  stroke="var(--sx-accent)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 56}
                  strokeDashoffset={2 * Math.PI * 56 * (1 - countdownProgress / 100)}
                  style={{ transition: 'stroke-dashoffset 0.5s linear' }}
                />
              </svg>
            )}
            <div className="relative z-10">
              <div className="font-mono text-4xl font-bold tracking-tight tabular-nums sm:text-5xl">
                {formatDurationSeconds(displaySeconds)}
              </div>
              <div className="mt-2 text-xs font-medium uppercase tracking-wider text-[var(--sx-text-muted)]">
                {timer.status === 'idle'
                  ? 'Ready'
                  : timer.status === 'paused'
                    ? 'Paused (excluded)'
                    : 'Session active'}
              </div>
              {timer.status !== 'idle' && timer.mode === 'countdown' && (
                <div className="mt-1 text-xs text-[var(--sx-text-muted)] tabular-nums">
                  Active: {formatDurationSeconds(timer.elapsedSeconds)}
                </div>
              )}
            </div>
          </div>

          {/* Duration presets */}
          {timer.mode === 'countdown' && timer.status === 'idle' && (
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {PRESET_MINUTES.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => configureTimer({ plannedMinutes: mins })}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                    timer.plannedMinutes === mins
                      ? 'bg-[var(--sx-accent-soft)] text-[var(--sx-accent-text)]'
                      : 'bg-[var(--sx-surface-subtle)] text-[var(--sx-text-secondary)] hover:bg-[var(--sx-accent-soft)]'
                  }`}
                >
                  {mins} min
                </button>
              ))}
            </div>
          )}

          {/* Controls */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {timer.status === 'idle' && (
              <Button size="lg" onClick={() => void startFocusSession()}>
                <Play className="h-5 w-5" />
                Start Focus Session
              </Button>
            )}
            {timer.status === 'running' && (
              <>
                <Button size="lg" variant="secondary" onClick={() => void pauseFocusSession()}>
                  <Pause className="h-5 w-5" />
                  Pause
                </Button>
                <Button size="lg" onClick={() => void endFocusSession(false)}>
                  <Square className="h-4 w-4" />
                  End &amp; Save
                </Button>
              </>
            )}
            {timer.status === 'paused' && (
              <>
                <Button size="lg" onClick={() => void resumeFocusSession()}>
                  <Play className="h-5 w-5" />
                  Resume
                </Button>
                <Button size="lg" variant="soft" onClick={() => void endFocusSession(false)}>
                  <Square className="h-4 w-4" />
                  End &amp; Save
                </Button>
                <Button size="md" variant="danger" onClick={() => void endFocusSession(true)}>
                  <X className="h-4 w-4" />
                  Discard
                </Button>
              </>
            )}
          </div>
        </section>

        {/* Session Metadata Panel */}
        <section className="sx-card p-6 space-y-4 lg:col-span-5">
          <h2 className="text-lg font-semibold">Session Details</h2>
          <div>
            <label htmlFor="focus-subject" className="mb-1.5 block text-sm font-medium">
              Subject
            </label>
            <select
              id="focus-subject"
              value={timer.subjectId ?? ''}
              onChange={(e) => configureTimer({ subjectId: e.target.value || null, chapterId: null })}
              className="sx-input"
            >
              <option value="">General Study</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="focus-chapter" className="mb-1.5 block text-sm font-medium">
              Chapter
            </label>
            <select
              id="focus-chapter"
              value={timer.chapterId ?? ''}
              onChange={(e) => configureTimer({ chapterId: e.target.value || null })}
              className="sx-input"
            >
              <option value="">Any / none</option>
              {filteredChapters.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>

          {timer.mode === 'countdown' && timer.status === 'idle' && (
            <div>
              <label htmlFor="focus-minutes" className="mb-1.5 block text-sm font-medium">
                Custom duration (minutes)
              </label>
              <input
                id="focus-minutes"
                type="number"
                min={5}
                max={180}
                value={timer.plannedMinutes}
                onChange={(e) =>
                  configureTimer({ plannedMinutes: Math.max(5, Math.min(180, Number(e.target.value) || 45)) })
                }
                className="sx-input"
              />
            </div>
          )}

          <div>
            <label htmlFor="focus-notes" className="mb-1.5 block text-sm font-medium">
              Session notes
            </label>
            <textarea
              id="focus-notes"
              rows={3}
              value={timer.notes}
              onChange={(e) => configureTimer({ notes: e.target.value })}
              placeholder="What do you aim to finish in this block?"
              className="sx-input"
            />
          </div>

          <div className="sx-surface-subtle p-3.5 text-xs text-[var(--sx-text-muted)]">
            You can switch to Syllabus, Planner, or Backlog pages while the timer runs — your session stays active in the top bar.
          </div>
        </section>
      </div>

      {/* Focus Tracking Summary */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Total Focused Time</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{formatHoursCompact(totalSeconds)}</div>
        </div>
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Today</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{formatHoursCompact(todaySeconds)}</div>
        </div>
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Last 7 Days</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{formatHoursCompact(weekSeconds)}</div>
        </div>
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Completed Sessions</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{completedSessions.length}</div>
        </div>
      </section>

      {/* Distribution + Session History */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="sx-card p-6 lg:col-span-5">
          <h2 className="text-lg font-semibold">Subject-wise Focus Time</h2>
          {subjectDist.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={<Clock className="h-5 w-5" />}
                title="No focus data yet"
                description="Complete a focus session to view how your time distributes across subjects."
              />
            </div>
          ) : (
            <div className="mt-4 h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectDist} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
                  <XAxis type="number" tick={{ fontSize: 12, fill: 'var(--sx-text-muted)' }} unit="h" axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="subjectName" width={90} tick={{ fontSize: 12, fill: 'var(--sx-text-secondary)' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--sx-surface)',
                      border: '1px solid var(--sx-border)',
                      borderRadius: '0.75rem',
                    }}
                    formatter={(val: unknown) => [`${String(val)} hrs`, 'Focused']}
                  />
                  <Bar dataKey="hours" fill="var(--sx-accent)" radius={[0, 8, 8, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="sx-card p-6 lg:col-span-7">
          <h2 className="text-lg font-semibold">Session History</h2>
          {data.focusSessions.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--sx-text-muted)]">
              No sessions recorded yet. Start the timer above to log your first focused block.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--sx-border)] text-xs text-[var(--sx-text-muted)]">
                    <th className="py-2.5 pr-3 font-medium">Subject / Chapter</th>
                    <th className="py-2.5 pr-3 font-medium">Date</th>
                    <th className="py-2.5 pr-3 font-medium">Actual</th>
                    <th className="py-2.5 pr-3 font-medium">Status</th>
                    <th className="py-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sx-border)]">
                  {data.focusSessions.slice(0, 20).map((session) => {
                    const subj = session.subjectId ? subjectById.get(session.subjectId) : undefined;
                    const chap = session.chapterId ? chapterById.get(session.chapterId) : undefined;
                    return (
                      <tr key={session.id}>
                        <td className="py-3 pr-3">
                          <div className="font-medium">{subj?.name ?? 'General Study'}</div>
                          <div className="text-xs text-[var(--sx-text-muted)]">
                            {chap?.title || session.notes || session.mode}
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-xs text-[var(--sx-text-muted)] whitespace-nowrap">
                          {new Date(session.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </td>
                        <td className="py-3 pr-3 font-medium tabular-nums whitespace-nowrap">
                          {session.actualSeconds < 60
                            ? `${session.actualSeconds}s`
                            : formatDurationMinutes(Math.round(session.actualSeconds / 60))}
                        </td>
                        <td className="py-3 pr-3">
                          <Badge
                            tone={
                              session.status === 'completed'
                                ? 'success'
                                : session.status === 'cancelled'
                                  ? 'danger'
                                  : 'accent'
                            }
                          >
                            {session.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void deleteFocusSession(session.id)}
                            aria-label="Delete focus session"
                            className="rounded-lg p-1.5 text-[var(--sx-text-muted)] hover:bg-[var(--sx-danger-soft)] hover:text-[var(--sx-danger)] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
