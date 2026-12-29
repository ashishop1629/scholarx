// Pure TypeScript domain models shared between Web (React) and future Android (React Native / Expo).
// Do NOT import DOM or browser APIs in src/shared/.

export type EducationBoard = 'CBSE' | 'ICSE' | 'State Board' | 'IB' | 'Other';
export type ClassLevel = 'Class 11' | 'Class 12' | 'Dropper' | 'Other';
export type ExamGoal =
  | 'Boards Only'
  | 'JEE Main & Advanced'
  | 'NEET UG'
  | 'CUET'
  | 'Boards + JEE'
  | 'Boards + NEET'
  | 'Other';

export type PriorityLevel = 'low' | 'medium' | 'high';
export type ChapterStatus =
  | 'not_started'
  | 'learning'
  | 'practice_pending'
  | 'revision_due'
  | 'completed';

export type TopicConfidence = 'needs_study' | 'needs_practice' | 'understood';

export type TaskType = 'lecture' | 'notes' | 'practice' | 'revision' | 'study' | 'mock_test';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'missed' | 'rescheduled';

export type FocusMode = 'countdown' | 'stopwatch';
export type FocusStatus = 'running' | 'paused' | 'completed' | 'cancelled';

export type RevisionStatus = 'upcoming' | 'completed' | 'missed' | 'rescheduled';
export type RevisionConfidence = 'pending' | 'understood' | 'needs_practice';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  educationBoard: EducationBoard;
  classLevel: ClassLevel;
  examGoal: ExamGoal;
  dailyAvailableMinutes: number;
  preferredStudyWindow: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  userId: string;
  theme: ThemePreference;
  backlogRecoveryPaused: boolean;
  backlogDailyCapMinutes: number;
  defaultFocusMinutes: number;
  weeklyTargetDays: number;
  notifyTaskReminders: boolean;
  notifyRevisionDue: boolean;
  notifyWeeklySummary: boolean;
  updatedAt: string;
}

export interface Subject {
  id: string;
  userId: string;
  name: string;
  code: string;
  color: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Chapter {
  id: string;
  userId: string;
  subjectId: string;
  title: string;
  priority: PriorityLevel;
  examWeightage: PriorityLevel;
  status: ChapterStatus;
  lectureProgress: number;
  notesProgress: number;
  practiceProgress: number;
  revisionProgress: number;
  prerequisiteChapterIds: string[];
  estimatedHours: number;
  notes: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Topic {
  id: string;
  userId: string;
  chapterId: string;
  title: string;
  completed: boolean;
  confidence: TopicConfidence;
  createdAt: string;
  updatedAt: string;
}

export interface StudyTask {
  id: string;
  userId: string;
  subjectId: string | null;
  chapterId: string | null;
  parentTaskId: string | null;
  title: string;
  taskType: TaskType;
  durationMinutes: number;
  priority: PriorityLevel;
  scheduledDate: string; // YYYY-MM-DD
  originalDate: string; // YYYY-MM-DD (preserved when rescheduled)
  status: TaskStatus;
  notes: string;
  inBacklog: boolean;
  backlogRecovered: boolean;
  rescheduleCount: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FocusSession {
  id: string;
  userId: string;
  subjectId: string | null;
  chapterId: string | null;
  taskId: string | null;
  mode: FocusMode;
  plannedMinutes: number;
  actualSeconds: number;
  startedAt: string;
  endedAt: string | null;
  status: FocusStatus;
  notes: string;
  createdAt: string;
}

export interface RevisionTask {
  id: string;
  userId: string;
  subjectId: string | null;
  chapterId: string;
  dueDate: string; // YYYY-MM-DD
  intervalDays: number;
  revisionRound: number;
  status: RevisionStatus;
  confidence: RevisionConfidence;
  notes: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudyActivity {
  id: string;
  userId: string;
  activityDate: string; // YYYY-MM-DD
  focusedSeconds: number;
  tasksCompleted: number;
  sessionsCompleted: number;
  revisionsCompleted: number;
  backlogRecovered: number;
  updatedAt: string;
}

export interface TestResult {
  id: string;
  userId: string;
  subjectId: string | null;
  title: string;
  testDate: string; // YYYY-MM-DD
  score: number;
  maxScore: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  notes: string;
  createdAt: string;
}

export interface ScholarXDataSnapshot {
  profile: Profile | null;
  preferences: UserPreferences | null;
  subjects: Subject[];
  chapters: Chapter[];
  topics: Topic[];
  tasks: StudyTask[];
  focusSessions: FocusSession[];
  revisions: RevisionTask[];
  activity: StudyActivity[];
  testResults: TestResult[];
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  provider: 'email' | 'google';
  emailVerified?: boolean;
  isAdmin?: boolean;
}

export type AnnouncementTone = 'info' | 'success' | 'warning';

export interface Announcement {
  id: string;
  title: string;
  message: string;
  tone: AnnouncementTone;
  active: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppConfig {
  id: 'global';
  maintenanceBanner: boolean;
  maintenanceMessage: string;
  allowStarterTemplates: boolean;
  defaultDailyAvailableMinutes: number;
  supportEmail: string;
  updatedBy: string;
  updatedAt: string;
}

export interface StudentAdminSummary {
  profile: Profile;
  subjectCount: number;
  chapterCount: number;
  completedChapters: number;
  taskCount: number;
  completedTasks: number;
  backlogCount: number;
  focusSessionCount: number;
  totalFocusedSeconds: number;
  revisionCount: number;
  testResultCount: number;
}

export interface RecoveryPlanItem {
  taskId: string;
  title: string;
  subjectId: string | null;
  subjectName: string;
  subjectColor: string;
  chapterId: string | null;
  chapterTitle: string | null;
  taskType: TaskType;
  priority: PriorityLevel;
  examWeightage: PriorityLevel;
  suggestedMinutes: number;
  originalMinutes: number;
  isSplitSession: boolean;
  sessionPartLabel: string | null;
  suggestedDate: string;
  reason: string;
  prerequisitesReady: boolean;
  missingPrerequisiteTitles: string[];
  score: number;
}

export interface RecoveryPlanSummary {
  totalBacklogTasks: number;
  totalBacklogMinutes: number;
  highPriorityCount: number;
  recoveredCount: number;
  plannedTodayMinutes: number;
  availableTodayMinutes: number;
  backlogBudgetMinutes: number;
  remainingDailyCapacityMinutes: number;
  scheduledMinutes: number;
  estimatedDaysToRecover: number;
  isPaused: boolean;
  items: RecoveryPlanItem[];
  bySubject: Array<{
    subjectId: string;
    subjectName: string;
    color: string;
    taskCount: number;
    totalMinutes: number;
    highPriorityCount: number;
  }>;
  nextActions: string[];
}

export interface RecommendationItem {
  id: string;
  source: 'task' | 'revision' | 'chapter';
  title: string;
  subtitle: string;
  subjectId: string | null;
  subjectName: string;
  subjectColor: string;
  chapterId: string | null;
  taskId: string | null;
  revisionId: string | null;
  estimatedMinutes: number;
  priority: PriorityLevel;
  reasons: string[];
  score: number;
  prerequisitesReady: boolean;
}
