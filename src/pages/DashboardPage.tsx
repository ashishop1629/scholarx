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
                className={`flex items-start justify-between gap-3 rounded-2xl px-4 py-3 text-sm ${toneClass}`}
              >
                <div className="flex items-start gap-2.5">
                  <Megaphone className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-bold">{ann.title}</div>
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

      {/* Welcoming Colorful Hero Banner */}
      <section className="sx-hero relative overflow-hidden p-6 sm:p-8">
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
              {formatFullDate(today)}
            </p>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {getGreeting()}, {displayName}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-white/90">
              {pendingToday.length === 0
                ? 'Your day looks light and clear. Start one small focus session whenever you are ready!'
                : `You have ${pendingToday.length} task${pendingToday.length === 1 ? '' : 's'} planned today — take it calmly, one step at a time.`}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setRoute('planner')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-white/18 px-4.5 py-2 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/28 cursor-pointer"
            >
              <CalendarDays className="h-4 w-4" />
              Plan Today
            </button>
            <button
              type="button"
              onClick={() => {
                if (timer.status === 'idle') {
                  void startFocusSession({
                    mode: 'countdown',
                    plannedMinutes: data.preferences?.defaultFocusMinutes ?? 45,
                  });
                }
                setRoute('focus');
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-white px-5 py-2 text-sm font-bold text-indigo-700 shadow-md transition hover:scale-[1.02] cursor-pointer"
            >
              <Play className="h-4 w-4" />
              {timer.status === 'idle' ? 'Start Focus' : 'Open Timer'}
            </button>
          </div>
        </div>
      </section>

      {/* 4 Vibrant Color-Coded KPI Cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setRoute('planner')}
          className="sx-card sx-card-hover p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--sx-text-muted)]">Today</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--sx-sky-soft)] text-[var(--sx-sky)]">
              <CalendarDays className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-extrabold tabular-nums">
            {completedToday.length}
            <span className="text-base font-semibold text-[var(--sx-text-muted)]">
              /{todayTasks.length}
            </span>
          </div>
          <div className="mt-1 text-xs font-medium text-[var(--sx-sky)]">
            {pendingToday.length === 0 ? 'All done today' : `${pendingToday.length} left to go`}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRoute('syllabus')}
          className="sx-card sx-card-hover p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--sx-text-muted)]">Syllabus</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--sx-teal-soft)] text-[var(--sx-teal)]">
              <BookOpen className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-extrabold tabular-nums">{syllabusProgress}%</div>
          <div className="mt-2">
            <ProgressBar value={syllabusProgress} color="var(--sx-teal)" height={7} label="Overall syllabus progress" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRoute('backlog')}
          className="sx-card sx-card-hover p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--sx-text-muted)]">Backlog</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--sx-coral-soft)] text-[var(--sx-coral)]">
              <LifeBuoy className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-extrabold tabular-nums">
            {backlogSummary.totalBacklogTasks}
          </div>
          <div className="mt-1 text-xs font-medium text-[var(--sx-coral)]">
            {backlogSummary.totalBacklogTasks === 0
              ? 'All caught up!'
              : backlogSummary.isPaused
                ? 'Paused safely'
                : `~${backlogSummary.estimatedDaysToRecover}d easy plan`}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRoute('consistency')}
          className="sx-card sx-card-hover p-5 text-left cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--sx-text-muted)]">This Week</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--sx-success-soft)] text-[var(--sx-success)]">
              <HeartHandshake className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 text-2xl font-extrabold tabular-nums">
            {consistency.activeDaysLast7}
            <span className="text-base font-semibold text-[var(--sx-text-muted)]">
              /{consistency.weeklyTargetDays}d
            </span>
          </div>
          <div className="mt-1 text-xs font-medium text-[var(--sx-success)]">
            {formatHoursCompact(consistency.totalFocusedSeconds)} focused total
          </div>
        </button>
      </section>

      {/* "What should I study next?" — Warm Highlight Card */}
      <section className="sx-card p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--sx-violet-soft)] text-[var(--sx-violet)]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold">What should I study next?</h2>
              <p className="text-xs text-[var(--sx-text-muted)]">
                Smart picks based on your priority, time left, and chapter order.
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setRoute('backlog')}>
            Backlog Plan
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>

        {recommendations.length === 0 ? (
          <div className="mt-5">
            <EmptyState
              icon={<Sparkles className="h-6 w-6" />}
              title="Ready when you are!"
              description="Add your first subject or task, and ScholarX will gently suggest the best thing to study next."
              action={
                <>
                  <Button onClick={() => setRoute('syllabus')}>Add Subjects</Button>
                  <Button variant="secondary" onClick={() => setRoute('planner')}>
                    Add First Task
                  </Button>
                </>
              }
            />
          </div>
        ) : (
          <div className="mt-5 grid gap-3.5 md:grid-cols-2">
            {recommendations.map((rec, index) => (
              <div
                key={rec.id}
                className="sx-surface-subtle flex flex-col justify-between gap-3 p-4.5 transition hover:border-[var(--sx-accent)]/40"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--sx-text-secondary)]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: rec.subjectColor }}
                      />
                      {rec.subjectName}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {index === 0 && <Badge tone="violet">Top pick</Badge>}
                      <Badge tone={rec.priority === 'high' ? 'coral' : 'neutral'}>
                        {formatDurationMinutes(rec.estimatedMinutes)}
                      </Badge>
                    </div>
                  </div>
                  <div className="font-bold text-[var(--sx-text)]">{rec.title}</div>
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
              <h2 className="text-lg font-bold">Today&apos;s Study Tasks</h2>
              <Button variant="ghost" size="sm" onClick={() => setRoute('planner')}>
                View all
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
            {todayTasks.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<CalendarDays className="h-5 w-5" />}
                  title="No tasks for today yet"
                  description="Pick 2 or 3 small, doable goals so today feels calm and productive."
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
                      className="sx-surface-subtle flex items-center gap-3 px-4 py-3"
                    >
                      <button
                        type="button"
                        onClick={() => !done && void completeTask(task)}
                        aria-label={done ? `${task.title} completed` : `Complete ${task.title}`}
                        className="shrink-0 cursor-pointer disabled:cursor-default"
                        disabled={done}
                      >
                        {done ? (
                          <CheckCircle2 className="h-5 w-5 text-[var(--sx-success)]" />
                        ) : (
                          <Circle className="h-5 w-5 text-[var(--sx-text-muted)] hover:text-[var(--sx-accent)]" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className={`truncate text-sm font-semibold ${done ? 'line-through text-[var(--sx-text-muted)]' : ''}`}>
                          {task.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--sx-text-muted)]">
                          {subj && (
                            <span className="inline-flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: subj.color }} />
                              {subj.name}
                            </span>
                          )}
                          <span>· {formatDurationMinutes(task.durationMinutes)}</span>
                          {task.inBacklog && <Badge tone="coral">Backlog</Badge>}
                        </div>
                      </div>
                      {!done && (
                        <Badge tone={task.priority === 'high' ? 'coral' : task.priority === 'medium' ? 'sky' : 'neutral'}>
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
                <h2 className="text-lg font-bold">Weekly Study Activity</h2>
                <p className="text-xs text-[var(--sx-text-muted)]">
                  Minutes you studied over the last 7 days
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setRoute('analytics')}>
                Stats
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
            {!hasAnyWeeklyData ? (
              <div className="mt-4">
                <EmptyState
                  icon={<Clock className="h-5 w-5" />}
                  title="No focus sessions yet"
                  description="Finish your first timer in the Focus Room to see your weekly chart light up."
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
                        borderRadius: '0.875rem',
                        color: 'var(--sx-text)',
                      }}
                      formatter={(val: unknown) => [`${String(val)} min`, 'Focused time']}
                    />
                    <Bar dataKey="minutes" fill="var(--sx-accent)" radius={[10, 10, 4, 4]} maxBarSize={38} />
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
              <h2 className="text-lg font-bold">Subject Progress</h2>
              <Button variant="ghost" size="sm" onClick={() => setRoute('syllabus')}>
                Open
              </Button>
            </div>
            {subjectSummaries.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--sx-text-muted)]">
                Add your subjects in Syllabus to track chapter progress with colourful bars.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {subjectSummaries.slice(0, 5).map((item) => (
                  <div key={item.subject.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 font-semibold">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: item.subject.color }}
                        />
                        {item.subject.name}
                      </span>
                      <span className="text-xs font-medium text-[var(--sx-text-muted)] tabular-nums">
                        {item.completedCount}/{item.chapterCount} ch · {item.overallProgress}%
                      </span>
                    </div>
                    <ProgressBar
                      value={item.overallProgress}
                      color={item.subject.color}
                      height={8}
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
              <h2 className="text-lg font-bold">Upcoming Revisions</h2>
              <Button variant="ghost" size="sm" onClick={() => setRoute('revision')}>
                Queue
              </Button>
            </div>
            {upcomingRevisions.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--sx-text-muted)]">
                No revisions queued yet — add finished chapters in the Revision Centre anytime.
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
                        <div className="truncate font-semibold">{ch?.title ?? 'Chapter'}</div>
                        <div className="text-xs text-[var(--sx-text-muted)]">
                          Round {rev.revisionRound}
                        </div>
                      </div>
                      <Badge tone={isDue ? 'warning' : 'teal'}>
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
              <h2 className="text-lg font-bold">Recent Focus Sessions</h2>
              <Button variant="ghost" size="sm" onClick={() => setRoute('focus')}>
                Timer
              </Button>
            </div>
            {recentSessions.length === 0 ? (
              <p className="mt-3 text-sm text-[var(--sx-text-muted)]">
                Completed study blocks appear here with your real focus time.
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
                        <div className="truncate font-semibold">
                          {subj?.name ?? 'General Study'}
                        </div>
                        <div className="truncate text-xs text-[var(--sx-text-muted)]">
                          {session.notes || (session.mode === 'countdown' ? 'Countdown session' : 'Stopwatch session')}
                        </div>
                      </div>
                      <span className="shrink-0 font-bold text-[var(--sx-rose)] tabular-nums">
                        {session.actualSeconds < 60
                          ? `${session.actualSeconds}s`
                          : formatDurationMinutes(Math.round(session.actualSeconds / 60))}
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
