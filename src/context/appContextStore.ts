import { createContext, useContext } from 'react';
import type { BackendMode } from '../shared/repository';
import type {
  Announcement,
  AppConfig,
  AuthUser,
  Chapter,
  FocusMode,
  Profile,
  RevisionTask,
  ScholarXDataSnapshot,
  StudyTask,
  Subject,
  TestResult,
  Topic,
  UserPreferences,
} from '../shared/types';

export type AppRoute =
  | 'dashboard'
  | 'syllabus'
  | 'planner'
  | 'backlog'
  | 'focus'
  | 'consistency'
  | 'revision'
  | 'analytics'
  | 'settings'
  | 'admin';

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

export interface AppContextValue {
  backendMode: BackendMode;
  user: AuthUser | null;
  authLoading: boolean;
  dataLoading: boolean;
  dataError: string | null;
  data: ScholarXDataSnapshot;
  activeAnnouncements: Announcement[];
  appConfig: AppConfig | null;
  refreshPlatformMeta: () => Promise<void>;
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

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
