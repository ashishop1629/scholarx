import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/appContextStore';
import { REVISION_INTERVAL_PRESETS } from '../shared/constants';
import { addDays, formatShortDate, todayKey } from '../shared/dateUtils';
import type { RevisionTask } from '../shared/types';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { EmptyState } from '../components/ui/EmptyState';

export function RevisionPage() {
  const {
    data,
    createRevision,
    updateRevision,
    completeRevision,
    deleteRevision,
    setRoute,
    notify,
  } = useApp();

  const today = todayKey();
  const [addOpen, setAddOpen] = useState(false);
  const [chapterId, setChapterId] = useState('');
  const [dueDate, setDueDate] = useState(today);
  const [intervalDays, setIntervalDays] = useState(7);
  const [notes, setNotes] = useState('');
  const [nextIntervalChoice, setNextIntervalChoice] = useState<number>(7);
  const [filter, setFilter] = useState<'queue' | 'completed'>('queue');

  const [rescheduleTarget, setRescheduleTarget] = useState<RevisionTask | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(addDays(today, 1));

  const chapterById = useMemo(
    () => new Map(data.chapters.map((c) => [c.id, c])),
    [data.chapters]
  );
  const subjectById = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects]
  );

  const queueItems = useMemo(
    () =>
      data.revisions
        .filter((r) => r.status !== 'completed')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [data.revisions]
  );
  const completedItems = useMemo(
    () =>
      data.revisions
        .filter((r) => r.status === 'completed')
        .sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt)),
    [data.revisions]
  );

  const dueTodayOrOverdue = queueItems.filter((r) => r.dueDate <= today).length;
  const needsPracticeCount = completedItems.filter((r) => r.confidence === 'needs_practice').length;

  const handleSchedule = async (e: FormEvent) => {
    e.preventDefault();
    const chap = chapterById.get(chapterId);
    if (!chap) return;
    await createRevision({
      subjectId: chap.subjectId,
      chapterId: chap.id,
      dueDate,
      intervalDays,
      revisionRound:
        data.revisions.filter((r) => r.chapterId === chap.id).length + 1,
      status: 'upcoming',
      confidence: 'pending',
      notes: notes.trim(),
      completedAt: null,
    });
    setAddOpen(false);
    setNotes('');
  };

  const handleReschedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    await updateRevision({
      ...rescheduleTarget,
      dueDate: rescheduleDate,
      status: 'rescheduled',
    });
    setRescheduleTarget(null);
    notify('success', `Revision rescheduled to ${formatShortDate(rescheduleDate)}.`);
  };

  const list = filter === 'queue' ? queueItems : completedItems;

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Revision Centre</h1>
          <p className="mt-1 text-sm text-[var(--sx-text-secondary)]">
            Schedule chapters using your own revision intervals, flag topics needing extra practice, and reschedule missed sessions cleanly.
          </p>
        </div>
        <Button
          onClick={() => {
            setChapterId(data.chapters[0]?.id ?? '');
            setDueDate(today);
            setAddOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Schedule Revision
        </Button>
      </section>

      {/* Summary cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Due / Overdue</div>
          <div className="mt-2 text-2xl font-bold text-[var(--sx-warning)] tabular-nums">
            {dueTodayOrOverdue}
          </div>
        </div>
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">In Queue</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{queueItems.length}</div>
        </div>
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Completed Revisions</div>
          <div className="mt-2 text-2xl font-bold text-[var(--sx-success)] tabular-nums">
            {completedItems.length}
          </div>
        </div>
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Needs More Practice</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{needsPracticeCount}</div>
        </div>
      </section>

      {/* Controls */}
      <section className="sx-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="sx-inset flex p-1">
          <button
            type="button"
            onClick={() => setFilter('queue')}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium cursor-pointer ${
              filter === 'queue'
                ? 'bg-[var(--sx-surface)] text-[var(--sx-text)] shadow-sm'
                : 'text-[var(--sx-text-muted)]'
            }`}
          >
            Upcoming Queue ({queueItems.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('completed')}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium cursor-pointer ${
              filter === 'completed'
                ? 'bg-[var(--sx-surface)] text-[var(--sx-text)] shadow-sm'
                : 'text-[var(--sx-text-muted)]'
            }`}
          >
            Completed ({completedItems.length})
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="rev-next-interval" className="text-[var(--sx-text-muted)]">
            Default next interval:
          </label>
          <select
            id="rev-next-interval"
            value={nextIntervalChoice}
            onChange={(e) => setNextIntervalChoice(Number(e.target.value))}
            className="sx-input !w-auto !min-h-[34px] !py-1 !text-xs"
          >
            <option value={0}>Don&apos;t auto-schedule</option>
            {REVISION_INTERVAL_PRESETS.map((d) => (
              <option key={d} value={d}>+{d} days</option>
            ))}
          </select>
        </div>
      </section>

      {/* Queue List */}
      <section className="sx-card p-6">
        {data.chapters.length === 0 ? (
          <EmptyState
            icon={<RefreshCw className="h-5 w-5" />}
            title="Add chapters in Syllabus Manager first"
            description="Once you have chapters in your syllabus, you can queue and schedule custom revision rounds here."
            action={<Button onClick={() => setRoute('syllabus')}>Open Syllabus</Button>}
          />
        ) : list.length === 0 ? (
          <EmptyState
            icon={<RefreshCw className="h-5 w-5" />}
            title={filter === 'queue' ? 'No revisions waiting in your queue' : 'No completed revisions yet'}
            description="Pick any chapter you have studied and set your preferred revision date and interval."
            action={
              filter === 'queue' ? (
                <Button onClick={() => { setChapterId(data.chapters[0]?.id ?? ''); setAddOpen(true); }}>
                  Schedule Revision
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-3">
            {list.map((rev) => {
              const chap = chapterById.get(rev.chapterId);
              const subj = (rev.subjectId ? subjectById.get(rev.subjectId) : undefined) ??
                (chap ? subjectById.get(chap.subjectId) : undefined);
              const overdue = rev.status !== 'completed' && rev.dueDate < today;
              const dueToday = rev.status !== 'completed' && rev.dueDate === today;

              return (
                <div
                  key={rev.id}
                  className="sx-surface-subtle flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: subj?.color ?? 'var(--sx-accent)' }}
                      />
                      <span className="font-semibold">{chap?.title ?? 'Chapter'}</span>
                      <Badge tone="neutral">Round {rev.revisionRound}</Badge>
                      {overdue && <Badge tone="danger">Missed · {formatShortDate(rev.dueDate)}</Badge>}
                      {dueToday && <Badge tone="warning">Due today</Badge>}
                      {!overdue && !dueToday && rev.status !== 'completed' && (
                        <Badge tone="accent">{formatShortDate(rev.dueDate)}</Badge>
                      )}
                      {rev.status === 'completed' && (
                        <Badge tone={rev.confidence === 'understood' ? 'success' : 'warning'}>
                          {rev.confidence === 'understood' ? 'Understood' : 'Needs practice'}
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-[var(--sx-text-muted)]">
                      {subj?.name ?? 'Subject'} · Interval: {rev.intervalDays}d
                      {rev.notes ? ` · ${rev.notes}` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {rev.status !== 'completed' && (
                      <>
                        <Button
                          size="sm"
                          variant="soft"
                          onClick={() =>
                            void completeRevision(
                              rev,
                              'understood',
                              nextIntervalChoice > 0 ? nextIntervalChoice : null
                            )
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--sx-success)]" />
                          Understood
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void completeRevision(rev, 'needs_practice', 2)}
                        >
                          <AlertCircle className="h-3.5 w-3.5 text-[var(--sx-warning)]" />
                          Needs Practice
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setRescheduleTarget(rev);
                            setRescheduleDate(addDays(today, 1));
                          }}
                        >
                          <CalendarClock className="h-3.5 w-3.5" />
                          Reschedule
                        </Button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteRevision(rev.id)}
                      aria-label="Delete revision"
                      className="rounded-lg p-2 text-[var(--sx-text-muted)] hover:bg-[var(--sx-danger-soft)] hover:text-[var(--sx-danger)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Schedule Revision Dialog */}
      <Dialog open={addOpen} onClose={() => setAddOpen(false)} title="Schedule Revision">
        <form onSubmit={handleSchedule} className="space-y-4">
          <div>
            <label htmlFor="rev-chapter" className="mb-1.5 block text-sm font-medium">
              Chapter
            </label>
            <select
              id="rev-chapter"
              required
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className="sx-input"
            >
              {data.chapters.map((c) => {
                const s = subjectById.get(c.subjectId);
                return (
                  <option key={c.id} value={c.id}>
                    {s ? `${s.name} — ` : ''}{c.title}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rev-date" className="mb-1.5 block text-sm font-medium">
                Due date
              </label>
              <input
                id="rev-date"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="sx-input"
              />
            </div>
            <div>
              <label htmlFor="rev-interval" className="mb-1.5 block text-sm font-medium">
                Interval (days)
              </label>
              <input
                id="rev-interval"
                type="number"
                min={1}
                max={365}
                value={intervalDays}
                onChange={(e) => setIntervalDays(Number(e.target.value))}
                className="sx-input"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {REVISION_INTERVAL_PRESETS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setIntervalDays(d);
                  setDueDate(addDays(today, d));
                }}
                className="rounded-full bg-[var(--sx-surface-subtle)] px-3 py-1 text-xs font-medium hover:bg-[var(--sx-accent-soft)] cursor-pointer"
              >
                In {d}d
              </button>
            ))}
          </div>
          <div>
            <label htmlFor="rev-notes" className="mb-1.5 block text-sm font-medium">
              Focus notes (optional)
            </label>
            <textarea
              id="rev-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Formulas or PYQ mistakes to review…"
              className="sx-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit">Add to Queue</Button>
          </div>
        </form>
      </Dialog>

      {/* Reschedule Revision Dialog */}
      <Dialog
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="Reschedule Revision"
      >
        <form onSubmit={handleReschedule} className="space-y-4">
          <div>
            <label htmlFor="rev-resched-date" className="mb-1.5 block text-sm font-medium">
              New revision date
            </label>
            <input
              id="rev-resched-date"
              type="date"
              required
              value={rescheduleDate}
              onChange={(e) => setRescheduleDate(e.target.value)}
              className="sx-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRescheduleTarget(null)}>Cancel</Button>
            <Button type="submit">Save Date</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
