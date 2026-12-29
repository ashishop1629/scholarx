import { todayKey } from '../dateUtils';
import type {
  Chapter,
  RecommendationItem,
  RevisionTask,
  StudyTask,
  Subject,
} from '../types';
import { checkPrerequisites, getChapterProgress } from './syllabusEngine';

export interface RecommendationInput {
  tasks: StudyTask[];
  subjects: Subject[];
  chapters: Chapter[];
  revisions: RevisionTask[];
  availableMinutes: number;
  today?: string;
}

/**
 * Powers the Dashboard "What should I study next?" section.
 * Recommends up to 4 realistic options ranked by urgency, priority, prerequisites, and available time.
 */
export function getStudyRecommendations(input: RecommendationInput): RecommendationItem[] {
  const today = input.today ?? todayKey();
  const subjectById = new Map(input.subjects.map((s) => [s.id, s]));
  const chapterById = new Map(input.chapters.map((c) => [c.id, c]));
  const candidates: RecommendationItem[] = [];

  // 1. Active & due tasks
  for (const task of input.tasks) {
    if (task.status === 'completed') continue;
    const subj = task.subjectId ? subjectById.get(task.subjectId) : undefined;
    const chapter = task.chapterId ? chapterById.get(task.chapterId) : undefined;
    const prereq = checkPrerequisites(chapter, input.chapters);

    let score = 0;
    const reasons: string[] = [];

    if (task.status === 'in_progress') {
      score += 48;
      reasons.push('Already in progress');
    } else if (task.scheduledDate === today) {
      score += 36;
      reasons.push('Planned for today');
    } else if (task.inBacklog || task.status === 'missed' || task.scheduledDate < today) {
      score += 30;
      reasons.push('Backlog recovery');
    } else {
      continue;
    }

    if (task.priority === 'high') {
      score += 24;
      reasons.push('High priority');
    } else if (task.priority === 'medium') {
      score += 12;
    }

    if (prereq.ready) {
      score += 16;
    } else {
      score -= 22;
      reasons.push(`Needs ${prereq.missingTitles[0]} first`);
    }

    if (task.durationMinutes <= input.availableMinutes) {
      score += 15;
      reasons.push(`Fits your ${input.availableMinutes}m window`);
    } else {
      score -= 10;
      reasons.push(`Longer task (${task.durationMinutes}m) — split if needed`);
    }

    candidates.push({
      id: `task:${task.id}`,
      source: 'task',
      title: task.title,
      subtitle: chapter ? `${subj?.name ?? 'General'} · ${chapter.title}` : subj?.name ?? 'General Study',
      subjectId: task.subjectId,
      subjectName: subj?.name ?? 'General',
      subjectColor: subj?.color ?? '#4a7be0',
      chapterId: task.chapterId,
      taskId: task.id,
      revisionId: null,
      estimatedMinutes: task.durationMinutes,
      priority: task.priority,
      reasons,
      score,
      prerequisitesReady: prereq.ready,
    });
  }

  // 2. Due revisions
  for (const rev of input.revisions) {
    if (rev.status === 'completed' || rev.dueDate > today) continue;
    const chapter = chapterById.get(rev.chapterId);
    const subj = (rev.subjectId ? subjectById.get(rev.subjectId) : undefined) ??
      (chapter ? subjectById.get(chapter.subjectId) : undefined);

    const overdue = rev.dueDate < today;
    candidates.push({
      id: `revision:${rev.id}`,
      source: 'revision',
      title: `Revise: ${chapter?.title ?? 'Chapter'}`,
      subtitle: `${subj?.name ?? 'General'} · Round ${rev.revisionRound} revision`,
      subjectId: subj?.id ?? null,
      subjectName: subj?.name ?? 'General',
      subjectColor: subj?.color ?? '#2c8a68',
      chapterId: rev.chapterId,
      taskId: null,
      revisionId: rev.id,
      estimatedMinutes: 30,
      priority: overdue ? 'high' : 'medium',
      reasons: [
        overdue ? 'Overdue revision — protects memory' : 'Revision due today',
        'Compact 30m session',
      ],
      score: overdue ? 68 : 54,
      prerequisitesReady: true,
    });
  }

  // 3. If no tasks/revisions yet, recommend starting the highest-priority ready chapter
  if (candidates.length === 0) {
    const readyChapters = input.chapters
      .filter((ch) => ch.status !== 'completed')
      .map((ch) => {
        const prereq = checkPrerequisites(ch, input.chapters);
        const subj = subjectById.get(ch.subjectId);
        const progress = getChapterProgress(ch);
        const score =
          (ch.priority === 'high' ? 30 : ch.priority === 'medium' ? 18 : 8) +
          (prereq.ready ? 20 : -20) +
          (ch.status === 'learning' ? 15 : ch.status === 'practice_pending' ? 12 : 5);
        return { ch, subj, prereq, progress, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);

    for (const entry of readyChapters) {
      candidates.push({
        id: `chapter:${entry.ch.id}`,
        source: 'chapter',
        title: entry.ch.title,
        subtitle: `${entry.subj?.name ?? 'Subject'} · ${entry.progress}% complete`,
        subjectId: entry.ch.subjectId,
        subjectName: entry.subj?.name ?? 'Subject',
        subjectColor: entry.subj?.color ?? '#4a7be0',
        chapterId: entry.ch.id,
        taskId: null,
        revisionId: null,
        estimatedMinutes: 45,
        priority: entry.ch.priority,
        reasons: [
          entry.ch.status === 'practice_pending'
            ? 'Lectures covered — practice questions next'
            : entry.ch.status === 'learning'
              ? 'Continue where you left off'
              : 'Ready to start',
          entry.prereq.ready ? 'Prerequisites satisfied' : `Review ${entry.prereq.missingTitles[0]} first`,
        ],
        score: entry.score,
        prerequisitesReady: entry.prereq.ready,
      });
    }
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, 4);
}
