import { addDays, diffDays, todayKey } from '../dateUtils';
import type {
  Chapter,
  PriorityLevel,
  RecoveryPlanItem,
  RecoveryPlanSummary,
  StudyTask,
  Subject,
} from '../types';
import { checkPrerequisites } from './syllabusEngine';

const PRIORITY_WEIGHT: Record<PriorityLevel, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

const MAX_SESSION_CHUNK_MINUTES = 60;

export interface BacklogInput {
  tasks: StudyTask[];
  subjects: Subject[];
  chapters: Chapter[];
  dailyAvailableMinutes: number;
  backlogDailyCapMinutes: number;
  isPaused: boolean;
  today?: string;
}

/** Identifies tasks that belong in the Backlog Recovery Centre. */
export function getBacklogTasks(tasks: StudyTask[], today: string = todayKey()): StudyTask[] {
  return tasks.filter((task) => {
    if (task.status === 'completed') return false;
    if (task.status === 'missed' || task.inBacklog) return true;
    // Past-due pending or rescheduled tasks automatically surface in backlog without deleting them.
    return task.scheduledDate < today && (task.status === 'pending' || task.status === 'rescheduled');
  });
}

/**
 * ScholarX Backlog Recovery Engine (Signature USP)
 *
 * Principles:
 * 1. Never overload a student's daily schedule — respects daily available time AND backlog cap.
 * 2. Prioritize prerequisite-ready, high-priority, high-exam-weightage, older pending items.
 * 3. Split large sessions (> 60m) into manageable 45–60m chunks.
 * 4. Spread overflow calmly across upcoming days with gentle pacing.
 * 5. Never punish missed days; preserve progress history.
 */
export function buildRecoveryPlan(input: BacklogInput): RecoveryPlanSummary {
  const today = input.today ?? todayKey();
  const subjectById = new Map(input.subjects.map((s) => [s.id, s]));
  const chapterById = new Map(input.chapters.map((c) => [c.id, c]));

  const backlogTasks = getBacklogTasks(input.tasks, today);
  const recoveredCount = input.tasks.filter((t) => t.backlogRecovered && t.status === 'completed').length;

  // Already-planned active tasks for today (excluding backlog items we're allocating now)
  const backlogIds = new Set(backlogTasks.map((t) => t.id));
  const plannedTodayMinutes = input.tasks
    .filter(
      (t) =>
        t.scheduledDate === today &&
        t.status !== 'completed' &&
        t.status !== 'missed' &&
        !backlogIds.has(t.id)
    )
    .reduce((sum, t) => sum + t.durationMinutes, 0);

  const availableTodayMinutes = Math.max(30, input.dailyAvailableMinutes);
  const remainingDailyCapacityMinutes = Math.max(0, availableTodayMinutes - plannedTodayMinutes);
  const backlogBudgetMinutes = Math.min(
    Math.max(30, input.backlogDailyCapMinutes),
    remainingDailyCapacityMinutes > 0 ? remainingDailyCapacityMinutes : Math.min(60, input.backlogDailyCapMinutes)
  );

  // Subject breakdown
  const subjectBuckets = new Map<
    string,
    { subjectId: string; subjectName: string; color: string; taskCount: number; totalMinutes: number; highPriorityCount: number }
  >();

  for (const task of backlogTasks) {
    const subj = task.subjectId ? subjectById.get(task.subjectId) : undefined;
    const key = subj?.id ?? 'unassigned';
    const existing = subjectBuckets.get(key) ?? {
      subjectId: key,
      subjectName: subj?.name ?? 'General',
      color: subj?.color ?? '#6e7d98',
      taskCount: 0,
      totalMinutes: 0,
      highPriorityCount: 0,
    };
    existing.taskCount += 1;
    existing.totalMinutes += task.durationMinutes;
    if (task.priority === 'high') existing.highPriorityCount += 1;
    subjectBuckets.set(key, existing);
  }

  // Score every backlog task
  const scoredTasks = backlogTasks
    .map((task) => {
      const subj = task.subjectId ? subjectById.get(task.subjectId) : undefined;
      const chapter = task.chapterId ? chapterById.get(task.chapterId) : undefined;
      const prereq = checkPrerequisites(chapter, input.chapters);
      const daysOverdue = Math.max(0, diffDays(task.originalDate, today));
      const examWeightage: PriorityLevel = chapter?.examWeightage ?? task.priority;

      let score = 0;
      score += PRIORITY_WEIGHT[task.priority] * 28;
      score += PRIORITY_WEIGHT[examWeightage] * 18;
      score += Math.min(daysOverdue, 14) * 2.5;
      score += prereq.ready ? 25 : -18;
      if (task.taskType === 'lecture') score += 8; // Unblocks practice & notes
      if (task.taskType === 'revision') score += 6; // Protects retention
      if (task.durationMinutes <= 45) score += 6; // Quick wins build momentum

      const reasons: string[] = [];
      if (!prereq.ready) {
        reasons.push(`Prerequisite pending: ${prereq.missingTitles[0]}`);
      } else if (task.priority === 'high') {
        reasons.push('High priority');
      }
      if (examWeightage === 'high') {
        reasons.push('High exam weightage');
      }
      if (daysOverdue >= 3) {
        reasons.push(`Pending ${daysOverdue}d`);
      }
      if (reasons.length === 0) {
        reasons.push('Fits cleanly in a manageable recovery block');
      }

      return {
        task,
        subj,
        chapter,
        prereq,
        examWeightage,
        score: Math.round(score),
        reason: reasons.join(' · '),
      };
    })
    .sort((a, b) => b.score - a.score);

  // Allocate tasks gently across days without exceeding daily budget
  const items: RecoveryPlanItem[] = [];
  if (!input.isPaused && scoredTasks.length > 0) {
    let dayOffset = 0;
    let remainingInCurrentDay = backlogBudgetMinutes;
    const perFutureDayCap = Math.max(45, Math.min(input.backlogDailyCapMinutes, input.dailyAvailableMinutes * 0.55));

    for (const entry of scoredTasks) {
      let remainingMinutes = entry.task.durationMinutes;
      const needsSplit = remainingMinutes > MAX_SESSION_CHUNK_MINUTES;
      const totalParts = needsSplit ? Math.ceil(remainingMinutes / 45) : 1;
      let partIdx = 1;

      while (remainingMinutes > 0) {
        const chunkTarget = needsSplit
          ? Math.min(remainingMinutes, partIdx === totalParts ? remainingMinutes : 45)
          : remainingMinutes;

        // Move to next day if today's calm cap is full and the chunk won't fit nicely
        if (remainingInCurrentDay < Math.min(chunkTarget, 30)) {
          dayOffset += 1;
          remainingInCurrentDay = perFutureDayCap;
        }

        const allocated = Math.min(chunkTarget, Math.max(25, remainingInCurrentDay));
        const actualAlloc = remainingMinutes <= allocated + 10 ? remainingMinutes : allocated;
        remainingMinutes -= actualAlloc;
        remainingInCurrentDay -= actualAlloc;

        items.push({
          taskId: entry.task.id,
          title: entry.task.title,
          subjectId: entry.task.subjectId,
          subjectName: entry.subj?.name ?? 'General',
          subjectColor: entry.subj?.color ?? '#6e7d98',
          chapterId: entry.task.chapterId,
          chapterTitle: entry.chapter?.title ?? null,
          taskType: entry.task.taskType,
          priority: entry.task.priority,
          examWeightage: entry.examWeightage,
          suggestedMinutes: Math.round(actualAlloc),
          originalMinutes: entry.task.durationMinutes,
          isSplitSession: needsSplit,
          sessionPartLabel: needsSplit ? `Part ${partIdx} of ${totalParts}` : null,
          suggestedDate: addDays(today, dayOffset),
          reason: needsSplit
            ? `Split into manageable blocks · ${entry.reason}`
            : entry.reason,
          prerequisitesReady: entry.prereq.ready,
          missingPrerequisiteTitles: entry.prereq.missingTitles,
          score: entry.score,
        });

        partIdx += 1;
        if (partIdx > 10) break; // safety guard
      }
    }
  }

  const totalBacklogMinutes = backlogTasks.reduce((sum, t) => sum + t.durationMinutes, 0);
  const scheduledMinutes = items.reduce((sum, i) => sum + i.suggestedMinutes, 0);
  const maxDayOffset = items.reduce((max, item) => Math.max(max, diffDays(today, item.suggestedDate)), 0);
  const estimatedDaysToRecover =
    backlogTasks.length === 0 ? 0 : Math.max(1, maxDayOffset + 1);

  // Supportive next actions
  const nextActions: string[] = [];
  if (input.isPaused) {
    nextActions.push('Backlog recovery is paused. Focus on today’s core routine and resume whenever you feel ready.');
  } else if (backlogTasks.length === 0) {
    nextActions.push('You have zero pending backlog tasks. Keep protecting your steady weekly rhythm.');
  } else {
    const blocked = scoredTasks.find((s) => !s.prereq.ready);
    const firstItem = items[0];
    if (firstItem) {
      nextActions.push(
        `Start with "${firstItem.title}" (${firstItem.suggestedMinutes}m) — it fits within your calm daily recovery budget.`
      );
    }
    if (blocked) {
      nextActions.push(
        `Complete "${blocked.prereq.missingTitles[0]}" before tackling "${blocked.task.title}".`
      );
    }
    if (totalBacklogMinutes > backlogBudgetMinutes * 2) {
      nextActions.push(
        `Spread across ~${estimatedDaysToRecover} days at a realistic pace instead of cramming everything today.`
      );
    }
  }

  return {
    totalBacklogTasks: backlogTasks.length,
    totalBacklogMinutes,
    highPriorityCount: backlogTasks.filter((t) => t.priority === 'high').length,
    recoveredCount,
    plannedTodayMinutes,
    availableTodayMinutes,
    backlogBudgetMinutes: Math.round(backlogBudgetMinutes),
    remainingDailyCapacityMinutes,
    scheduledMinutes,
    estimatedDaysToRecover,
    isPaused: input.isPaused,
    items,
    bySubject: Array.from(subjectBuckets.values()).sort((a, b) => b.totalMinutes - a.totalMinutes),
    nextActions,
  };
}
