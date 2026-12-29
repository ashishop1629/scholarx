import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { fbDb } from './firebase';
import type {
  Announcement,
  Chapter,
  FocusSession,
  Profile,
  RevisionTask,
  ScholarXDataSnapshot,
  StudyActivity,
  StudyTask,
  Subject,
  TestResult,
  Topic,
  UserPreferences,
} from './shared/types';
import { generateId } from './shared/validation';

export function makeDefaultProfile(uid: string, email: string, fullName: string): Profile {
  const now = new Date().toISOString();
  return {
    id: uid,
    fullName: (fullName.trim() || email.split('@')[0] || 'Student').slice(0, 120),
    email: email.slice(0, 320),
    avatarUrl: null,
    educationBoard: 'CBSE',
    classLevel: 'Class 12',
    examGoal: 'Boards + JEE',
    dailyAvailableMinutes: 240,
    preferredStudyWindow: '06:00-09:00, 17:00-21:00',
    createdAt: now,
    updatedAt: now,
  };
}

export function makeDefaultPreferences(userId: string): UserPreferences {
  return {
    userId,
    theme: 'system',
    backlogRecoveryPaused: false,
    backlogDailyCapMinutes: 120,
    defaultFocusMinutes: 45,
    weeklyTargetDays: 5,
    notifyTaskReminders: true,
    notifyRevisionDue: true,
    notifyWeeklySummary: true,
    updatedAt: new Date().toISOString(),
  };
}

export async function ensureUserDocs(uid: string, email: string, fullName: string): Promise<void> {
  const pRef = doc(fbDb, 'users', uid);
  const prefRef = doc(fbDb, 'user_preferences', uid);
  const [pSnap, prefSnap] = await Promise.all([getDoc(pRef), getDoc(prefRef)]);
  if (!pSnap.exists()) {
    await setDoc(pRef, makeDefaultProfile(uid, email, fullName));
  }
  if (!prefSnap.exists()) {
    await setDoc(prefRef, makeDefaultPreferences(uid));
  }
}

export async function loadAllUserData(
  uid: string,
  email: string,
  fullName: string
): Promise<{ snapshot: ScholarXDataSnapshot; announcements: Announcement[] }> {
  const [pSnap, prefSnap, subjSnap, chapSnap, topicSnap, taskSnap, sessSnap, revSnap, actSnap, testSnap] =
    await Promise.all([
      getDoc(doc(fbDb, 'users', uid)),
      getDoc(doc(fbDb, 'user_preferences', uid)),
      getDocs(collection(fbDb, 'users', uid, 'subjects')),
      getDocs(collection(fbDb, 'users', uid, 'chapters')),
      getDocs(collection(fbDb, 'users', uid, 'topics')),
      getDocs(collection(fbDb, 'users', uid, 'study_tasks')),
      getDocs(collection(fbDb, 'users', uid, 'focus_sessions')),
      getDocs(collection(fbDb, 'users', uid, 'revision_tasks')),
      getDocs(collection(fbDb, 'users', uid, 'study_activity')),
      getDocs(collection(fbDb, 'users', uid, 'test_results')),
    ]);

  let profile = pSnap.exists() ? (pSnap.data() as Profile) : null;
  let preferences = prefSnap.exists() ? (prefSnap.data() as UserPreferences) : null;
  if (!profile) {
    profile = makeDefaultProfile(uid, email, fullName);
    await setDoc(doc(fbDb, 'users', uid), profile);
  }
  if (!preferences) {
    preferences = makeDefaultPreferences(uid);
    await setDoc(doc(fbDb, 'user_preferences', uid), preferences);
  }

  let announcements: Announcement[] = [];
  try {
    const q = query(collection(fbDb, 'announcements'), where('active', '==', true));
    const annSnap = await getDocs(q);
    announcements = annSnap.docs
      .map((d) => d.data() as Announcement)
      .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
  } catch {
    announcements = [];
  }

  return {
    snapshot: {
      profile,
      preferences,
      subjects: subjSnap.docs.map((d) => d.data() as Subject).sort((a, b) => a.sortOrder - b.sortOrder),
      chapters: chapSnap.docs.map((d) => d.data() as Chapter).sort((a, b) => a.sortOrder - b.sortOrder),
      topics: topicSnap.docs.map((d) => d.data() as Topic),
      tasks: taskSnap.docs
        .map((d) => d.data() as StudyTask)
        .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate) || a.createdAt.localeCompare(b.createdAt)),
      focusSessions: sessSnap.docs
        .map((d) => d.data() as FocusSession)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
      revisions: revSnap.docs.map((d) => d.data() as RevisionTask).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
      activity: actSnap.docs
        .map((d) => d.data() as StudyActivity)
        .sort((a, b) => b.activityDate.localeCompare(a.activityDate)),
      testResults: testSnap.docs
        .map((d) => d.data() as TestResult)
        .sort((a, b) => b.testDate.localeCompare(a.testDate)),
    },
    announcements,
  };
}

export async function saveProfileDoc(profile: Profile): Promise<Profile> {
  const updated: Profile = {
    ...profile,
    avatarUrl: profile.avatarUrl || null,
    updatedAt: new Date().toISOString(),
  };
  await setDoc(doc(fbDb, 'users', profile.id), updated);
  return updated;
}

export async function savePrefsDoc(prefs: UserPreferences): Promise<UserPreferences> {
  const updated: UserPreferences = { ...prefs, updatedAt: new Date().toISOString() };
  await setDoc(doc(fbDb, 'user_preferences', prefs.userId), updated);
  return updated;
}

export async function createSubjectDoc(
  userId: string,
  name: string,
  code: string,
  color: string,
  sortOrder: number
): Promise<Subject> {
  const now = new Date().toISOString();
  const subject: Subject = {
    id: generateId(),
    userId,
    name: name.trim().slice(0, 80),
    code: (code.trim() || name.trim().slice(0, 3)).toUpperCase().slice(0, 16),
    color,
    sortOrder: Math.min(1000, Math.max(0, Math.round(sortOrder))),
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(doc(fbDb, 'users', userId, 'subjects', subject.id), subject);
  return subject;
}

export async function createChapterDoc(
  userId: string,
  data: Omit<Chapter, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<Chapter> {
  const now = new Date().toISOString();
  const chapter: Chapter = {
    ...data,
    id: generateId(),
    userId,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(doc(fbDb, 'users', userId, 'chapters', chapter.id), chapter);
  return chapter;
}

export async function updateChapterDoc(chapter: Chapter): Promise<Chapter> {
  const updated: Chapter = { ...chapter, updatedAt: new Date().toISOString() };
  await setDoc(doc(fbDb, 'users', chapter.userId, 'chapters', chapter.id), updated);
  return updated;
}

export async function deleteSubjectDoc(userId: string, subjectId: string): Promise<void> {
  const batch = writeBatch(fbDb);
  const chapSnap = await getDocs(collection(fbDb, 'users', userId, 'chapters'));
  const deletedChaps = new Set<string>();
  for (const d of chapSnap.docs) {
    const c = d.data() as Chapter;
    if (c.subjectId === subjectId) {
      deletedChaps.add(c.id);
      batch.delete(d.ref);
    }
  }
  const taskSnap = await getDocs(collection(fbDb, 'users', userId, 'study_tasks'));
  for (const d of taskSnap.docs) {
    const t = d.data() as StudyTask;
    if (t.subjectId === subjectId || (t.chapterId && deletedChaps.has(t.chapterId))) {
      batch.set(d.ref, {
        ...t,
        subjectId: t.subjectId === subjectId ? null : t.subjectId,
        chapterId: t.chapterId && deletedChaps.has(t.chapterId) ? null : t.chapterId,
        updatedAt: new Date().toISOString(),
      });
    }
  }
  if (deletedChaps.size > 0) {
    const [topicSnap, revSnap] = await Promise.all([
      getDocs(collection(fbDb, 'users', userId, 'topics')),
      getDocs(collection(fbDb, 'users', userId, 'revision_tasks')),
    ]);
    for (const d of topicSnap.docs) {
      if (deletedChaps.has((d.data() as Topic).chapterId)) batch.delete(d.ref);
    }
    for (const d of revSnap.docs) {
      if (deletedChaps.has((d.data() as RevisionTask).chapterId)) batch.delete(d.ref);
    }
  }
  batch.delete(doc(fbDb, 'users', userId, 'subjects', subjectId));
  await batch.commit();
}

export async function createTaskDoc(
  userId: string,
  data: Omit<StudyTask, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<StudyTask> {
  const now = new Date().toISOString();
  const task: StudyTask = {
    ...data,
    id: generateId(),
    userId,
    durationMinutes: Math.max(10, Math.min(480, Math.round(data.durationMinutes))),
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(doc(fbDb, 'users', userId, 'study_tasks', task.id), task);
  return task;
}

export async function updateTaskDoc(task: StudyTask): Promise<StudyTask> {
  const updated: StudyTask = { ...task, updatedAt: new Date().toISOString() };
  await setDoc(doc(fbDb, 'users', task.userId, 'study_tasks', task.id), updated);
  return updated;
}

export async function deleteTaskDoc(userId: string, taskId: string): Promise<void> {
  await deleteDoc(doc(fbDb, 'users', userId, 'study_tasks', taskId));
}

export async function createFocusSessionDoc(
  userId: string,
  data: Omit<FocusSession, 'id' | 'userId' | 'createdAt'>
): Promise<FocusSession> {
  const session: FocusSession = {
    ...data,
    id: generateId(),
    userId,
    plannedMinutes: Math.max(0, Math.min(480, Math.round(data.plannedMinutes))),
    actualSeconds: Math.max(0, Math.min(86400, Math.round(data.actualSeconds))),
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(fbDb, 'users', userId, 'focus_sessions', session.id), session);
  return session;
}

export async function updateFocusSessionDoc(session: FocusSession): Promise<FocusSession> {
  const safe: FocusSession = {
    ...session,
    actualSeconds: Math.max(0, Math.min(86400, Math.round(session.actualSeconds))),
  };
  await setDoc(doc(fbDb, 'users', session.userId, 'focus_sessions', session.id), safe);
  return safe;
}

export async function recordActivityDeltaDoc(
  userId: string,
  dateKey: string,
  delta: {
    focusedSeconds?: number;
    tasksCompleted?: number;
    sessionsCompleted?: number;
    revisionsCompleted?: number;
    backlogRecovered?: number;
  }
): Promise<void> {
  const ref = doc(fbDb, 'users', userId, 'study_activity', dateKey);
  await runTransaction(fbDb, async (tx) => {
    const snap = await tx.get(ref);
    const existing = snap.exists() ? (snap.data() as StudyActivity) : null;
    const next: StudyActivity = {
      id: dateKey,
      userId,
      activityDate: dateKey,
      focusedSeconds: Math.min(86400, Math.max(0, Math.round((existing?.focusedSeconds ?? 0) + (delta.focusedSeconds ?? 0)))),
      tasksCompleted: Math.min(500, Math.max(0, Math.round((existing?.tasksCompleted ?? 0) + (delta.tasksCompleted ?? 0)))),
      sessionsCompleted: Math.min(500, Math.max(0, Math.round((existing?.sessionsCompleted ?? 0) + (delta.sessionsCompleted ?? 0)))),
      revisionsCompleted: Math.min(500, Math.max(0, Math.round((existing?.revisionsCompleted ?? 0) + (delta.revisionsCompleted ?? 0)))),
      backlogRecovered: Math.min(500, Math.max(0, Math.round((existing?.backlogRecovered ?? 0) + (delta.backlogRecovered ?? 0)))),
      updatedAt: new Date().toISOString(),
    };
    tx.set(ref, next);
  });
}
