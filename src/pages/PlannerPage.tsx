import { useMemo, useState, type FormEvent } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Edit3,
  LifeBuoy,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/appContextStore';
import {
  PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TASK_TYPE_LABELS,
} from '../shared/constants';
import {
  addDays,
  formatDurationMinutes,
  formatShortDate,
  formatWeekdayShort,
  getWeekStart,
  todayKey,
} from '../shared/dateUtils';
import type { PriorityLevel, StudyTask, TaskStatus, TaskType } from '../shared/types';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { EmptyState } from '../components/ui/EmptyState';

export function PlannerPage() {
  const {
    data,
    createTask,
    updateTask,
    completeTask,
    markTaskMissed,
    rescheduleTask,
    deleteTask,
    startFocusSession,
    setRoute,
    notify,
  } = useApp();

  const today = todayKey();
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [selectedDate, setSelectedDate] = useState(today);
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all');

  // Task modal
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<StudyTask | null>(null);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [chapterId, setChapterId] = useState('');
  const [taskType, setTaskType] = useState<TaskType>('study');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [scheduledDate, setScheduledDate] = useState(today);
  const [notes, setNotes] = useState('');

  // Reschedule modal
  const [rescheduleTarget, setRescheduleTarget] = useState<StudyTask | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(today);

  const subjectById = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects]
  );
  const chapterById = useMemo(
    () => new Map(data.chapters.map((c) => [c.id, c])),
    [data.chapters]
  );

  const weekStart = useMemo(() => getWeekStart(selectedDate), [selectedDate]);
  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  );

  const filteredTasks = useMemo(() => {
    const base = data.tasks.filter((t) =>
      viewMode === 'daily'
        ? t.scheduledDate === selectedDate
        : weekDates.includes(t.scheduledDate)
    );
    if (statusFilter === 'all') return base;
    return base.filter((t) => t.status === statusFilter);
  }, [data.tasks, viewMode, selectedDate, weekDates, statusFilter]);

  const totalMinutes = filteredTasks
    .filter((t) => t.status !== 'completed')
    .reduce((sum, t) => sum + t.durationMinutes, 0);

  const openNewTask = (dateDefault = selectedDate) => {
    setEditingTask(null);
    setTitle('');
    setSubjectId(data.subjects[0]?.id ?? '');
    setChapterId('');
    setTaskType('study');
    setDurationMinutes(45);
    setPriority('medium');
    setScheduledDate(dateDefault);
    setNotes('');
    setDialogOpen(true);
  };

  const openEditTask = (task: StudyTask) => {
    setEditingTask(task);
    setTitle(task.title);
    setSubjectId(task.subjectId ?? '');
    setChapterId(task.chapterId ?? '');
    setTaskType(task.taskType);
    setDurationMinutes(task.durationMinutes);
    setPriority(task.priority);
    setScheduledDate(task.scheduledDate);
    setNotes(task.notes);
    setDialogOpen(true);
  };

  const handleSaveTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingTask) {
      await updateTask({
        ...editingTask,
        title: title.trim(),
        subjectId: subjectId || null,
        chapterId: chapterId || null,
        taskType,
        durationMinutes: Math.max(10, Number(durationMinutes) || 45),
        priority,
        scheduledDate,
        notes: notes.trim(),
        // Preserve originalDate so task history is never lost.
      });
      notify('success', 'Task updated.');
    } else {
      await createTask({
        subjectId: subjectId || null,
        chapterId: chapterId || null,
        parentTaskId: null,
        title: title.trim(),
        taskType,
        durationMinutes: Math.max(10, Number(durationMinutes) || 45),
        priority,
        scheduledDate,
        originalDate: scheduledDate,
        status: 'pending',
        notes: notes.trim(),
        inBacklog: scheduledDate < today,
        backlogRecovered: false,
        rescheduleCount: 0,
        completedAt: null,
      });
      notify('success', `Task scheduled for ${formatShortDate(scheduledDate)}.`);
    }
    setDialogOpen(false);
  };

  const handleConfirmReschedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    await rescheduleTask(rescheduleTarget, rescheduleDate);
    setRescheduleTarget(null);
  };

  const statusTone = (status: TaskStatus) => {
    if (status === 'completed') return 'success';
    if (status === 'missed') return 'danger';
    if (status === 'rescheduled') return 'warning';
    if (status === 'in_progress') return 'accent';
    return 'neutral';
  };

  const availableChapters = data.chapters.filter((c) => !subjectId || c.subjectId === subjectId);

  const renderTaskRow = (task: StudyTask) => {
    const subj = task.subjectId ? subjectById.get(task.subjectId) : undefined;
    const chap = task.chapterId ? chapterById.get(task.chapterId) : undefined;
    const done = task.status === 'completed';

    return (
      <div
        key={task.id}
        className="sx-surface-subtle flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <button
            type="button"
            disabled={done}
            onClick={() => void completeTask(task)}
            aria-label={done ? `${task.title} completed` : `Complete ${task.title}`}
            className="mt-0.5 shrink-0 cursor-pointer disabled:cursor-default"
          >
            {done ? (
              <CheckCircle2 className="h-5 w-5 text-[var(--sx-success)]" />
            ) : (
              <Circle className="h-5 w-5 text-[var(--sx-text-muted)] hover:text-[var(--sx-accent)]" />
            )}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`font-medium ${done ? 'line-through text-[var(--sx-text-muted)]' : ''}`}>
                {task.title}
              </span>
              <Badge tone={statusTone(task.status)}>{TASK_STATUS_LABELS[task.status]}</Badge>
              <Badge tone={task.priority === 'high' ? 'warning' : 'neutral'}>
                {PRIORITY_LABELS[task.priority]}
              </Badge>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--sx-text-muted)]">
              {subj && (
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: subj.color }} />
                  {subj.name}
                </span>
              )}
              {chap && <span>· {chap.title}</span>}
              <span>· {TASK_TYPE_LABELS[task.taskType]}</span>
              <span>· {formatDurationMinutes(task.durationMinutes)}</span>
              {task.rescheduleCount > 0 && (
                <span title={`Originally planned for ${task.originalDate}`}>
                  · Originally {formatShortDate(task.originalDate)} (rescheduled {task.rescheduleCount}×)
                </span>
              )}
            </div>
            {task.notes && (
              <p className="mt-1.5 text-xs text-[var(--sx-text-secondary)]">{task.notes}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pl-8 sm:pl-0">
          {!done && (
            <>
              <Button
                size="sm"
                variant="soft"
                onClick={() => {
                  void startFocusSession({
                    mode: 'countdown',
                    plannedMinutes: Math.min(90, Math.max(15, task.durationMinutes)),
                    subjectId: task.subjectId,
                    chapterId: task.chapterId,
                    taskId: task.id,
                    notes: task.title,
                  });
                  setRoute('focus');
                }}
              >
                <Play className="h-3.5 w-3.5" />
                Focus
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setRescheduleTarget(task);
                  setRescheduleDate(addDays(today, 1));
                }}
              >
                Reschedule
              </Button>
              {task.status !== 'missed' && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void markTaskMissed(task)}
                  title="Preserve history and move to Backlog Recovery Centre"
                >
                  <LifeBuoy className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Backlog</span>
                </Button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => openEditTask(task)}
            aria-label={`Edit ${task.title}`}
            className="rounded-lg p-2 text-[var(--sx-text-muted)] hover:bg-[var(--sx-surface)] cursor-pointer"
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void deleteTask(task.id)}
            aria-label={`Delete ${task.title}`}
            className="rounded-lg p-2 text-[var(--sx-text-muted)] hover:bg-[var(--sx-danger-soft)] hover:text-[var(--sx-danger)] cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Smart Study Planner</h1>
          <p className="mt-1 text-sm text-[var(--sx-text-secondary)]">
            Plan realistic daily and weekly sessions. Missed tasks stay preserved and route gently to Backlog Recovery.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="sx-inset flex p-1">
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
                viewMode === 'daily'
                  ? 'bg-[var(--sx-surface)] text-[var(--sx-text)] shadow-sm'
                  : 'text-[var(--sx-text-muted)]'
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
                viewMode === 'weekly'
                  ? 'bg-[var(--sx-surface)] text-[var(--sx-text)] shadow-sm'
                  : 'text-[var(--sx-text-muted)]'
              }`}
            >
              Weekly
            </button>
          </div>
          <Button onClick={() => openNewTask(selectedDate)}>
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        </div>
      </section>

      {/* Date Navigation & Filter */}
      <section className="sx-card p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, viewMode === 'daily' ? -1 : -7))}
            aria-label="Previous period"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--sx-border)] hover:bg-[var(--sx-surface-subtle)] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(today)}
            className="rounded-lg border border-[var(--sx-border)] px-3 py-1.5 text-sm font-medium hover:bg-[var(--sx-surface-subtle)] cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(addDays(selectedDate, viewMode === 'daily' ? 1 : 7))}
            aria-label="Next period"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--sx-border)] hover:bg-[var(--sx-surface-subtle)] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="ml-2 text-sm font-semibold">
            {viewMode === 'daily'
              ? formatShortDate(selectedDate)
              : `${formatShortDate(weekDates[0])} – ${formatShortDate(weekDates[6])}`}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--sx-text-muted)] tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            {formatDurationMinutes(totalMinutes)} remaining
          </span>
          <select
            aria-label="Filter tasks by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TaskStatus | 'all')}
            className="sx-input !w-auto !min-h-[36px] !py-1 !text-sm"
          >
            <option value="all">All statuses</option>
            {(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((st) => (
              <option key={st} value={st}>{TASK_STATUS_LABELS[st]}</option>
            ))}
          </select>
        </div>
      </section>

      {/* Daily View vs Weekly View */}
      {viewMode === 'daily' ? (
        <section className="sx-card p-6">
          {filteredTasks.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" />}
              title={`No tasks planned for ${formatShortDate(selectedDate)}`}
              description="Keep your daily schedule achievable. Add focused tasks linked to your subjects and chapters."
              action={<Button onClick={() => openNewTask(selectedDate)}>Add Study Task</Button>}
            />
          ) : (
            <div className="space-y-3">{filteredTasks.map(renderTaskRow)}</div>
          )}
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-7">
          {weekDates.map((d) => {
            const dayTasks = filteredTasks.filter((t) => t.scheduledDate === d);
            const isToday = d === today;
            const dayMins = dayTasks.reduce((s, t) => s + t.durationMinutes, 0);
            return (
              <div
                key={d}
                className={`sx-card flex flex-col p-3.5 ${isToday ? 'border-[var(--sx-accent)]' : ''}`}
              >
                <div className="mb-3 flex items-center justify-between border-b border-[var(--sx-border)] pb-2">
                  <div>
                    <div className="text-xs font-semibold uppercase text-[var(--sx-text-muted)]">
                      {formatWeekdayShort(d)}
                    </div>
                    <div className={`text-sm font-bold ${isToday ? 'text-[var(--sx-accent)]' : ''}`}>
                      {d.slice(8)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openNewTask(d)}
                    aria-label={`Add task on ${d}`}
                    className="rounded-lg p-1 text-[var(--sx-text-muted)] hover:bg-[var(--sx-accent-soft)] hover:text-[var(--sx-accent)] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex-1 space-y-2">
                  {dayTasks.length === 0 ? (
                    <div className="py-4 text-center text-xs text-[var(--sx-text-muted)]">No tasks</div>
                  ) : (
                    dayTasks.map((t) => {
                      const subj = t.subjectId ? subjectById.get(t.subjectId) : undefined;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => openEditTask(t)}
                          className="w-full rounded-xl border border-[var(--sx-border)] bg-[var(--sx-surface-subtle)] p-2.5 text-left text-xs hover:border-[var(--sx-accent)] cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: subj?.color ?? 'var(--sx-accent)' }}
                            />
                            <span className={`truncate font-medium ${t.status === 'completed' ? 'line-through text-[var(--sx-text-muted)]' : ''}`}>
                              {t.title}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-[var(--sx-text-muted)] tabular-nums">
                            {t.durationMinutes}m · {TASK_STATUS_LABELS[t.status]}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
                {dayMins > 0 && (
                  <div className="mt-3 border-t border-[var(--sx-border)] pt-2 text-[11px] text-[var(--sx-text-muted)] tabular-nums">
                    Total {formatDurationMinutes(dayMins)}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Create / Edit Task Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editingTask ? 'Edit Study Task' : 'Create Study Task'}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label htmlFor="task-title" className="mb-1.5 block text-sm font-medium">
              Task title
            </label>
            <input
              id="task-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Electrostatics Lecture 2 + short notes"
              className="sx-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="task-subject" className="mb-1.5 block text-sm font-medium">
                Subject
              </label>
              <select
                id="task-subject"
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
              <label htmlFor="task-chapter" className="mb-1.5 block text-sm font-medium">
                Chapter
              </label>
              <select
                id="task-chapter"
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="sx-input"
              >
                <option value="">Any / none</option>
                {availableChapters.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="task-type" className="mb-1.5 block text-sm font-medium">
                Type
              </label>
              <select
                id="task-type"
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
              <label htmlFor="task-duration" className="mb-1.5 block text-sm font-medium">
                Duration (min)
              </label>
              <input
                id="task-duration"
                type="number"
                min={10}
                max={360}
                step={5}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="sx-input"
              />
            </div>
            <div>
              <label htmlFor="task-priority" className="mb-1.5 block text-sm font-medium">
                Priority
              </label>
              <select
                id="task-priority"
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

          <div>
            <label htmlFor="task-date" className="mb-1.5 block text-sm font-medium">
              Scheduled date
            </label>
            <input
              id="task-date"
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="sx-input"
            />
          </div>

          <div>
            <label htmlFor="task-notes" className="mb-1.5 block text-sm font-medium">
              Personal notes (optional)
            </label>
            <textarea
              id="task-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Page numbers, video timestamp, or question set…"
              className="sx-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingTask ? 'Save Changes' : 'Schedule Task'}</Button>
          </div>
        </form>
      </Dialog>

      {/* Reschedule Dialog */}
      <Dialog
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="Reschedule Task"
        description={
          rescheduleTarget
            ? `Original date (${formatShortDate(rescheduleTarget.originalDate)}) is preserved in your task history.`
            : undefined
        }
      >
        <form onSubmit={handleConfirmReschedule} className="space-y-4">
          <div>
            <label htmlFor="resched-date" className="mb-1.5 block text-sm font-medium">
              New study date
            </label>
            <input
              id="resched-date"
              type="date"
              required
              value={rescheduleDate}
              onChange={(e) => setRescheduleDate(e.target.value)}
              className="sx-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRescheduleTarget(null)}>
              Cancel
            </Button>
            <Button type="submit">Reschedule</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
