import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  LifeBuoy,
  PauseCircle,
  Play,
  PlayCircle,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/appContextStore';
import { PRIORITY_LABELS, TASK_TYPE_LABELS } from '../shared/constants';
import {
  addDays,
  formatDurationMinutes,
  formatShortDate,
  todayKey,
} from '../shared/dateUtils';
import { buildRecoveryPlan } from '../shared/engines/backlogEngine';
import type { PriorityLevel, TaskType } from '../shared/types';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ProgressBar } from '../components/ui/ProgressBar';

export function BacklogPage() {
  const {
    data,
    updatePreferences,
    createTask,
    rescheduleTask,
    completeTask,
    startFocusSession,
    setRoute,
    notify,
  } = useApp();

  const today = todayKey();
  const isPaused = data.preferences?.backlogRecoveryPaused ?? false;
  const dailyCap = data.preferences?.backlogDailyCapMinutes ?? 120;
  const dailyAvailable = data.profile?.dailyAvailableMinutes ?? 240;

  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [chapterId, setChapterId] = useState('');
  const [taskType, setTaskType] = useState<TaskType>('lecture');
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [priority, setPriority] = useState<PriorityLevel>('high');

  const plan = useMemo(
    () =>
      buildRecoveryPlan({
        tasks: data.tasks,
        subjects: data.subjects,
        chapters: data.chapters,
        dailyAvailableMinutes: dailyAvailable,
        backlogDailyCapMinutes: dailyCap,
        isPaused,
        today,
      }),
    [data.tasks, data.subjects, data.chapters, dailyAvailable, dailyCap, isPaused, today]
  );

  const recoveryRatio =
    plan.totalBacklogTasks + plan.recoveredCount === 0
      ? 100
      : Math.round(
          (plan.recoveredCount / (plan.totalBacklogTasks + plan.recoveredCount)) * 100
        );

  const handleTogglePause = async () => {
    await updatePreferences({ backlogRecoveryPaused: !isPaused });
    notify(
      'info',
      !isPaused
        ? 'Backlog recovery paused. Focus calmly on today’s core routine.'
        : 'Backlog recovery resumed at a manageable pace.'
    );
  };

  const handleAddBacklog = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await createTask({
      subjectId: subjectId || null,
      chapterId: chapterId || null,
      parentTaskId: null,
      title: title.trim(),
      taskType,
      durationMinutes: Math.max(15, Number(durationMinutes) || 60),
      priority,
      scheduledDate: addDays(today, -1),
      originalDate: addDays(today, -1),
      status: 'missed',
      notes: 'Added to Backlog Recovery Centre',
      inBacklog: true,
      backlogRecovered: false,
      rescheduleCount: 0,
      completedAt: null,
    });
    setAddOpen(false);
    setTitle('');
    notify('success', 'Added to backlog and queued in your calm recovery plan.');
  };

  const handleApplyToPlanner = async (taskId: string, suggestedDate: string) => {
    const task = data.tasks.find((t) => t.id === taskId);
    if (!task) return;
    await rescheduleTask(task, suggestedDate);
  };

  const groupedByDate = useMemo(() => {
    const map = new Map<string, typeof plan.items>();
    for (const item of plan.items) {
      const list = map.get(item.suggestedDate) ?? [];
      list.push(item);
      map.set(item.suggestedDate, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [plan.items]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sx-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--sx-accent-text)]">
            <Sparkles className="h-3.5 w-3.5" />
            ScholarX Core USP
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Backlog Recovery Centre</h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--sx-text-secondary)]">
            Catch up calmly without overloading your day. ScholarX splits large pending tasks into realistic sessions,
            checks prerequisites, and preserves your full history.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void handleTogglePause()}>
            {isPaused ? <PlayCircle className="h-4 w-4" /> : <PauseCircle className="h-4 w-4" />}
            {isPaused ? 'Resume Recovery' : 'Pause Recovery'}
          </Button>
          <Button
            onClick={() => {
              setSubjectId(data.subjects[0]?.id ?? '');
              setChapterId('');
              setAddOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Log Backlog Task
          </Button>
        </div>
      </section>

      {/* Summary KPIs */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Total Pending Backlog</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{plan.totalBacklogTasks}</div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)] tabular-nums">
            {formatDurationMinutes(plan.totalBacklogMinutes)} estimated
          </div>
        </div>

        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">High-Priority Backlog</div>
          <div className="mt-2 text-2xl font-bold text-[var(--sx-warning)] tabular-nums">
            {plan.highPriorityCount}
          </div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">Prioritised first</div>
        </div>

        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Recovery Progress</div>
          <div className="mt-2 text-2xl font-bold text-[var(--sx-success)] tabular-nums">
            {plan.recoveredCount}
          </div>
          <div className="mt-2">
            <ProgressBar value={recoveryRatio} color="var(--sx-success)" height={6} />
          </div>
        </div>

        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Estimated Recovery Pace</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">
            {plan.totalBacklogTasks === 0 ? 'Clear' : `~${plan.estimatedDaysToRecover}d`}
          </div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)] tabular-nums">
            Cap: {formatDurationMinutes(plan.backlogBudgetMinutes)}/day
          </div>
        </div>
      </section>

      {/* Pacing Controls + Next Actions */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="sx-card p-6 lg:col-span-5 space-y-5">
          <div>
            <h2 className="text-lg font-semibold">Daily Capacity Guardrail</h2>
            <p className="mt-1 text-xs text-[var(--sx-text-muted)]">
              ScholarX never stacks unrealistic backlog hours on top of your normal day.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor="backlog-cap-slider" className="font-medium">
                Max backlog time per day
              </label>
              <span className="font-semibold text-[var(--sx-accent-text)] tabular-nums">
                {formatDurationMinutes(dailyCap)}
              </span>
            </div>
            <input
              id="backlog-cap-slider"
              type="range"
              min={30}
              max={240}
              step={15}
              value={dailyCap}
              onChange={(e) => void updatePreferences({ backlogDailyCapMinutes: Number(e.target.value) })}
              className="w-full cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-[var(--sx-text-muted)]">
              <span>30m (very light)</span>
              <span>2h (balanced)</span>
              <span>4h (intensive)</span>
            </div>
          </div>

          <div className="sx-surface-subtle p-4 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[var(--sx-text-muted)]">Daily available study time</span>
              <span className="font-medium tabular-nums">{formatDurationMinutes(plan.availableTodayMinutes)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--sx-text-muted)]">Already planned for today</span>
              <span className="font-medium tabular-nums">{formatDurationMinutes(plan.plannedTodayMinutes)}</span>
            </div>
            <div className="flex justify-between border-t border-[var(--sx-border)] pt-1.5">
              <span className="font-medium">Safe backlog budget today</span>
              <span className="font-semibold text-[var(--sx-accent-text)] tabular-nums">
                {formatDurationMinutes(plan.backlogBudgetMinutes)}
              </span>
            </div>
          </div>

          {/* Subject-wise backlog breakdown */}
          {plan.bySubject.length > 0 && (
            <div className="space-y-3 pt-1">
              <h3 className="text-sm font-semibold">Subject-wise Backlog</h3>
              {plan.bySubject.map((bucket) => {
                const share =
                  plan.totalBacklogMinutes > 0
                    ? Math.round((bucket.totalMinutes / plan.totalBacklogMinutes) * 100)
                    : 0;
                return (
                  <div key={bucket.subjectId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: bucket.color }} />
                        {bucket.subjectName}
                      </span>
                      <span className="text-[var(--sx-text-muted)] tabular-nums">
                        {bucket.taskCount} task{bucket.taskCount === 1 ? '' : 's'} · {formatDurationMinutes(bucket.totalMinutes)}
                      </span>
                    </div>
                    <ProgressBar value={share} color={bucket.color} height={6} />
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Suggested Recovery Schedule */}
        <section className="sx-card p-6 lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold">Suggested Recovery Schedule</h2>
              <p className="text-xs text-[var(--sx-text-muted)]">
                Automatically split into manageable chunks (45–60 min) across upcoming days.
              </p>
            </div>
            {isPaused && <Badge tone="warning">Paused</Badge>}
          </div>

          {/* Next actions guidance */}
          <div className="sx-surface-subtle p-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--sx-accent-text)]">
              Suggested Next Actions
            </div>
            <ul className="space-y-1.5 text-sm text-[var(--sx-text-secondary)]">
              {plan.nextActions.map((msg) => (
                <li key={msg} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--sx-accent)]" />
                  <span>{msg}</span>
                </li>
              ))}
            </ul>
          </div>

          {isPaused ? (
            <EmptyState
              icon={<PauseCircle className="h-6 w-6" />}
              title="Backlog recovery is paused"
              description="No pressure. Your pending tasks stay safely preserved until you decide to resume."
              action={<Button onClick={() => void handleTogglePause()}>Resume Recovery</Button>}
            />
          ) : plan.totalBacklogTasks === 0 ? (
            <EmptyState
              icon={<LifeBuoy className="h-6 w-6" />}
              title="Your backlog is completely clear"
              description="Any missed or past-due tasks from your Study Planner will appear here automatically — or you can log pending lectures manually."
              action={
                <Button variant="secondary" onClick={() => setAddOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Log Pending Task
                </Button>
              }
            />
          ) : (
            <div className="space-y-5">
              {groupedByDate.map(([dateKey, items]) => {
                const dayTotal = items.reduce((s, i) => s + i.suggestedMinutes, 0);
                return (
                  <div key={dateKey} className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-[var(--sx-text)]">{formatShortDate(dateKey)}</span>
                      <span className="text-[var(--sx-text-muted)] tabular-nums">
                        {formatDurationMinutes(dayTotal)} recovery load
                      </span>
                    </div>
                    {items.map((item, idx) => {
                      const originalTask = data.tasks.find((t) => t.id === item.taskId);
                      return (
                        <div
                          key={`${item.taskId}-${idx}`}
                          className="sx-surface-subtle flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: item.subjectColor }}
                              />
                              <span className="font-semibold text-sm">{item.title}</span>
                              {item.sessionPartLabel && (
                                <Badge tone="accent">{item.sessionPartLabel}</Badge>
                              )}
                              <Badge tone={item.priority === 'high' ? 'warning' : 'neutral'}>
                                {PRIORITY_LABELS[item.priority]}
                              </Badge>
                              {!item.prerequisitesReady && (
                                <Badge tone="danger">
                                  <AlertTriangle className="h-3 w-3" />
                                  Prereq pending
                                </Badge>
                              )}
                            </div>
                            <div className="text-xs text-[var(--sx-text-muted)]">
                              {item.subjectName}
                              {item.chapterTitle ? ` · ${item.chapterTitle}` : ''} ·{' '}
                              {TASK_TYPE_LABELS[item.taskType]} · {formatDurationMinutes(item.suggestedMinutes)}
                              {item.isSplitSession ? ` (of ${formatDurationMinutes(item.originalMinutes)})` : ''}
                            </div>
                            <div className="text-xs text-[var(--sx-text-secondary)]">{item.reason}</div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="soft"
                              onClick={() => {
                                void startFocusSession({
                                  mode: 'countdown',
                                  plannedMinutes: Math.min(90, Math.max(15, item.suggestedMinutes)),
                                  subjectId: item.subjectId,
                                  chapterId: item.chapterId,
                                  taskId: item.taskId,
                                  notes: item.sessionPartLabel
                                    ? `${item.title} (${item.sessionPartLabel})`
                                    : item.title,
                                });
                                setRoute('focus');
                              }}
                            >
                              <Play className="h-3.5 w-3.5" />
                              Focus
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => void handleApplyToPlanner(item.taskId, item.suggestedDate)}
                            >
                              <CalendarCheck className="h-3.5 w-3.5" />
                              Schedule
                            </Button>
                            {originalTask && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => void completeTask(originalTask)}
                                aria-label={`Mark ${item.title} completed`}
                              >
                                <CheckCircle2 className="h-4 w-4 text-[var(--sx-success)]" />
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Add Backlog Task Dialog */}
      <Dialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Log Pending Backlog Task"
        description="Large tasks over 60 minutes are automatically split into calm, manageable sessions."
      >
        <form onSubmit={handleAddBacklog} className="space-y-4">
          <div>
            <label htmlFor="bl-title" className="mb-1.5 block text-sm font-medium">
              Pending task title
            </label>
            <input
              id="bl-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Rotational Motion Lectures 1–2"
              className="sx-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bl-subject" className="mb-1.5 block text-sm font-medium">
                Subject
              </label>
              <select
                id="bl-subject"
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setChapterId('');
                }}
                className="sx-input"
              >
                <option value="">General</option>
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bl-chapter" className="mb-1.5 block text-sm font-medium">
                Chapter
              </label>
              <select
                id="bl-chapter"
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="sx-input"
              >
                <option value="">Any / none</option>
                {data.chapters
                  .filter((c) => !subjectId || c.subjectId === subjectId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="bl-type" className="mb-1.5 block text-sm font-medium">
                Type
              </label>
              <select
                id="bl-type"
                value={taskType}
                onChange={(e) => setTaskType(e.target.value as TaskType)}
                className="sx-input"
              >
                {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((t) => (
                  <option key={t} value={t}>{TASK_TYPE_LABELS[t]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bl-duration" className="mb-1.5 block text-sm font-medium">
                Est. minutes
              </label>
              <input
                id="bl-duration"
                type="number"
                min={15}
                max={480}
                step={15}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="sx-input"
              />
            </div>
            <div>
              <label htmlFor="bl-priority" className="mb-1.5 block text-sm font-medium">
                Priority
              </label>
              <select
                id="bl-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="sx-input"
              >
                {(['low', 'medium', 'high'] as PriorityLevel[]).map((p) => (
                  <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit">Add to Backlog</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
