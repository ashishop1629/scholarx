import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { authService, backendMode, dataRepository } from '../lib/backend';
import { todayKey } from '../shared/dateUtils';
import type { BackendMode } from '../shared/repository';
import type {
  AuthUser,
  Chapter,
  FocusMode,
  FocusSession,
  Profile,
  RevisionTask,
  ScholarXDataSnapshot,
  StudyTask,
  Subject,
  TestResult,
  Topic,
  UserPreferences,
} from '../shared/types';
import { inferChapterStatus } from '../shared/engines/syllabusEngine';
import { useTheme } from './ThemeContext';

export type AppRoute =
  | 'dashboard'
  | 'syllabus'
  | 'planner'
  | 'backlog'
  | 'focus'
  | 'consistency'
  | 'revision'
  | 'analytics'
  | 'settings';

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'info';
  text: string;
}

export interface ActiveTimerState {
  sessionId: string | null;
  mode: FocusMode;
  plannedMinutes: number;
  subjectId: string | null;
  chapterId: string | null;
  taskId: string | null;
  notes: string;
  status: 'idle' | 'running' | 'paused';
  startedAtIso: string | null;
  elapsedSeconds: number;
  /** Accumulated active milliseconds before the current running segment. */
  accumulatedMs: number;
  /** Timestamp when current running segment started (Date.now()). */
  segmentStartMs: number | null;
}

const INITIAL_TIMER: ActiveTimerState = {
  sessionId: null,
  mode: 'countdown',
  plannedMinutes: 45,
  subjectId: null,
  chapterId: null,
  taskId: null,
  notes: '',
  status: 'idle',
  startedAtIso: null,
  elapsedSeconds: 0,
  accumulatedMs: 0,
  segmentStartMs: null,
};

interface AppContextValue {
  backendMode: BackendMode;
  user: AuthUser | null;
  authLoading: boolean;
  dataLoading: boolean;
  dataError: string | null;
  data: ScholarXDataSnapshot;
  route: AppRoute;
  setRoute: (route: AppRoute) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (kind: ToastMessage['kind'], text: string) => void;
  refreshData: () => Promise<void>;

  // Auth actions
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;

  // Domain actions
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  createSubject: (input: Pick<Subject, 'name' | 'code' | 'color'>, options?: { silent?: boolean }) => Promise<Subject>;
  updateSubject: (subject: Subject) => Promise<void>;
  deleteSubject: (subjectId: string) => Promise<void>;
  createChapter: (input: Omit<Chapter, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<Chapter>;
  updateChapter: (chapter: Chapter, autoInferStatus?: boolean) => Promise<void>;
  deleteChapter: (chapterId: string) => Promise<void>;
  createTopic: (chapterId: string, title: string) => Promise<void>;
  updateTopic: (topic: Topic) => Promise<void>;
  deleteTopic: (topicId: string) => Promise<void>;
  createTask: (input: Omit<StudyTask, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<StudyTask>;
  updateTask: (task: StudyTask) => Promise<void>;
  completeTask: (task: StudyTask) => Promise<void>;
  markTaskMissed: (task: StudyTask) => Promise<void>;
  rescheduleTask: (task: StudyTask, newDate: string, durationMinutes?: number) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  createRevision: (input: Omit<RevisionTask, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateRevision: (revision: RevisionTask) => Promise<void>;
  completeRevision: (revision: RevisionTask, confidence: 'understood' | 'needs_practice', scheduleNextDays?: number | null) => Promise<void>;
  deleteRevision: (revisionId: string) => Promise<void>;
  createTestResult: (input: Omit<TestResult, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  deleteTestResult: (testId: string) => Promise<void>;
  deleteFocusSession: (sessionId: string) => Promise<void>;
  exportData: () => Promise<void>;

  // Focus Timer (global so switching tabs never drops an active session)
  timer: ActiveTimerState;
  configureTimer: (patch: Partial<Pick<ActiveTimerState, 'mode' | 'plannedMinutes' | 'subjectId' | 'chapterId' | 'taskId' | 'notes'>>) => void;
  startFocusSession: (override?: Partial<Pick<ActiveTimerState, 'mode' | 'plannedMinutes' | 'subjectId' | 'chapterId' | 'taskId' | 'notes'>>) => Promise<void>;
  pauseFocusSession: () => Promise<void>;
  resumeFocusSession: () => Promise<void>;
  endFocusSession: (discard?: boolean) => Promise<void>;
}

const EMPTY_DATA: ScholarXDataSnapshot = {
  profile: null,
  preferences: null,
  subjects: [],
  chapters: [],
  topics: [],
  tasks: [],
  focusSessions: [],
  revisions: [],
  activity: [],
  testResults: [],
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { setTheme } = useTheme();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [data, setData] = useState<ScholarXDataSnapshot>(EMPTY_DATA);
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [timer, setTimer] = useState<ActiveTimerState>(INITIAL_TIMER);
  const timerRef = useRef(timer);
  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);

  const notify = useCallback((kind: ToastMessage['kind'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshData = useCallback(async () => {
    if (!user) {
      setData(EMPTY_DATA);
      return;
    }
    setDataLoading(true);
    setDataError(null);
    try {
      const snapshot = await dataRepository.loadAll(user.id);
      setData(snapshot);
      if (snapshot.preferences?.theme) {
        setTheme(snapshot.preferences.theme);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to load your academic data.';
      setDataError(message);
    } finally {
      setDataLoading(false);
    }
  }, [user, setTheme]);

  // Hydrate initial auth session and subscribe to changes
  useEffect(() => {
    let active = true;
    authService
      .getCurrentUser()
      .then((u) => {
        if (active) setUser(u);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const unsub = authService.onAuthChange((u) => {
      setUser(u);
      if (!u) {
        setData(EMPTY_DATA);
        setTimer(INITIAL_TIMER);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (user) {
      void refreshData();
    }
  }, [user, refreshData]);

  // Accurate elapsed timer tick (always computes from monotonic segmentStartMs — paused time is NEVER counted)
  useEffect(() => {
    if (timer.status !== 'running' || timer.segmentStartMs === null) return;
    const tick = () => {
      setTimer((prev) => {
        if (prev.status !== 'running' || prev.segmentStartMs === null) return prev;
        const totalMs = prev.accumulatedMs + (Date.now() - prev.segmentStartMs);
        return { ...prev, elapsedSeconds: Math.floor(totalMs / 1000) };
      });
    };
    const interval = window.setInterval(tick, 500);
    return () => window.clearInterval(interval);
  }, [timer.status, timer.segmentStartMs]);

  const requireUser = useCallback(() => {
    if (!user) throw new Error('Please sign in first.');
    return user;
  }, [user]);

  const signOut = useCallback(async () => {
    await authService.signOut();
    setRoute('dashboard');
    notify('info', 'You have signed out safely.');
  }, [notify]);

  const deleteAccount = useCallback(async () => {
    const u = requireUser();
    await authService.deleteAccount(u.id);
    setRoute('dashboard');
    notify('info', 'Your account and academic records have been deleted.');
  }, [requireUser, notify]);

  const updateProfile = useCallback(async (patch: Partial<Profile>) => {
    const u = requireUser();
    const now = new Date().toISOString();
    const base: Profile = data.profile ?? {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      avatarUrl: null,
      educationBoard: 'CBSE',
      classLevel: 'Class 12',
      examGoal: 'Boards + JEE',
      dailyAvailableMinutes: 240,
      preferredStudyWindow: '06:00-09:00, 17:00-21:00',
      createdAt: now,
      updatedAt: now,
    };
    const updated = await dataRepository.upsertProfile({ ...base, ...patch });
    setData((prev) => ({ ...prev, profile: updated }));
    notify('success', 'Profile saved.');
  }, [requireUser, data.profile, notify]);

  const updatePreferences = useCallback(async (patch: Partial<UserPreferences>) => {
    const u = requireUser();
    const base: UserPreferences = data.preferences ?? {
      userId: u.id,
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
    const updated = await dataRepository.upsertPreferences({ ...base, ...patch });
    setData((prev) => ({ ...prev, preferences: updated }));
    if (patch.theme) setTheme(patch.theme);
  }, [requireUser, data.preferences, setTheme]);

  const createSubject = useCallback(async (input: Pick<Subject, 'name' | 'code' | 'color'>, options?: { silent?: boolean }) => {
    const u = requireUser();
    const created = await dataRepository.createSubject(u.id, input);
    setData((prev) => ({ ...prev, subjects: [...prev.subjects, created] }));
    if (!options?.silent) {
      notify('success', `Added subject "${created.name}".`);
    }
    return created;
  }, [requireUser, notify]);

  const updateSubject = useCallback(async (subject: Subject) => {
    const updated = await dataRepository.updateSubject(subject);
    setData((prev) => ({ ...prev, subjects: prev.subjects.map((s) => (s.id === updated.id ? updated : s)) }));
    notify('success', 'Subject updated.');
  }, [notify]);

  const deleteSubject = useCallback(async (subjectId: string) => {
    const u = requireUser();
    await dataRepository.deleteSubject(u.id, subjectId);
    await refreshData();
    notify('info', 'Subject removed.');
  }, [requireUser, refreshData, notify]);

  const createChapter = useCallback(async (input: Omit<Chapter, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    const u = requireUser();
    const created = await dataRepository.createChapter(u.id, input);
    setData((prev) => ({ ...prev, chapters: [...prev.chapters, created] }));
    return created;
  }, [requireUser]);

  const updateChapter = useCallback(async (chapter: Chapter, autoInferStatus = false) => {
    const next: Chapter = autoInferStatus
      ? { ...chapter, status: inferChapterStatus(chapter) }
      : chapter;
    const updated = await dataRepository.updateChapter(next);
    setData((prev) => ({ ...prev, chapters: prev.chapters.map((c) => (c.id === updated.id ? updated : c)) }));
  }, []);

  const deleteChapter = useCallback(async (chapterId: string) => {
    const u = requireUser();
    await dataRepository.deleteChapter(u.id, chapterId);
    await refreshData();
    notify('info', 'Chapter deleted.');
  }, [requireUser, refreshData, notify]);

  const createTopic = useCallback(async (chapterId: string, title: string) => {
    const u = requireUser();
    const created = await dataRepository.createTopic(u.id, chapterId, title);
    setData((prev) => ({ ...prev, topics: [...prev.topics, created] }));
  }, [requireUser]);

  const updateTopic = useCallback(async (topic: Topic) => {
    const updated = await dataRepository.updateTopic(topic);
    setData((prev) => ({ ...prev, topics: prev.topics.map((t) => (t.id === updated.id ? updated : t)) }));
  }, []);

  const deleteTopic = useCallback(async (topicId: string) => {
    const u = requireUser();
    await dataRepository.deleteTopic(u.id, topicId);
    setData((prev) => ({ ...prev, topics: prev.topics.filter((t) => t.id !== topicId) }));
  }, [requireUser]);

  const createTask = useCallback(async (input: Omit<StudyTask, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    const u = requireUser();
    const created = await dataRepository.createTask(u.id, input);
    setData((prev) => ({ ...prev, tasks: [...prev.tasks, created] }));
    return created;
  }, [requireUser]);

  const updateTask = useCallback(async (task: StudyTask) => {
    const updated = await dataRepository.updateTask(task);
    setData((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)) }));
  }, []);

  const completeTask = useCallback(async (task: StudyTask) => {
    const u = requireUser();
    const wasBacklog = task.inBacklog || task.status === 'missed';
    const updated = await dataRepository.updateTask({
      ...task,
      status: 'completed',
      inBacklog: false,
      backlogRecovered: wasBacklog ? true : task.backlogRecovered,
      completedAt: new Date().toISOString(),
    });
    setData((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)) }));
    await dataRepository.recordActivityDelta(u.id, todayKey(), {
      tasksCompleted: 1,
      backlogRecovered: wasBacklog ? 1 : 0,
    });
    await refreshData();
    notify('success', wasBacklog ? 'Backlog task recovered — great steady step.' : 'Task marked as completed.');
  }, [requireUser, refreshData, notify]);

  const markTaskMissed = useCallback(async (task: StudyTask) => {
    const updated = await dataRepository.updateTask({
      ...task,
      status: 'missed',
      inBacklog: true,
    });
    setData((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)) }));
    notify('info', 'Task moved to Backlog Recovery Centre. Its history is preserved.');
  }, [notify]);

  const rescheduleTask = useCallback(async (task: StudyTask, newDate: string, durationMinutes?: number) => {
    const updated = await dataRepository.updateTask({
      ...task,
      scheduledDate: newDate,
      durationMinutes: durationMinutes ?? task.durationMinutes,
      status: 'rescheduled',
      inBacklog: newDate < todayKey() ? true : false,
      rescheduleCount: task.rescheduleCount + 1,
    });
    setData((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)) }));
    notify('success', `Rescheduled "${task.title}" to ${newDate}.`);
  }, [notify]);

  const deleteTask = useCallback(async (taskId: string) => {
    const u = requireUser();
    await dataRepository.deleteTask(u.id, taskId);
    setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== taskId) }));
    notify('info', 'Task deleted.');
  }, [requireUser, notify]);

  const createRevision = useCallback(async (input: Omit<RevisionTask, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    const u = requireUser();
    const created = await dataRepository.createRevision(u.id, input);
    setData((prev) => ({ ...prev, revisions: [...prev.revisions, created] }));
    notify('success', 'Added to revision queue.');
  }, [requireUser, notify]);

  const updateRevision = useCallback(async (revision: RevisionTask) => {
    const updated = await dataRepository.updateRevision(revision);
    setData((prev) => ({ ...prev, revisions: prev.revisions.map((r) => (r.id === updated.id ? updated : r)) }));
  }, []);

  const completeRevision = useCallback(
    async (revision: RevisionTask, confidence: 'understood' | 'needs_practice', scheduleNextDays?: number | null) => {
      const u = requireUser();
      const updated = await dataRepository.updateRevision({
        ...revision,
        status: 'completed',
        confidence,
        completedAt: new Date().toISOString(),
      });
      setData((prev) => ({ ...prev, revisions: prev.revisions.map((r) => (r.id === updated.id ? updated : r)) }));

      if (scheduleNextDays && scheduleNextDays > 0) {
        const nextDate = new Date();
        nextDate.setDate(nextDate.getDate() + scheduleNextDays);
        const key = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDate.getDate()).padStart(2, '0')}`;
        const nextRev = await dataRepository.createRevision(u.id, {
          subjectId: revision.subjectId,
          chapterId: revision.chapterId,
          dueDate: key,
          intervalDays: scheduleNextDays,
          revisionRound: revision.revisionRound + 1,
          status: 'upcoming',
          confidence: 'pending',
          notes: '',
          completedAt: null,
        });
        setData((prev) => ({ ...prev, revisions: [...prev.revisions, nextRev] }));
      }

      await dataRepository.recordActivityDelta(u.id, todayKey(), { revisionsCompleted: 1 });
      await refreshData();
      notify('success', confidence === 'understood' ? 'Revision completed and marked understood.' : 'Revision logged — flagged for extra practice.');
    },
    [requireUser, refreshData, notify]
  );

  const deleteRevision = useCallback(async (revisionId: string) => {
    const u = requireUser();
    await dataRepository.deleteRevision(u.id, revisionId);
    setData((prev) => ({ ...prev, revisions: prev.revisions.filter((r) => r.id !== revisionId) }));
    notify('info', 'Revision task removed.');
  }, [requireUser, notify]);

  const createTestResult = useCallback(async (input: Omit<TestResult, 'id' | 'userId' | 'createdAt'>) => {
    const u = requireUser();
    const created = await dataRepository.createTestResult(u.id, input);
    setData((prev) => ({ ...prev, testResults: [created, ...prev.testResults] }));
    notify('success', 'Test score recorded.');
  }, [requireUser, notify]);

  const deleteTestResult = useCallback(async (testId: string) => {
    const u = requireUser();
    await dataRepository.deleteTestResult(u.id, testId);
    setData((prev) => ({ ...prev, testResults: prev.testResults.filter((t) => t.id !== testId) }));
    notify('info', 'Test result deleted.');
  }, [requireUser, notify]);

  const deleteFocusSession = useCallback(async (sessionId: string) => {
    const u = requireUser();
    await dataRepository.deleteFocusSession(u.id, sessionId);
    setData((prev) => ({ ...prev, focusSessions: prev.focusSessions.filter((s) => s.id !== sessionId) }));
    notify('info', 'Focus session removed.');
  }, [requireUser, notify]);

  const exportData = useCallback(async () => {
    const u = requireUser();
    const snapshot = await dataRepository.exportUserData(u.id);
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), app: 'ScholarX', ...snapshot }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scholarx-export-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'Your academic data export has been downloaded.');
  }, [requireUser, notify]);

  // --- Global Focus Timer ---
  const configureTimer = useCallback(
    (patch: Partial<Pick<ActiveTimerState, 'mode' | 'plannedMinutes' | 'subjectId' | 'chapterId' | 'taskId' | 'notes'>>) => {
      setTimer((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const startFocusSession = useCallback(
    async (override?: Partial<Pick<ActiveTimerState, 'mode' | 'plannedMinutes' | 'subjectId' | 'chapterId' | 'taskId' | 'notes'>>) => {
      const u = requireUser();
      const base = { ...timerRef.current, ...override };
      const startedAtIso = new Date().toISOString();
      const created = await dataRepository.createFocusSession(u.id, {
        subjectId: base.subjectId,
        chapterId: base.chapterId,
        taskId: base.taskId,
        mode: base.mode,
        plannedMinutes: base.mode === 'countdown' ? base.plannedMinutes : 0,
        actualSeconds: 0,
        startedAt: startedAtIso,
        endedAt: null,
        status: 'running',
        notes: base.notes,
      });

      setData((prev) => ({ ...prev, focusSessions: [created, ...prev.focusSessions] }));
      setTimer({
        ...base,
        sessionId: created.id,
        status: 'running',
        startedAtIso,
        elapsedSeconds: 0,
        accumulatedMs: 0,
        segmentStartMs: Date.now(),
      });
      notify('success', 'Focus session started. Paused time will be excluded automatically.');
    },
    [requireUser, notify]
  );

  const pauseFocusSession = useCallback(async () => {
    const cur = timerRef.current;
    if (cur.status !== 'running' || cur.segmentStartMs === null) return;
    const accumulatedMs = cur.accumulatedMs + (Date.now() - cur.segmentStartMs);
    const elapsedSeconds = Math.floor(accumulatedMs / 1000);

    setTimer((prev) => ({
      ...prev,
      status: 'paused',
      accumulatedMs,
      elapsedSeconds,
      segmentStartMs: null,
    }));

    if (cur.sessionId) {
      const existing = data.focusSessions.find((s) => s.id === cur.sessionId);
      if (existing) {
        const updated = await dataRepository.updateFocusSession({
          ...existing,
          actualSeconds: elapsedSeconds,
          status: 'paused',
          notes: cur.notes,
        });
        setData((prev) => ({
          ...prev,
          focusSessions: prev.focusSessions.map((s) => (s.id === updated.id ? updated : s)),
        }));
      }
    }
  }, [data.focusSessions]);

  const resumeFocusSession = useCallback(async () => {
    const cur = timerRef.current;
    if (cur.status !== 'paused') return;
    setTimer((prev) => ({
      ...prev,
      status: 'running',
      segmentStartMs: Date.now(),
    }));
    if (cur.sessionId) {
      const existing = data.focusSessions.find((s) => s.id === cur.sessionId);
      if (existing) {
        const updated = await dataRepository.updateFocusSession({ ...existing, status: 'running' });
        setData((prev) => ({
          ...prev,
          focusSessions: prev.focusSessions.map((s) => (s.id === updated.id ? updated : s)),
        }));
      }
    }
  }, [data.focusSessions]);

  const endFocusSession = useCallback(async (discard = false) => {
    const u = requireUser();
    const cur = timerRef.current;
    const totalMs =
      cur.status === 'running' && cur.segmentStartMs !== null
        ? cur.accumulatedMs + (Date.now() - cur.segmentStartMs)
        : cur.accumulatedMs;
    const finalSeconds = Math.floor(totalMs / 1000);
    const endedAt = new Date().toISOString();

    if (cur.sessionId) {
      const existing = data.focusSessions.find((s) => s.id === cur.sessionId);
      if (existing) {
        const updated: FocusSession = await dataRepository.updateFocusSession({
          ...existing,
          actualSeconds: discard ? 0 : finalSeconds,
          endedAt,
          status: discard ? 'cancelled' : 'completed',
          notes: cur.notes,
        });
        setData((prev) => ({
          ...prev,
          focusSessions: prev.focusSessions.map((s) => (s.id === updated.id ? updated : s)),
        }));
      }
    }

    if (!discard && finalSeconds > 0) {
      await dataRepository.recordActivityDelta(u.id, todayKey(), {
        focusedSeconds: finalSeconds,
        sessionsCompleted: 1,
      });
      await refreshData();
      const savedLabel =
        finalSeconds < 60
          ? `${finalSeconds}s`
          : `${Math.round(finalSeconds / 60)}m`;
      notify('success', `Focus session saved (${savedLabel} actual focus time).`);
    } else if (discard) {
      notify('info', 'Session discarded.');
    }

    setTimer({
      ...INITIAL_TIMER,
      mode: cur.mode,
      plannedMinutes: cur.plannedMinutes,
      subjectId: cur.subjectId,
      chapterId: cur.chapterId,
    });
  }, [requireUser, data.focusSessions, refreshData, notify]);

  const value = useMemo<AppContextValue>(
    () => ({
      backendMode,
      user,
      authLoading,
      dataLoading,
      dataError,
      data,
      route,
      setRoute,
      toasts,
      dismissToast,
      notify,
      refreshData,
      signOut,
      deleteAccount,
      updateProfile,
      updatePreferences,
      createSubject,
      updateSubject,
      deleteSubject,
      createChapter,
      updateChapter,
      deleteChapter,
      createTopic,
      updateTopic,
      deleteTopic,
      createTask,
      updateTask,
      completeTask,
      markTaskMissed,
      rescheduleTask,
      deleteTask,
      createRevision,
      updateRevision,
      completeRevision,
      deleteRevision,
      createTestResult,
      deleteTestResult,
      deleteFocusSession,
      exportData,
      timer,
      configureTimer,
      startFocusSession,
      pauseFocusSession,
      resumeFocusSession,
      endFocusSession,
    }),
    [
      user,
      authLoading,
      dataLoading,
      dataError,
      data,
      route,
      toasts,
      dismissToast,
      notify,
      refreshData,
      signOut,
      deleteAccount,
      updateProfile,
      updatePreferences,
      createSubject,
      updateSubject,
      deleteSubject,
      createChapter,
      updateChapter,
      deleteChapter,
      createTopic,
      updateTopic,
      deleteTopic,
      createTask,
      updateTask,
      completeTask,
      markTaskMissed,
      rescheduleTask,
      deleteTask,
      createRevision,
      updateRevision,
      completeRevision,
      deleteRevision,
      createTestResult,
      deleteTestResult,
      deleteFocusSession,
      exportData,
      timer,
      configureTimer,
      startFocusSession,
      pauseFocusSession,
      resumeFocusSession,
      endFocusSession,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
