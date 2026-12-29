import type { Chapter, ChapterStatus, Subject } from '../types';

/** Weighted completion percentage for a single chapter across the 4 study pillars. */
export function getChapterProgress(chapter: Chapter): number {
  const weighted =
    chapter.lectureProgress * 0.3 +
    chapter.notesProgress * 0.2 +
    chapter.practiceProgress * 0.3 +
    chapter.revisionProgress * 0.2;
  return Math.round(Math.max(0, Math.min(100, weighted)));
}

/** Suggests an accurate status from the 4 pillar sliders when a student updates progress. */
export function inferChapterStatus(chapter: Pick<
  Chapter,
  'lectureProgress' | 'notesProgress' | 'practiceProgress' | 'revisionProgress'
>): ChapterStatus {
  const { lectureProgress, notesProgress, practiceProgress, revisionProgress } = chapter;
  if (lectureProgress >= 100 && notesProgress >= 100 && practiceProgress >= 100 && revisionProgress >= 100) {
    return 'completed';
  }
  if (lectureProgress >= 100 && notesProgress >= 80 && practiceProgress >= 80 && revisionProgress < 100) {
    return 'revision_due';
  }
  if (lectureProgress >= 80 && practiceProgress < 80) {
    return 'practice_pending';
  }
  if (lectureProgress > 0 || notesProgress > 0 || practiceProgress > 0 || revisionProgress > 0) {
    return 'learning';
  }
  return 'not_started';
}

export interface SubjectProgressSummary {
  subject: Subject;
  chapterCount: number;
  completedCount: number;
  learningCount: number;
  practicePendingCount: number;
  revisionDueCount: number;
  notStartedCount: number;
  overallProgress: number;
}

export function getSubjectProgressSummaries(
  subjects: Subject[],
  chapters: Chapter[]
): SubjectProgressSummary[] {
  return subjects.map((subject) => {
    const subjectChapters = chapters.filter((c) => c.subjectId === subject.id);
    const chapterCount = subjectChapters.length;
    const completedCount = subjectChapters.filter((c) => c.status === 'completed').length;
    const learningCount = subjectChapters.filter((c) => c.status === 'learning').length;
    const practicePendingCount = subjectChapters.filter((c) => c.status === 'practice_pending').length;
    const revisionDueCount = subjectChapters.filter((c) => c.status === 'revision_due').length;
    const notStartedCount = subjectChapters.filter((c) => c.status === 'not_started').length;

    const overallProgress =
      chapterCount === 0
        ? 0
        : Math.round(
            subjectChapters.reduce((sum, ch) => sum + getChapterProgress(ch), 0) / chapterCount
          );

    return {
      subject,
      chapterCount,
      completedCount,
      learningCount,
      practicePendingCount,
      revisionDueCount,
      notStartedCount,
      overallProgress,
    };
  });
}

export function getOverallSyllabusProgress(chapters: Chapter[]): number {
  if (chapters.length === 0) return 0;
  return Math.round(
    chapters.reduce((sum, ch) => sum + getChapterProgress(ch), 0) / chapters.length
  );
}

/** Check whether all prerequisites of a chapter are sufficiently covered (completed or revision due). */
export function checkPrerequisites(
  chapter: Chapter | undefined,
  allChapters: Chapter[]
): { ready: boolean; missingTitles: string[] } {
  if (!chapter || chapter.prerequisiteChapterIds.length === 0) {
    return { ready: true, missingTitles: [] };
  }
  const byId = new Map(allChapters.map((c) => [c.id, c]));
  const missingTitles: string[] = [];

  for (const prereqId of chapter.prerequisiteChapterIds) {
    const prereq = byId.get(prereqId);
    if (!prereq) continue;
    const ready = prereq.status === 'completed' || prereq.status === 'revision_due' || getChapterProgress(prereq) >= 75;
    if (!ready) {
      missingTitles.push(prereq.title);
    }
  }

  return { ready: missingTitles.length === 0, missingTitles };
}
