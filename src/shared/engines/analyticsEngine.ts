import { formatShortDate, getLastNDays, todayKey } from '../dateUtils';
import type {
  Chapter,
  FocusSession,
  RevisionTask,
  StudyTask,
  Subject,
  TestResult,
} from '../types';

export interface SubjectFocusDistribution {
  subjectId: string;
  subjectName: string;
  color: string;
  seconds: number;
  hours: number;
  sessions: number;
}

export interface PlannedVsCompletedPoint {
  date: string;
  label: string;
  planned: number;
  completed: number;
  missed: number;
}

export interface TestAccuracyPoint {
  id: string;
  title: string;
  date: string;
  label: string;
  scorePercent: number;
  accuracyPercent: number;
  score: number;
  maxScore: number;
  subjectName: string;
}

export function getSubjectFocusDistribution(
  sessions: FocusSession[],
  subjects: Subject[]
): SubjectFocusDistribution[] {
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const buckets = new Map<string, SubjectFocusDistribution>();

  for (const session of sessions) {
    if (session.status !== 'completed' && session.actualSeconds <= 0) continue;
    const subj = session.subjectId ? subjectById.get(session.subjectId) : undefined;
    const key = subj?.id ?? 'general';
    const existing = buckets.get(key) ?? {
      subjectId: key,
      subjectName: subj?.name ?? 'General',
      color: subj?.color ?? '#6e7d98',
      seconds: 0,
      hours: 0,
      sessions: 0,
    };
    existing.seconds += session.actualSeconds;
    existing.hours = Number((existing.seconds / 3600).toFixed(2));
    existing.sessions += 1;
    buckets.set(key, existing);
  }

  return Array.from(buckets.values()).sort((a, b) => b.seconds - a.seconds);
}

export function getDailyFocusSeries(
  sessions: FocusSession[],
  days = 14,
  today: string = todayKey()
): Array<{ date: string; label: string; minutes: number; hours: number; sessions: number }> {
  const keys = getLastNDays(days, today);
  const byDate = new Map<string, { seconds: number; sessions: number }>();

  for (const s of sessions) {
    if (s.actualSeconds <= 0) continue;
    const dt = new Date(s.startedAt);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const prev = byDate.get(key) ?? { seconds: 0, sessions: 0 };
    prev.seconds += s.actualSeconds;
    prev.sessions += 1;
    byDate.set(key, prev);
  }

  return keys.map((date) => {
    const bucket = byDate.get(date) ?? { seconds: 0, sessions: 0 };
    return {
      date,
      label: formatShortDate(date),
      minutes: Math.round(bucket.seconds / 60),
      hours: Number((bucket.seconds / 3600).toFixed(2)),
      sessions: bucket.sessions,
    };
  });
}

export function getPlannedVsCompletedSeries(
  tasks: StudyTask[],
  days = 7,
  today: string = todayKey()
): PlannedVsCompletedPoint[] {
  const keys = getLastNDays(days, today);
  return keys.map((date) => {
    const dayTasks = tasks.filter((t) => t.scheduledDate === date || t.originalDate === date);
    return {
      date,
      label: formatShortDate(date),
      planned: dayTasks.length,
      completed: dayTasks.filter((t) => t.status === 'completed').length,
      missed: dayTasks.filter((t) => t.status === 'missed').length,
    };
  });
}

export function getChapterStatusCounts(chapters: Chapter[]) {
  return [
    { name: 'Not Started', count: chapters.filter((c) => c.status === 'not_started').length, color: '#94a3b8' },
    { name: 'Learning', count: chapters.filter((c) => c.status === 'learning').length, color: '#4a7be0' },
    { name: 'Practice Pending', count: chapters.filter((c) => c.status === 'practice_pending').length, color: '#b6731f' },
    { name: 'Revision Due', count: chapters.filter((c) => c.status === 'revision_due').length, color: '#6366c4' },
    { name: 'Completed', count: chapters.filter((c) => c.status === 'completed').length, color: '#2c8a68' },
  ];
}

export function getRevisionStats(revisions: RevisionTask[], today: string = todayKey()) {
  const completed = revisions.filter((r) => r.status === 'completed').length;
  const dueOrOverdue = revisions.filter((r) => r.status !== 'completed' && r.dueDate <= today).length;
  const upcoming = revisions.filter((r) => r.status !== 'completed' && r.dueDate > today).length;
  const needsPractice = revisions.filter((r) => r.confidence === 'needs_practice').length;
  const understood = revisions.filter((r) => r.confidence === 'understood').length;
  return { total: revisions.length, completed, dueOrOverdue, upcoming, needsPractice, understood };
}

export function getTestAccuracySeries(
  tests: TestResult[],
  subjects: Subject[]
): TestAccuracyPoint[] {
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  return [...tests]
    .sort((a, b) => a.testDate.localeCompare(b.testDate))
    .map((t) => {
      const attempted = t.correctCount + t.incorrectCount;
      const accuracyPercent = attempted > 0 ? Math.round((t.correctCount / attempted) * 100) : 0;
      const scorePercent = t.maxScore > 0 ? Math.round((t.score / t.maxScore) * 100) : 0;
      return {
        id: t.id,
        title: t.title,
        date: t.testDate,
        label: formatShortDate(t.testDate),
        scorePercent,
        accuracyPercent,
        score: t.score,
        maxScore: t.maxScore,
        subjectName: t.subjectId ? subjectById.get(t.subjectId)?.name ?? 'General' : 'Full Syllabus',
      };
    });
}
