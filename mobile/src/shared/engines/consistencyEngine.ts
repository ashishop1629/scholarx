import { addDays, formatWeekdayShort, getLastNDays, todayKey } from '../dateUtils';
import type { StudyActivity } from '../types';

export interface CalendarDayCell {
  date: string;
  focusedSeconds: number;
  tasksCompleted: number;
  sessionsCompleted: number;
  revisionsCompleted: number;
  level: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
}

export interface ConsistencySummary {
  totalActiveDays: number;
  activeDaysLast7: number;
  activeDaysLast30: number;
  weeklyTargetDays: number;
  weeklyTargetProgressPercent: number;
  currentRhythmLabel: string;
  encouragingMessage: string;
  calendar84Days: CalendarDayCell[];
  weeklySeries: Array<{
    date: string;
    day: string;
    hours: number;
    minutes: number;
    tasks: number;
    sessions: number;
  }>;
  totalFocusedSeconds: number;
  totalTasksCompleted: number;
  totalSessionsCompleted: number;
}

function getIntensityLevel(focusedSeconds: number, tasksCompleted: number): 0 | 1 | 2 | 3 | 4 {
  const minutes = focusedSeconds / 60;
  const activeScore = minutes + tasksCompleted * 20;
  if (activeScore <= 0) return 0;
  if (activeScore < 30) return 1;
  if (activeScore < 90) return 2;
  if (activeScore < 180) return 3;
  return 4;
}

/**
 * Gentle Consistency Engine — celebrates active days and progress without punishing breaks or resetting history.
 */
export function buildConsistencySummary(
  activity: StudyActivity[],
  weeklyTargetDays = 5,
  today: string = todayKey()
): ConsistencySummary {
  const byDate = new Map(activity.map((a) => [a.activityDate, a]));

  const isActive = (a: StudyActivity | undefined): boolean =>
    Boolean(a && (a.focusedSeconds > 0 || a.tasksCompleted > 0 || a.sessionsCompleted > 0 || a.revisionsCompleted > 0));

  const totalActiveDays = activity.filter(isActive).length;
  const last7Keys = getLastNDays(7, today);
  const last30Keys = getLastNDays(30, today);
  const last84Keys = getLastNDays(84, today);

  const activeDaysLast7 = last7Keys.filter((d) => isActive(byDate.get(d))).length;
  const activeDaysLast30 = last30Keys.filter((d) => isActive(byDate.get(d))).length;
  const safeTarget = Math.max(1, Math.min(7, weeklyTargetDays));
  const weeklyTargetProgressPercent = Math.min(100, Math.round((activeDaysLast7 / safeTarget) * 100));

  const calendar84Days: CalendarDayCell[] = last84Keys.map((date) => {
    const rec = byDate.get(date);
    const focusedSeconds = rec?.focusedSeconds ?? 0;
    const tasksCompleted = rec?.tasksCompleted ?? 0;
    return {
      date,
      focusedSeconds,
      tasksCompleted,
      sessionsCompleted: rec?.sessionsCompleted ?? 0,
      revisionsCompleted: rec?.revisionsCompleted ?? 0,
      level: getIntensityLevel(focusedSeconds, tasksCompleted),
      isToday: date === today,
    };
  });

  const weeklySeries = last7Keys.map((date) => {
    const rec = byDate.get(date);
    const focusedSeconds = rec?.focusedSeconds ?? 0;
    const minutes = Math.round(focusedSeconds / 60);
    return {
      date,
      day: formatWeekdayShort(date),
      hours: Number((focusedSeconds / 3600).toFixed(2)),
      minutes,
      tasks: rec?.tasksCompleted ?? 0,
      sessions: rec?.sessionsCompleted ?? 0,
    };
  });

  const totalFocusedSeconds = activity.reduce((sum, a) => sum + a.focusedSeconds, 0);
  const totalTasksCompleted = activity.reduce((sum, a) => sum + a.tasksCompleted, 0);
  const totalSessionsCompleted = activity.reduce((sum, a) => sum + a.sessionsCompleted, 0);

  let currentRhythmLabel = 'Ready to begin';
  let encouragingMessage = 'Even one calm 25-minute session today starts building momentum.';

  if (activeDaysLast7 >= safeTarget) {
    currentRhythmLabel = 'Steady rhythm';
    encouragingMessage = `You showed up on ${activeDaysLast7} of the last 7 days — right on your sustainable pace.`;
  } else if (activeDaysLast7 >= 3) {
    currentRhythmLabel = 'Building momentum';
    encouragingMessage = `Great progress: ${activeDaysLast7} active days this week. Keep it manageable and consistent.`;
  } else if (activeDaysLast7 >= 1) {
    currentRhythmLabel = 'Gentle return';
    encouragingMessage = 'Every study day counts. Returning calmly beats trying to catch up all at once.';
  } else if (totalActiveDays > 0) {
    currentRhythmLabel = 'Resting — history preserved';
    const yesterday = addDays(today, -1);
    const lastActive = [...activity].filter(isActive).sort((a, b) => b.activityDate.localeCompare(a.activityDate))[0];
    encouragingMessage =
      lastActive && lastActive.activityDate < yesterday
        ? `Welcome back. Your ${totalActiveDays} previous active study days are safe — start with one small task today.`
        : 'Welcome back. Pick one achievable task to step back into your rhythm.';
  }

  return {
    totalActiveDays,
    activeDaysLast7,
    activeDaysLast30,
    weeklyTargetDays: safeTarget,
    weeklyTargetProgressPercent,
    currentRhythmLabel,
    encouragingMessage,
    calendar84Days,
    weeklySeries,
    totalFocusedSeconds,
    totalTasksCompleted,
    totalSessionsCompleted,
  };
}
