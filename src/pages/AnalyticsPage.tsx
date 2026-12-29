import { useMemo, useState, type FormEvent } from 'react';
import { BarChart3, Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/appContextStore';
import { formatHoursCompact, todayKey } from '../shared/dateUtils';
import {
  getChapterStatusCounts,
  getDailyFocusSeries,
  getPlannedVsCompletedSeries,
  getRevisionStats,
  getSubjectFocusDistribution,
  getTestAccuracySeries,
} from '../shared/engines/analyticsEngine';
import { getBacklogTasks } from '../shared/engines/backlogEngine';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { EmptyState } from '../components/ui/EmptyState';

export function AnalyticsPage() {
  const { data, createTestResult, deleteTestResult } = useApp();
  const today = todayKey();
  const [testModalOpen, setTestModalOpen] = useState(false);

  // Test form
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [testDate, setTestDate] = useState(today);
  const [score, setScore] = useState(0);
  const [maxScore, setMaxScore] = useState(100);
  const [correctCount, setCorrectCount] = useState(0);
  const [incorrectCount, setIncorrectCount] = useState(0);
  const [unattemptedCount, setUnattemptedCount] = useState(0);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const dailyFocus = useMemo(
    () => getDailyFocusSeries(data.focusSessions, 14, today),
    [data.focusSessions, today]
  );
  const subjectDist = useMemo(
    () => getSubjectFocusDistribution(data.focusSessions, data.subjects),
    [data.focusSessions, data.subjects]
  );
  const plannedVsCompleted = useMemo(
    () => getPlannedVsCompletedSeries(data.tasks, 7, today),
    [data.tasks, today]
  );
  const chapterCounts = useMemo(
    () => getChapterStatusCounts(data.chapters),
    [data.chapters]
  );
  const revisionStats = useMemo(
    () => getRevisionStats(data.revisions, today),
    [data.revisions, today]
  );
  const testSeries = useMemo(
    () => getTestAccuracySeries(data.testResults, data.subjects),
    [data.testResults, data.subjects]
  );

  const totalFocusSec = data.focusSessions.reduce((s, x) => s + x.actualSeconds, 0);
  const backlogPending = getBacklogTasks(data.tasks, today).length;
  const backlogRecovered = data.tasks.filter((t) => t.backlogRecovered && t.status === 'completed').length;
  const avgAccuracy =
    testSeries.length > 0
      ? Math.round(testSeries.reduce((s, t) => s + t.accuracyPercent, 0) / testSeries.length)
      : null;

  const handleSaveTest = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim()) {
      setFormError('Please enter a test title.');
      return;
    }
    if (maxScore <= 0) {
      setFormError('Maximum score must be greater than zero.');
      return;
    }
    if (score < 0 || score > maxScore) {
      setFormError('Score must be between 0 and maximum score.');
      return;
    }
    await createTestResult({
      subjectId: subjectId || null,
      title: title.trim(),
      testDate,
      score: Number(score),
      maxScore: Number(maxScore),
      correctCount: Math.max(0, Number(correctCount)),
      incorrectCount: Math.max(0, Number(incorrectCount)),
      unattemptedCount: Math.max(0, Number(unattemptedCount)),
      notes: notes.trim(),
    });
    setTestModalOpen(false);
    setTitle('');
    setNotes('');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics &amp; Performance</h1>
          <p className="mt-1 text-sm text-[var(--sx-text-secondary)]">
            Every metric here comes strictly from your real study logs — zero fake statistics.
          </p>
        </div>
        <Button onClick={() => setTestModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Log Test Score
        </Button>
      </section>

      {/* Top KPI row */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Total Focused Study</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{formatHoursCompact(totalFocusSec)}</div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">{data.focusSessions.length} logged sessions</div>
        </div>
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Backlog Recovered</div>
          <div className="mt-2 text-2xl font-bold text-[var(--sx-success)] tabular-nums">{backlogRecovered}</div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">{backlogPending} still pending</div>
        </div>
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Revisions Completed</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{revisionStats.completed}</div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">{revisionStats.dueOrOverdue} due now</div>
        </div>
        <div className="sx-card p-5">
          <div className="text-xs font-medium text-[var(--sx-text-muted)]">Avg Test Accuracy</div>
          <div className="mt-2 text-2xl font-bold tabular-nums">
            {avgAccuracy === null ? '—' : `${avgAccuracy}%`}
          </div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">{testSeries.length} test(s) logged</div>
        </div>
      </section>

      {/* Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Daily Study Time (14 days) */}
        <section className="sx-card p-6">
          <h2 className="text-lg font-semibold">Daily Study Time (14 Days)</h2>
          {dailyFocus.every((d) => d.minutes === 0) ? (
            <div className="mt-4">
              <EmptyState
                icon={<BarChart3 className="h-5 w-5" />}
                title="No focus minutes logged yet"
                description="Complete sessions in the Focus Room to populate your 14-day study trend."
              />
            </div>
          ) : (
            <div className="mt-4 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyFocus} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--sx-border)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--sx-text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--sx-text-muted)' }} axisLine={false} tickLine={false} unit="m" />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--sx-surface)', border: '1px solid var(--sx-border)', borderRadius: '0.75rem' }} />
                  <Bar dataKey="minutes" name="Minutes" fill="var(--sx-accent)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Planned vs Completed */}
        <section className="sx-card p-6">
          <h2 className="text-lg font-semibold">Planned vs Completed Tasks (7 Days)</h2>
          {plannedVsCompleted.every((d) => d.planned === 0) ? (
            <div className="mt-4">
              <EmptyState
                icon={<BarChart3 className="h-5 w-5" />}
                title="No study tasks logged this week"
                description="Plan daily tasks in Study Planner to compare planned and completed consistency."
              />
            </div>
          ) : (
            <div className="mt-4 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={plannedVsCompleted} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--sx-border)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--sx-text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--sx-text-muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--sx-surface)', border: '1px solid var(--sx-border)', borderRadius: '0.75rem' }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="planned" name="Planned" fill="var(--sx-border-strong)" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="var(--sx-success)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Subject-wise Distribution */}
        <section className="sx-card p-6">
          <h2 className="text-lg font-semibold">Subject-wise Time Distribution</h2>
          {subjectDist.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--sx-text-muted)]">
              No subject-tagged focus sessions yet.
            </p>
          ) : (
            <div className="mt-4 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={subjectDist}
                    dataKey="hours"
                    nameKey="subjectName"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={3}
                  >
                    {subjectDist.map((entry) => (
                      <Cell key={entry.subjectId} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: unknown) => [`${String(val)} hrs`, 'Focused']}
                    contentStyle={{ backgroundColor: 'var(--sx-surface)', border: '1px solid var(--sx-border)', borderRadius: '0.75rem' }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Chapter Completion Breakdown */}
        <section className="sx-card p-6">
          <h2 className="text-lg font-semibold">Chapter Completion Status</h2>
          {data.chapters.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--sx-text-muted)]">
              Add chapters in Syllabus Manager to see your status breakdown.
            </p>
          ) : (
            <div className="mt-4 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chapterCounts} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--sx-text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--sx-text-muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--sx-surface)', border: '1px solid var(--sx-border)', borderRadius: '0.75rem' }} />
                  <Bar dataKey="count" name="Chapters" radius={[6, 6, 0, 0]}>
                    {chapterCounts.map((c) => (
                      <Cell key={c.name} fill={c.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Test Scores & Accuracy */}
      <section className="sx-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Test Scores &amp; Accuracy</h2>
            <p className="text-xs text-[var(--sx-text-muted)]">
              Track mock tests, unit tests, and accuracy trends entered by you.
            </p>
          </div>
          <Button size="sm" variant="soft" onClick={() => setTestModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Test Result
          </Button>
        </div>

        {testSeries.length === 0 ? (
          <EmptyState
            icon={<BarChart3 className="h-5 w-5" />}
            title="No test scores logged yet"
            description="Record a school test, JEE/NEET mock, or chapter quiz to track score and accuracy trends over time."
          />
        ) : (
          <>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={testSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--sx-border)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--sx-text-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: 'var(--sx-text-muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--sx-surface)', border: '1px solid var(--sx-border)', borderRadius: '0.75rem' }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="scorePercent" name="Score %" stroke="var(--sx-accent)" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="accuracyPercent" name="Accuracy %" stroke="var(--sx-success)" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--sx-border)] text-xs text-[var(--sx-text-muted)]">
                    <th className="py-2 pr-3 font-medium">Test</th>
                    <th className="py-2 pr-3 font-medium">Subject</th>
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Score</th>
                    <th className="py-2 pr-3 font-medium">Accuracy</th>
                    <th className="py-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sx-border)]">
                  {testSeries.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2.5 pr-3 font-medium">{t.title}</td>
                      <td className="py-2.5 pr-3 text-xs text-[var(--sx-text-muted)]">{t.subjectName}</td>
                      <td className="py-2.5 pr-3 text-xs text-[var(--sx-text-muted)]">{t.date}</td>
                      <td className="py-2.5 pr-3 tabular-nums font-medium">
                        {t.score}/{t.maxScore} ({t.scorePercent}%)
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">{t.accuracyPercent}%</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void deleteTestResult(t.id)}
                          aria-label={`Delete test ${t.title}`}
                          className="rounded-lg p-1.5 text-[var(--sx-text-muted)] hover:bg-[var(--sx-danger-soft)] hover:text-[var(--sx-danger)] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Log Test Score Modal */}
      <Dialog open={testModalOpen} onClose={() => setTestModalOpen(false)} title="Log Test Result">
        <form onSubmit={handleSaveTest} className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-xl bg-[var(--sx-danger-soft)] p-3 text-sm text-[var(--sx-danger)]">
              {formError}
            </div>
          )}
          <div>
            <label htmlFor="t-title" className="mb-1.5 block text-sm font-medium">Test name</label>
            <input
              id="t-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., JEE Part Test 3"
              className="sx-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="t-subj" className="mb-1.5 block text-sm font-medium">Subject</label>
              <select id="t-subj" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="sx-input">
                <option value="">Full Syllabus</option>
                {data.subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="t-date" className="mb-1.5 block text-sm font-medium">Test date</label>
              <input id="t-date" type="date" value={testDate} onChange={(e) => setTestDate(e.target.value)} className="sx-input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="t-score" className="mb-1.5 block text-sm font-medium">Score obtained</label>
              <input id="t-score" type="number" step="0.5" min={0} value={score} onChange={(e) => setScore(Number(e.target.value))} className="sx-input" />
            </div>
            <div>
              <label htmlFor="t-max" className="mb-1.5 block text-sm font-medium">Max score</label>
              <input id="t-max" type="number" step="0.5" min={1} value={maxScore} onChange={(e) => setMaxScore(Number(e.target.value))} className="sx-input" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="t-correct" className="mb-1.5 block text-sm font-medium">Correct</label>
              <input id="t-correct" type="number" min={0} value={correctCount} onChange={(e) => setCorrectCount(Number(e.target.value))} className="sx-input" />
            </div>
            <div>
              <label htmlFor="t-incorrect" className="mb-1.5 block text-sm font-medium">Incorrect</label>
              <input id="t-incorrect" type="number" min={0} value={incorrectCount} onChange={(e) => setIncorrectCount(Number(e.target.value))} className="sx-input" />
            </div>
            <div>
              <label htmlFor="t-unatt" className="mb-1.5 block text-sm font-medium">Skipped</label>
              <input id="t-unatt" type="number" min={0} value={unattemptedCount} onChange={(e) => setUnattemptedCount(Number(e.target.value))} className="sx-input" />
            </div>
          </div>
          <div>
            <label htmlFor="t-notes" className="mb-1.5 block text-sm font-medium">Reflection / mistakes (optional)</label>
            <textarea id="t-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="sx-input" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setTestModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Test Score</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
