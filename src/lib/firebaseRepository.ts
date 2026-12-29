import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updatePassword as fbUpdatePassword,
  updateProfile as fbUpdateProfile,
  type User,
} from 'firebase/auth';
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
import { ADMIN_EMAIL } from '../shared/constants';
import type { AdminService, AuthService, ScholarXRepository } from '../shared/repository';
import type {
  Announcement,
  AppConfig,
  AuthUser,
  Chapter,
  FocusSession,
  Profile,
  RevisionTask,
  ScholarXDataSnapshot,
  StudentAdminSummary,
  StudyActivity,
  StudyTask,
  Subject,
  TestResult,
  Topic,
  UserPreferences,
} from '../shared/types';
import { todayKey } from '../shared/dateUtils';
import { getBacklogTasks } from '../shared/engines/backlogEngine';
import { generateId } from '../shared/validation';
import {
  OperationType,
  firebaseAuth,
  firebaseDb,
  handleFirestoreError,
} from './firebase';

function mapAuthUser(user: User): AuthUser {
  const isGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  const email = user.email ?? '';
  const emailVerified = Boolean(user.emailVerified);
  return {
    id: user.uid,
    email,
    fullName: user.displayName || email.split('@')[0] || 'Student',
    provider: isGoogle ? 'google' : 'email',
    emailVerified,
    isAdmin: emailVerified && email.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  };
}

function defaultProfile(user: AuthUser): Profile {
  const now = new Date().toISOString();
  return {
    id: user.id,
    fullName: user.fullName.slice(0, 120),
    email: user.email.slice(0, 320),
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

function defaultPreferences(userId: string): UserPreferences {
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

async function ensureUserDocuments(user: AuthUser): Promise<void> {
  const profileRef = doc(firebaseDb, 'users', user.id);
  const prefsRef = doc(firebaseDb, 'user_preferences', user.id);

  try {
    const [pSnap, prefSnap] = await Promise.all([getDoc(profileRef), getDoc(prefsRef)]);
    if (!pSnap.exists()) {
      await setDoc(profileRef, defaultProfile(user));
    }
    if (!prefSnap.exists()) {
      await setDoc(prefsRef, defaultPreferences(user.id));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.id}`);
  }
}

async function deleteSubcollection(userId: string, name: string): Promise<void> {
  const colRef = collection(firebaseDb, 'users', userId, name);
  const snap = await getDocs(colRef);
  if (snap.empty) return;
  const batch = writeBatch(firebaseDb);
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

export const firebaseAuthService: AuthService = {
  mode: 'firebase',

  async getCurrentUser() {
    await firebaseAuth.authStateReady();
    return firebaseAuth.currentUser ? mapAuthUser(firebaseAuth.currentUser) : null;
  },

  onAuthChange(cb) {
    return onAuthStateChanged(firebaseAuth, (user) => {
      cb(user ? mapAuthUser(user) : null);
    });
  },

  async signUp({ fullName, email, password }) {
    const cred = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
    const name = fullName.trim() || email.split('@')[0] || 'Student';
    await fbUpdateProfile(cred.user, { displayName: name });
    const mapped = { ...mapAuthUser(cred.user), fullName: name.slice(0, 120) };
    await ensureUserDocuments(mapped);
    return { user: mapped, needsEmailConfirmation: false };
  },

  async signIn({ email, password }) {
    const cred = await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
    const mapped = mapAuthUser(cred.user);
    await ensureUserDocuments(mapped);
    return mapped;
  },

  async signInWithGoogle() {
    // Normalize 127.0.0.1 -> localhost so Firebase Auth authorized domains match.
    if (window.location.hostname === '127.0.0.1') {
      const next = new URL(window.location.href);
      next.hostname = 'localhost';
      window.location.replace(next.toString());
      return;
    }
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(firebaseAuth, provider);
    await ensureUserDocuments(mapAuthUser(cred.user));
  },

  async sendPasswordReset(email) {
    await sendPasswordResetEmail(firebaseAuth, email.trim());
  },

  async updatePassword(newPassword) {
    if (!firebaseAuth.currentUser) {
      throw new Error('You must be signed in to update your password.');
    }
    await fbUpdatePassword(firebaseAuth.currentUser, newPassword);
  },

  async signOut() {
    await fbSignOut(firebaseAuth);
  },

  async deleteAccount(userId) {
    const user = firebaseAuth.currentUser;
    if (!user || user.uid !== userId) {
      throw new Error('Please sign in again before deleting your account.');
    }
    const subcollections = [
      'subjects',
      'chapters',
      'topics',
      'study_tasks',
      'focus_sessions',
      'revision_tasks',
      'study_activity',
      'test_results',
    ];
    for (const sub of subcollections) {
      await deleteSubcollection(userId, sub);
    }
    await Promise.all([
      deleteDoc(doc(firebaseDb, 'users', userId)),
      deleteDoc(doc(firebaseDb, 'user_preferences', userId)),
    ]);
    await deleteUser(user);
  },
};

export const firebaseRepository: ScholarXRepository = {
  mode: 'firebase',

  async loadAll(userId): Promise<ScholarXDataSnapshot> {
    try {
      const [
        profileSnap,
        prefsSnap,
        subjSnap,
        chapSnap,
        topicSnap,
        taskSnap,
        sessSnap,
        revSnap,
        actSnap,
        testSnap,
      ] = await Promise.all([
        getDoc(doc(firebaseDb, 'users', userId)),
        getDoc(doc(firebaseDb, 'user_preferences', userId)),
        getDocs(collection(firebaseDb, 'users', userId, 'subjects')),
        getDocs(collection(firebaseDb, 'users', userId, 'chapters')),
        getDocs(collection(firebaseDb, 'users', userId, 'topics')),
        getDocs(collection(firebaseDb, 'users', userId, 'study_tasks')),
        getDocs(collection(firebaseDb, 'users', userId, 'focus_sessions')),
        getDocs(collection(firebaseDb, 'users', userId, 'revision_tasks')),
        getDocs(collection(firebaseDb, 'users', userId, 'study_activity')),
        getDocs(collection(firebaseDb, 'users', userId, 'test_results')),
      ]);

      let profile = profileSnap.exists() ? (profileSnap.data() as Profile) : null;
      let preferences = prefsSnap.exists() ? (prefsSnap.data() as UserPreferences) : null;

      if (!profile && firebaseAuth.currentUser) {
        profile = defaultProfile(mapAuthUser(firebaseAuth.currentUser));
        await setDoc(doc(firebaseDb, 'users', userId), profile);
      }
      if (!preferences) {
        preferences = defaultPreferences(userId);
        await setDoc(doc(firebaseDb, 'user_preferences', userId), preferences);
      }

      const subjects = subjSnap.docs
        .map((d) => d.data() as Subject)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));

      const chapters = chapSnap.docs
        .map((d) => d.data() as Chapter)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));

      const topics = topicSnap.docs
        .map((d) => d.data() as Topic)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      const tasks = taskSnap.docs
        .map((d) => d.data() as StudyTask)
        .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate) || a.createdAt.localeCompare(b.createdAt));

      const focusSessions = sessSnap.docs
        .map((d) => d.data() as FocusSession)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt));

      const revisions = revSnap.docs
        .map((d) => d.data() as RevisionTask)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

      const activity = actSnap.docs
        .map((d) => d.data() as StudyActivity)
        .sort((a, b) => b.activityDate.localeCompare(a.activityDate));

      const testResults = testSnap.docs
        .map((d) => d.data() as TestResult)
        .sort((a, b) => b.testDate.localeCompare(a.testDate));

      return {
        profile,
        preferences,
        subjects,
        chapters,
        topics,
        tasks,
        focusSessions,
        revisions,
        activity,
        testResults,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${userId}`);
    }
  },

  async upsertProfile(profile) {
    const path = `users/${profile.id}`;
    try {
      const updated: Profile = {
        ...profile,
        avatarUrl: profile.avatarUrl || null,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(firebaseDb, 'users', profile.id), updated);
      return updated;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async upsertPreferences(prefs) {
    const path = `user_preferences/${prefs.userId}`;
    try {
      const updated: UserPreferences = {
        ...prefs,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(firebaseDb, 'user_preferences', prefs.userId), updated);
      return updated;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async createSubject(userId, input) {
    const id = generateId();
    const path = `users/${userId}/subjects/${id}`;
    try {
      const now = new Date().toISOString();
      const snap = await getDocs(collection(firebaseDb, 'users', userId, 'subjects'));
      const subject: Subject = {
        id,
        userId,
        name: input.name.trim(),
        code: input.code.trim().toUpperCase(),
        color: input.color,
        sortOrder: Math.min(1000, snap.size),
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(doc(firebaseDb, 'users', userId, 'subjects', id), subject);
      return subject;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async updateSubject(subject) {
    const path = `users/${subject.userId}/subjects/${subject.id}`;
    try {
      const updated: Subject = { ...subject, updatedAt: new Date().toISOString() };
      await setDoc(doc(firebaseDb, 'users', subject.userId, 'subjects', subject.id), updated);
      return updated;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async deleteSubject(userId, subjectId) {
    const path = `users/${userId}/subjects/${subjectId}`;
    try {
      const batch = writeBatch(firebaseDb);
      const chapSnap = await getDocs(collection(firebaseDb, 'users', userId, 'chapters'));
      const deletedChapIds = new Set<string>();
      for (const d of chapSnap.docs) {
        const c = d.data() as Chapter;
        if (c.subjectId === subjectId) {
          deletedChapIds.add(c.id);
          batch.delete(d.ref);
        }
      }
      const taskSnap = await getDocs(collection(firebaseDb, 'users', userId, 'study_tasks'));
      for (const d of taskSnap.docs) {
        const t = d.data() as StudyTask;
        if (t.subjectId === subjectId || (t.chapterId && deletedChapIds.has(t.chapterId))) {
          batch.set(d.ref, {
            ...t,
            subjectId: t.subjectId === subjectId ? null : t.subjectId,
            chapterId: t.chapterId && deletedChapIds.has(t.chapterId) ? null : t.chapterId,
            updatedAt: new Date().toISOString(),
          });
        }
      }
      if (deletedChapIds.size > 0) {
        const [topicSnap, revSnap] = await Promise.all([
          getDocs(collection(firebaseDb, 'users', userId, 'topics')),
          getDocs(collection(firebaseDb, 'users', userId, 'revision_tasks')),
        ]);
        for (const d of topicSnap.docs) {
          if (deletedChapIds.has((d.data() as Topic).chapterId)) batch.delete(d.ref);
        }
        for (const d of revSnap.docs) {
          if (deletedChapIds.has((d.data() as RevisionTask).chapterId)) batch.delete(d.ref);
        }
      }
      batch.delete(doc(firebaseDb, 'users', userId, 'subjects', subjectId));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  async createChapter(userId, input) {
    const id = generateId();
    const path = `users/${userId}/chapters/${id}`;
    try {
      const now = new Date().toISOString();
      const chapter: Chapter = {
        ...input,
        id,
        userId,
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(doc(firebaseDb, 'users', userId, 'chapters', id), chapter);
      return chapter;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async updateChapter(chapter) {
    const path = `users/${chapter.userId}/chapters/${chapter.id}`;
    try {
      const updated: Chapter = { ...chapter, updatedAt: new Date().toISOString() };
      await setDoc(doc(firebaseDb, 'users', chapter.userId, 'chapters', chapter.id), updated);
      return updated;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async deleteChapter(userId, chapterId) {
    const path = `users/${userId}/chapters/${chapterId}`;
    try {
      const batch = writeBatch(firebaseDb);
      const [topicSnap, revSnap, taskSnap, chapSnap] = await Promise.all([
        getDocs(collection(firebaseDb, 'users', userId, 'topics')),
        getDocs(collection(firebaseDb, 'users', userId, 'revision_tasks')),
        getDocs(collection(firebaseDb, 'users', userId, 'study_tasks')),
        getDocs(collection(firebaseDb, 'users', userId, 'chapters')),
      ]);
      for (const d of topicSnap.docs) {
        if ((d.data() as Topic).chapterId === chapterId) batch.delete(d.ref);
      }
      for (const d of revSnap.docs) {
        if ((d.data() as RevisionTask).chapterId === chapterId) batch.delete(d.ref);
      }
      for (const d of taskSnap.docs) {
        const t = d.data() as StudyTask;
        if (t.chapterId === chapterId) {
          batch.set(d.ref, { ...t, chapterId: null, updatedAt: new Date().toISOString() });
        }
      }
      for (const d of chapSnap.docs) {
        const c = d.data() as Chapter;
        if (c.id !== chapterId && c.prerequisiteChapterIds.includes(chapterId)) {
          batch.set(d.ref, {
            ...c,
            prerequisiteChapterIds: c.prerequisiteChapterIds.filter((pid) => pid !== chapterId),
            updatedAt: new Date().toISOString(),
          });
        }
      }
      batch.delete(doc(firebaseDb, 'users', userId, 'chapters', chapterId));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  async createTopic(userId, chapterId, title) {
    const id = generateId();
    const path = `users/${userId}/topics/${id}`;
    try {
      const now = new Date().toISOString();
      const topic: Topic = {
        id,
        userId,
        chapterId,
        title: title.trim(),
        completed: false,
        confidence: 'needs_study',
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(doc(firebaseDb, 'users', userId, 'topics', id), topic);
      return topic;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async updateTopic(topic) {
    const path = `users/${topic.userId}/topics/${topic.id}`;
    try {
      const updated: Topic = { ...topic, updatedAt: new Date().toISOString() };
      await setDoc(doc(firebaseDb, 'users', topic.userId, 'topics', topic.id), updated);
      return updated;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async deleteTopic(userId, topicId) {
    const path = `users/${userId}/topics/${topicId}`;
    try {
      await deleteDoc(doc(firebaseDb, 'users', userId, 'topics', topicId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  async createTask(userId, input) {
    const id = generateId();
    const path = `users/${userId}/study_tasks/${id}`;
    try {
      const now = new Date().toISOString();
      const task: StudyTask = {
        ...input,
        id,
        userId,
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(doc(firebaseDb, 'users', userId, 'study_tasks', id), task);
      return task;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async updateTask(task) {
    const path = `users/${task.userId}/study_tasks/${task.id}`;
    try {
      const updated: StudyTask = { ...task, updatedAt: new Date().toISOString() };
      await setDoc(doc(firebaseDb, 'users', task.userId, 'study_tasks', task.id), updated);
      return updated;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async deleteTask(userId, taskId) {
    const path = `users/${userId}/study_tasks/${taskId}`;
    try {
      await deleteDoc(doc(firebaseDb, 'users', userId, 'study_tasks', taskId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  async createFocusSession(userId, input) {
    const id = generateId();
    const path = `users/${userId}/focus_sessions/${id}`;
    try {
      const session: FocusSession = {
        ...input,
        id,
        userId,
        createdAt: new Date().toISOString(),
      };
      await setDoc(doc(firebaseDb, 'users', userId, 'focus_sessions', id), session);
      return session;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async updateFocusSession(session) {
    const path = `users/${session.userId}/focus_sessions/${session.id}`;
    try {
      await setDoc(doc(firebaseDb, 'users', session.userId, 'focus_sessions', session.id), session);
      return session;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async deleteFocusSession(userId, sessionId) {
    const path = `users/${userId}/focus_sessions/${sessionId}`;
    try {
      await deleteDoc(doc(firebaseDb, 'users', userId, 'focus_sessions', sessionId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  async createRevision(userId, input) {
    const id = generateId();
    const path = `users/${userId}/revision_tasks/${id}`;
    try {
      const now = new Date().toISOString();
      const rev: RevisionTask = {
        ...input,
        id,
        userId,
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(doc(firebaseDb, 'users', userId, 'revision_tasks', id), rev);
      return rev;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async updateRevision(revision) {
    const path = `users/${revision.userId}/revision_tasks/${revision.id}`;
    try {
      const updated: RevisionTask = { ...revision, updatedAt: new Date().toISOString() };
      await setDoc(doc(firebaseDb, 'users', revision.userId, 'revision_tasks', revision.id), updated);
      return updated;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async deleteRevision(userId, revisionId) {
    const path = `users/${userId}/revision_tasks/${revisionId}`;
    try {
      await deleteDoc(doc(firebaseDb, 'users', userId, 'revision_tasks', revisionId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  async recordActivityDelta(userId, dateKey, delta) {
    const ref = doc(firebaseDb, 'users', userId, 'study_activity', dateKey);
    const path = `users/${userId}/study_activity/${dateKey}`;
    try {
      await runTransaction(firebaseDb, async (tx) => {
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
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async createTestResult(userId, input) {
    const id = generateId();
    const path = `users/${userId}/test_results/${id}`;
    try {
      const test: TestResult = {
        ...input,
        id,
        userId,
        createdAt: new Date().toISOString(),
      };
      await setDoc(doc(firebaseDb, 'users', userId, 'test_results', id), test);
      return test;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  },

  async deleteTestResult(userId, testId) {
    const path = `users/${userId}/test_results/${testId}`;
    try {
      await deleteDoc(doc(firebaseDb, 'users', userId, 'test_results', testId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  async exportUserData(userId) {
    return this.loadAll(userId);
  },
};

const DEFAULT_APP_CONFIG: AppConfig = {
  id: 'global',
  maintenanceBanner: false,
  maintenanceMessage: '',
  allowStarterTemplates: true,
  defaultDailyAvailableMinutes: 240,
  supportEmail: ADMIN_EMAIL,
  updatedBy: '',
  updatedAt: new Date(0).toISOString(),
};

export const firebaseAdminService: AdminService = {
  async listStudents() {
    try {
      const snap = await getDocs(collection(firebaseDb, 'users'));
      return snap.docs
        .map((d) => d.data() as Profile)
        .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users');
    }
  },

  async getStudentSummary(profile): Promise<StudentAdminSummary> {
    const uid = profile.id;
    try {
      const [subjSnap, chapSnap, taskSnap, sessSnap, revSnap, testSnap] = await Promise.all([
        getDocs(collection(firebaseDb, 'users', uid, 'subjects')),
        getDocs(collection(firebaseDb, 'users', uid, 'chapters')),
        getDocs(collection(firebaseDb, 'users', uid, 'study_tasks')),
        getDocs(collection(firebaseDb, 'users', uid, 'focus_sessions')),
        getDocs(collection(firebaseDb, 'users', uid, 'revision_tasks')),
        getDocs(collection(firebaseDb, 'users', uid, 'test_results')),
      ]);

      const chapters = chapSnap.docs.map((d) => d.data() as Chapter);
      const tasks = taskSnap.docs.map((d) => d.data() as StudyTask);
      const sessions = sessSnap.docs.map((d) => d.data() as FocusSession);

      return {
        profile,
        subjectCount: subjSnap.size,
        chapterCount: chapters.length,
        completedChapters: chapters.filter((c) => c.status === 'completed').length,
        taskCount: tasks.length,
        completedTasks: tasks.filter((t) => t.status === 'completed').length,
        backlogCount: getBacklogTasks(tasks, todayKey()).length,
        focusSessionCount: sessions.filter((s) => s.status === 'completed' || s.actualSeconds > 0).length,
        totalFocusedSeconds: sessions.reduce((sum, s) => sum + (s.actualSeconds || 0), 0),
        revisionCount: revSnap.size,
        testResultCount: testSnap.size,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${uid}`);
    }
  },

  async listAnnouncements() {
    try {
      const snap = await getDocs(collection(firebaseDb, 'announcements'));
      return snap.docs
        .map((d) => d.data() as Announcement)
        .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'announcements');
    }
  },

  async listActiveAnnouncements() {
    try {
      const q = query(collection(firebaseDb, 'announcements'), where('active', '==', true));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as Announcement)
        .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
    } catch {
      return [];
    }
  },

  async saveAnnouncement(input) {
    const id = input.id ?? generateId();
    const path = `announcements/${id}`;
    const ref = doc(firebaseDb, 'announcements', id);
    try {
      const now = new Date().toISOString();
      const existing = input.id ? await getDoc(ref) : null;
      const record: Announcement = {
        id,
        title: input.title.trim().slice(0, 120),
        message: input.message.trim().slice(0, 1000),
        tone: input.tone,
        active: Boolean(input.active),
        createdBy: existing?.exists() ? (existing.data() as Announcement).createdBy : input.createdBy,
        createdAt: existing?.exists() ? (existing.data() as Announcement).createdAt : now,
        updatedAt: now,
      };
      await setDoc(ref, record);
      return record;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async deleteAnnouncement(id) {
    const path = `announcements/${id}`;
    try {
      await deleteDoc(doc(firebaseDb, 'announcements', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  async getAppConfig() {
    try {
      const snap = await getDoc(doc(firebaseDb, 'app_config', 'global'));
      if (!snap.exists()) return DEFAULT_APP_CONFIG;
      return snap.data() as AppConfig;
    } catch {
      return DEFAULT_APP_CONFIG;
    }
  },

  async saveAppConfig(config) {
    const path = 'app_config/global';
    try {
      const record: AppConfig = {
        id: 'global',
        maintenanceBanner: Boolean(config.maintenanceBanner),
        maintenanceMessage: config.maintenanceMessage.trim().slice(0, 300),
        allowStarterTemplates: Boolean(config.allowStarterTemplates),
        defaultDailyAvailableMinutes: Math.max(60, Math.min(720, Math.round(config.defaultDailyAvailableMinutes))),
        supportEmail: config.supportEmail.trim().slice(0, 320),
        updatedBy: config.updatedBy,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(firebaseDb, 'app_config', 'global'), record);
      return record;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  },
};
