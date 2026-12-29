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
  StudyTask,
  Subject,
  TestResult,
  Topic,
  UserPreferences,
} from './types';

export type BackendMode = 'firebase' | 'supabase' | 'local';

export interface AdminService {
  listStudents(): Promise<Profile[]>;
  getStudentSummary(profile: Profile): Promise<StudentAdminSummary>;
  listAnnouncements(): Promise<Announcement[]>;
  listActiveAnnouncements(): Promise<Announcement[]>;
  saveAnnouncement(data: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<Announcement>;
  deleteAnnouncement(id: string): Promise<void>;
  getAppConfig(): Promise<AppConfig>;
  saveAppConfig(config: Omit<AppConfig, 'id' | 'updatedAt'>): Promise<AppConfig>;
}

export interface AuthService {
  readonly mode: BackendMode;
  getCurrentUser(): Promise<AuthUser | null>;
  onAuthChange(cb: (user: AuthUser | null) => void): () => void;
  signUp(input: { fullName: string; email: string; password: string }): Promise<{ user: AuthUser | null; needsEmailConfirmation: boolean }>;
  signIn(input: { email: string; password: string }): Promise<AuthUser>;
  signInWithGoogle(): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  updatePassword(newPassword: string): Promise<void>;
  signOut(): Promise<void>;
  deleteAccount(userId: string): Promise<void>;
}

export interface ScholarXRepository {
  readonly mode: BackendMode;
  loadAll(userId: string): Promise<ScholarXDataSnapshot>;

  upsertProfile(profile: Profile): Promise<Profile>;
  upsertPreferences(prefs: UserPreferences): Promise<UserPreferences>;

  createSubject(userId: string, data: Pick<Subject, 'name' | 'code' | 'color'>): Promise<Subject>;
  updateSubject(subject: Subject): Promise<Subject>;
  deleteSubject(userId: string, subjectId: string): Promise<void>;

  createChapter(
    userId: string,
    data: Omit<Chapter, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<Chapter>;
  updateChapter(chapter: Chapter): Promise<Chapter>;
  deleteChapter(userId: string, chapterId: string): Promise<void>;

  createTopic(userId: string, chapterId: string, title: string): Promise<Topic>;
  updateTopic(topic: Topic): Promise<Topic>;
  deleteTopic(userId: string, topicId: string): Promise<void>;

  createTask(
    userId: string,
    data: Omit<StudyTask, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<StudyTask>;
  updateTask(task: StudyTask): Promise<StudyTask>;
  deleteTask(userId: string, taskId: string): Promise<void>;

  createFocusSession(
    userId: string,
    data: Omit<FocusSession, 'id' | 'userId' | 'createdAt'>
  ): Promise<FocusSession>;
  updateFocusSession(session: FocusSession): Promise<FocusSession>;
  deleteFocusSession(userId: string, sessionId: string): Promise<void>;

  createRevision(
    userId: string,
    data: Omit<RevisionTask, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ): Promise<RevisionTask>;
  updateRevision(revision: RevisionTask): Promise<RevisionTask>;
  deleteRevision(userId: string, revisionId: string): Promise<void>;

  recordActivityDelta(
    userId: string,
    dateKey: string,
    delta: {
      focusedSeconds?: number;
      tasksCompleted?: number;
      sessionsCompleted?: number;
      revisionsCompleted?: number;
      backlogRecovered?: number;
    }
  ): Promise<void>;

  createTestResult(
    userId: string,
    data: Omit<TestResult, 'id' | 'userId' | 'createdAt'>
  ): Promise<TestResult>;
  deleteTestResult(userId: string, testId: string): Promise<void>;

  exportUserData(userId: string): Promise<ScholarXDataSnapshot>;
}
