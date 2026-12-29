import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  HeartHandshake,
  LifeBuoy,
  Megaphone,
  Play,
  RefreshCw,
  Sparkles,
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
  formatDurationMinutes,
  formatFullDate,
  formatHoursCompact,
  formatShortDate,
  getGreeting,
  todayKey,
} from '../shared/dateUtils';
import { buildRecoveryPlan } from '../shared/engines/backlogEngine';
import { buildConsistencySummary } from '../shared/engines/consistencyEngine';
import { getStudyRecommendations } from '../shared/engines/recommendationEngine';
import {
  getOverallSyllabusProgress,
  getSubjectProgressSummaries,
} from '../shared/engines/syllabusEngine';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ProgressBar } from '../components/ui/ProgressBar';

export function DashboardPage() {
  const {
    user,
    data,
    activeAnnouncements,
    setRoute,
    completeTask,
    startFocusSession,
    timer,
  } = useApp();
  const [dismissedAnnIds, setDismissedAnnIds] = useState<string[]>([]);
  const visibleAnnouncements = activeAnnouncements.filter((a) => !dismissedAnnIds.includes(a.id));

  const today = todayKey();
  const displayName = (data.profile?.fullName || user?.fullName || 'Student').split(' ')[0];
  const dailyAvailable = data.profile?.dailyAvailableMinutes ?? 240;

  const todayTasks = useMemo(
    () => data.tasks.filter((t) => t.scheduledDate === today),
    [data.tasks, today]
  );
  const completedToday = todayTasks.filter((t) => t.status === 'completed');
  const pendingToday = todayTasks.filter((t) => t.status !== 'completed');

  const syllabusProgress = useMemo(
    () => getOverallSyllabusProgress(data.chapters),
    [data.chapters]
  );
  const subjectSummaries = useMemo(
    () => getSubjectProgressSummaries(data.subjects, data.chapters),
    [data.subjects, data.chapters]
  );

  const backlogSummary = useMemo(
    () =>
      buildRecoveryPlan({
        tasks: data.tasks,
        subjects: data.subjects,
        chapters: data.chapters,
        dailyAvailableMinutes: dailyAvailable,
        backlogDailyCapMinutes: data.preferences?.backlogDailyCapMinutes ?? 120,
        isPaused: data.preferences?.backlogRecoveryPaused ?? false,
        today,
      }),
    [data.tasks, data.subjects, data.chapters, data.preferences, dailyAvailable, today]
  );

  const consistency = useMemo(
    () =>
      buildConsistencySummary(
        data.activity,
        data.preferences?.weeklyTargetDays ?? 5,
        today
      ),
    [data.activity, data.preferences?.weeklyTargetDays, today]
  );

  const upcomingRevisions = useMemo(
    () =>
      data.revisions
        .filter((r) => r.status !== 'completed')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 4),
    [data.revisions]
  );

  const recentSessions = useMemo(
    () => data.focusSessions.filter((s) => s.status === 'completed').slice(0, 4),
    [data.focusSessions]
  );

  const availableAfterPlanned = Math.max(
    30,
    dailyAvailable - pendingToday.reduce((s, t) => s + t.durationMinutes, 0)
  );

  const recommendations = useMemo(
    () =>
      getStudyRecommendations({
        tasks: data.tasks,
        subjects: data.subjects,
        chapters: data.chapters,
        revisions: data.revisions,
        availableMinutes: Math.min(90, availableAfterPlanned),
        today,
      }),
    [data.tasks, data.subjects, data.chapters, data.revisions, availableAfterPlanned, today]
  );

  const chapterMap = useMemo(
    () => new Map(data.chapters.map((c) => [c.id, c])),
    [data.chapters]
  );
  const subjectMap = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects]
  );

  const hasAnyWeeklyData = consistency.weeklySeries.some((d) => d.minutes > 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {visibleAnnouncements.length > 0 && (
        <section className="space-y-2.5">
          {visibleAnnouncements.map((ann) => {
            const toneClass =
              ann.tone === 'warning'
                ? 'bg-[var(--sx-warning-soft)] text-[var(--sx-warning)]'
                : ann.tone === 'success'
                  ? 'bg-[var(--sx-success-soft)] text-[var(--sx-success)]'
                  : 'bg-[var(--sx-accent-soft)] text-[var(--sx-accent-text)]';
            return (
              <div
                key={ann.id}
                role="status"
                className={`flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-sm ${toneClass}`}
              >
                <div className="flex items-start gap-2.5">
                  <Megaphone className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-semibold">{ann.title}</div>
                    <p className="mt-0.5 text-xs opacity-90">{ann.message}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedAnnIds((prev) => [...prev, ann.id])}
                  aria-label="Dismiss announcement"
                  className="rounded-lg p-1 hover:bg-black/5 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* Greeting & Quick Focus Launch */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[var(--sx-text-muted)]">{formatFullDate(today)}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            {getGreeting()}, {displayName}
          </h1>
          <p className="mt-1 text-sm text-[var(--sx-text-secondary)]">
            {data.profile?.examGoal ?? 'Boards + Competitive Prep'} · {consistency.currentRhythmLabel}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setRoute('planner')}>
            <CalendarDays className="h-4 w-4" />
            Plan Today
          </Button>
          <Button
            onClick={() => {
              if (timer.status === 'idle') {
                void startFocusSession({
                  mode: 'countdown',
                  plannedMinutes: data.preferences?.defaultFocusMinutes ?? 45,
                });
              }
              setRoute('focus');
            }}
          >
            <Play className="h-4 w-4" />
            {timer.status === 'idle' ? 'Quick Focus' : 'Open Timer'}
          </Button>
        </div>
      </section>

      {/* Core KPI Row — 4 uncluttered metrics */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setRoute('planner')}
          className="sx-card p-5 text-left hover:border-[var(--sx-border-strong)] cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--sx-text-muted)]">
            <span>Today&apos;s Tasks</span>
            <CalendarDays className="h-4 w-4 text-[var(--sx-accent)]" />
          </div>
          <div className="mt-3 text-2xl font-bold tabular-nums">
            {completedToday.length}
            <span className="text-base font-medium text-[var(--sx-text-muted)]">
              /{todayTasks.length}
            </span>
          </div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">
            {pendingToday.length === 0 ? 'All clear for today' : `${pendingToday.length} pending`}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRoute('syllabus')}
          className="sx-card p-5 text-left hover:border-[var(--sx-border-strong)] cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--sx-text-muted)]">
            <span>Syllabus Progress</span>
            <BookOpen className="h-4 w-4 text-[var(--sx-accent)]" />
          </div>
          <div className="mt-3 text-2xl font-bold tabular-nums">{syllabusProgress}%</div>
          <div className="mt-2">
            <ProgressBar value={syllabusProgress} height={6} label="Overall syllabus progress" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRoute('backlog')}
          className="sx-card p-5 text-left hover:border-[var(--sx-border-strong)] cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--sx-text-muted)]">
            <span>Pending Backlog</span>
            <LifeBuoy className="h-4 w-4 text-[var(--sx-warning)]" />
          </div>
          <div className="mt-3 text-2xl font-bold tabular-nums">
            {backlogSummary.totalBacklogTasks}
          </div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">
            {backlogSummary.totalBacklogTasks === 0
              ? 'Zero backlog pressure'
              : backlogSummary.isPaused
                ? 'Recovery paused'
                : `~${backlogSummary.estimatedDaysToRecover}d calm plan`}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRoute('consistency')}
          className="sx-card p-5 text-left hover:border-[var(--sx-border-strong)] cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[var(--sx-text-muted)]">
            <span>Active This Week</span>
            <HeartHandshake className="h-4 w-4 text-[var(--sx-success)]" />
          </div>
          <div className="mt-3 text-2xl font-bold tabular-nums">
            {consistency.activeDaysLast7}
            <span className="text-base font-medium text-[var(--sx-text-muted)]">
              /{consistency.weeklyTargetDays}d
            </span>
          </div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">
            {formatHoursCompact(consistency.totalFocusedSeconds)} total focused
          </div>
        </button>
      </section>

      {/* Signature Recommendation Card: "What should I study next?" */}
      <section className="sx-card p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--sx-accent-soft)] text-[var(--sx-accent)]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">What should I study next?</h2>
              <p className="text-xs text-[var(--sx-text-muted)]">
                Ranked from pending tasks, priorities, prerequisite readiness, and available study time.
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setRoute('backlog')}>
            Open Backlog Centre
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>

        {recommendations.length === 0 ? (
          <div className="mt-5">
            <EmptyState
              icon={<Sparkles className="h-5 w-5" />}
              title="Set up your first subject or study task"
              description="Once you add subjects, chapters, or study tasks, ScholarX recommends the best realistic next step right here."
              action={
                <>
                  <Button onClick={() => setRoute('syllabus')}>Add Subjects</Button>
                  <Button variant="secondary" onClick={() => setRoute('planner')}>
                    Create Study Task
                  </Button>
                </>
              }
            />
          </div>
        ) : (
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {recommendations.map((rec, index) => (
              <div
                key={rec.id}
                className="sx-surface-subtle flex flex-col justify-between gap-3 p-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--sx-text-secondary)]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: rec.subjectColor }}
                      />
                      {rec.subjectName}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {index === 0 && <Badge tone="accent">Best next step</Badge>}
                      <Badge tone={rec.priority === 'high' ? 'warning' : 'neutral'}>
                        {formatDurationMinutes(rec.estimatedMinutes)}
                      </Badge>
                    </div>
                  </div>
                  <div className="font-semibold text-[var(--sx-text)]">{rec.title}</div>
                  <div className="text-xs text-[var(--sx-text-muted)]">{rec.subtitle}</div>
                  <p className="text-xs text-[var(--sx-text-secondary)]">
                    {rec.reasons.join(' · ')}
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    size="sm"
                    variant={index === 0 ? 'primary' : 'soft'}
                    onClick={() => {
                      void startFocusSession({
                        mode: 'countdown',
                        plannedMinutes: Math.min(90, Math.max(15, rec.estimatedMinutes)),
                        subjectId: rec.subjectId,
                        chapterId: rec.chapterId,
                        taskId: rec.taskId,
                        notes: rec.title,
                      });
                      setRoute('focus');
                    }}
                  >
                    <Play className="h-3.5 w-3.5" />
                    Start Focus
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setRoute(rec.source === 'revision' ? 'revision' : rec.source === 'chapter' ? 'syllabus' : 'planner')
                    }
                  >
                    Details
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Main Two-Column Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left column */}
        <div className="space-y-6 lg:col-span-7">
          {/* Today's Tasks */}
          <section className="sx-card p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Today&apos;s Study Tasks</h2>
              <Button variant="ghost" size="sm" onClick={() => setRoute('planner')}>
                View planner
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
            {todayTasks.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<CalendarDays className="h-5 w-5" />}
                  title="No tasks planned for today"
                  description="Add a few focused, realistic study tasks to keep today calm and clear."
                  action={<Button size="sm" onClick={() => setRoute('planner')}>Add task</Button>}
                />
              </div>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {todayTasks.slice(0, 6).map((task) => {
                  const subj = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
                  const done = task.status === 'completed';
                  return (
                    <li
                      key={task.id}
                      className="sx-surface-subtle flex items-center gap-3 px-3.5 py-3"
                    >
                      <button
                        type="button"
                        onClick={() => !done && void completeTask(task)}
                        aria-label={done ? `${task.title} completed` : `Complete ${task.title}`}
                        className="shrink-0 text-[var(--sx-accent)] cursor-pointer disabled:cursor-default"
                        disabled={done}
                      >
                        {done ? (
                          <CheckCircle2 className="h-5 w-5 text-[var(--sx-success)]" />
                        ) : (
                          <Circle className="h-5 w-5 text-[var(--sx-text-muted)] hover:text-[var(--sx-accent)]" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className={`truncate text-sm font-medium ${done ? 'line-through text-[var(--sx-text-muted)]' : ''}`}>
                          {task.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--sx-text-muted)]">
                          {subj && <span>{subj.name}</span>}
                          <span>· {formatDurationMinutes(task.durationMinutes)}</span>
                          {task.inBacklog && <Badge tone="warning">Backlog</Badge>}
                        </div>
                      </div>
                      {!done && (
                        <Badge tone={task.priority === 'high' ? 'warning' : 'neutral'}>
                          {task.priority}
                        </Badge>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Weekly Study Activity Chart */}
          <section className="sx-card p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold">Weekly Study Activity</h2>
                <p className="text-xs text-[var(--sx-text-muted)]">
                  Actual focused minutes logged over the last 7 days
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setRoute('analytics')}>
                Analytics
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
            {!hasAnyWeeklyData ? (
              <div className="mt-4">
                <EmptyState
                  icon={<Clock className="h-5 w-5" />}
                  title="No focus sessions logged yet"
                  description="Start your first timer in the Focus Room to see real daily study activity here."
                  action={<Button size="sm" onClick={() => setRoute('focus')}>Open Focus Room</Button>}
                />
              </div>
            ) : (
              <div className="mt-4 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={consistency.weeklySeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: 'var(--sx-text-muted)' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: 'var(--sx-text-muted)' }} axisLine={false} tickLine={false} unit="m" />
                    <Tooltip
                      cursor={{ fill: 'var(--sx-accent-soft)' }}
                      contentStyle={{
                        backgroundColor: 'var(--sx-surface)',
                        border: '1px solid var(--sx-border)',
                        borderRadius: '0.75rem',
                        color: 'var(--sx-text)',
                      }}
                      formatter={(val: unknown) => [`${String(val)} min`, 'Focused time']}
                    />
                    <Bar dataKey="minutes" fill="var(--sx-accent)" radius={[8, 8, 0, 0]} maxBarSize={38} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-6 lg:col-span-5">
          {/* Subject Progress Snapshot */}
          <section className="sx-card p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Subject Progress</h2>
              <Button variant="ghost" size="sm" onClick={() => setRoute('syllabus')}>
                Manage
              </Button>
            </div>
            {subjectSummaries.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--sx-text-muted)]">
                Add your subjects in Syllabus Manager to track chapter-by-chapter completion.
              </p>
            ) : (
              <div className="mt-4 space-y-3.5">
                {subjectSummaries.slice(0, 5).map((item) => (
                  <div key={item.subject.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 font-medium">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.subject.color }}
                        />
                        {item.subject.name}
                      </span>
                      <span className="text-xs text-[var(--sx-text-muted)] tabular-nums">
                        {item.completedCount}/{item.chapterCount} ch · {item.overallProgress}%
                      </span>
                    </div>
                    <ProgressBar
                      value={item.overallProgress}
                      color={item.subject.color}
                      height={7}
                      label={`${item.subject.name} progress`}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Upcoming Revisions */}
          <section className="sx-card p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Upcoming Revisions</h2>
              <Button variant="ghost" size="sm" onClick={() => setRoute('revision')}>
                Queue
              </Button>
            </div>
            {upcomingRevisions.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--sx-text-muted)]">
                No revisions scheduled yet. Add completed chapters in the Revision Centre to build your queue.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {upcomingRevisions.map((rev) => {
                  const ch = chapterMap.get(rev.chapterId);
                  const isDue = rev.dueDate <= today;
                  return (
                    <li
                      key={rev.id}
                      className="sx-surface-subtle flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">{ch?.title ?? 'Chapter'}</div>
                        <div className="text-xs text-[var(--sx-text-muted)]">
                          Round {rev.revisionRound}
                        </div>
                      </div>
                      <Badge tone={isDue ? 'warning' : 'neutral'}>
                        <RefreshCw className="h-3 w-3" />
                        {formatShortDate(rev.dueDate)}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Recent Focus Sessions */}
          <section className="sx-card p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Recent Focus Sessions</h2>
              <Button variant="ghost" size="sm" onClick={() => setRoute('focus')}>
                Focus Room
              </Button>
            </div>
            {recentSessions.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--sx-text-muted)]">
                Completed focus sessions will appear here with exact elapsed study time.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {recentSessions.map((session) => {
                  const subj = session.subjectId ? subjectMap.get(session.subjectId) : undefined;
                  return (
                    <li
                      key={session.id}
                      className="sx-surface-subtle flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          {subj?.name ?? 'General Study'}
                        </div>
                        <div className="truncate text-xs text-[var(--sx-text-muted)]">
                          {session.notes || (session.mode === 'countdown' ? 'Countdown session' : 'Stopwatch session')}
                        </div>
                      </div>
                      <span className="shrink-0 font-semibold text-[var(--sx-accent-text)] tabular-nums">
                        {formatDurationMinutes(Math.max(1, Math.round(session.actualSeconds / 60)))}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
