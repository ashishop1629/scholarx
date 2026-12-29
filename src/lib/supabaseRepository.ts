import type { User } from '@supabase/supabase-js';
import type { AuthService, ScholarXRepository } from '../shared/repository';
import type {
  AuthUser,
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
} from '../shared/types';
import { supabase } from './supabase';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.');
  }
  return supabase;
}

function mapAuthUser(user: User): AuthUser {
  const provider = user.app_metadata?.provider === 'google' ? 'google' : 'email';
  return {
    id: user.id,
    email: user.email ?? '',
    fullName:
      (user.user_metadata?.full_name as string | undefined) ||
      (user.user_metadata?.name as string | undefined) ||
      user.email?.split('@')[0] ||
      'Student',
    provider,
  };
}

// Row mappers (snake_case Postgres <-> camelCase TypeScript domain models)
const mapProfile = (r: any): Profile => ({
  id: r.id,
  fullName: r.full_name,
  email: r.email,
  avatarUrl: r.avatar_url,
  educationBoard: r.education_board,
  classLevel: r.class_level,
  examGoal: r.exam_goal,
  dailyAvailableMinutes: r.daily_available_minutes,
  preferredStudyWindow: r.preferred_study_window,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapPrefs = (r: any): UserPreferences => ({
  userId: r.user_id,
  theme: r.theme,
  backlogRecoveryPaused: r.backlog_recovery_paused,
  backlogDailyCapMinutes: r.backlog_daily_cap_minutes,
  defaultFocusMinutes: r.default_focus_minutes,
  weeklyTargetDays: r.weekly_target_days,
  notifyTaskReminders: r.notify_task_reminders,
  notifyRevisionDue: r.notify_revision_due,
  notifyWeeklySummary: r.notify_weekly_summary,
  updatedAt: r.updated_at,
});

const mapSubject = (r: any): Subject => ({
  id: r.id,
  userId: r.user_id,
  name: r.name,
  code: r.code,
  color: r.color,
  sortOrder: r.sort_order,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapChapter = (r: any): Chapter => ({
  id: r.id,
  userId: r.user_id,
  subjectId: r.subject_id,
  title: r.title,
  priority: r.priority,
  examWeightage: r.exam_weightage,
  status: r.status,
  lectureProgress: r.lecture_progress,
  notesProgress: r.notes_progress,
  practiceProgress: r.practice_progress,
  revisionProgress: r.revision_progress,
  prerequisiteChapterIds: r.prerequisite_chapter_ids ?? [],
  estimatedHours: Number(r.estimated_hours),
  notes: r.notes ?? '',
  sortOrder: r.sort_order,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapTopic = (r: any): Topic => ({
  id: r.id,
  userId: r.user_id,
  chapterId: r.chapter_id,
  title: r.title,
  completed: r.completed,
  confidence: r.confidence,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapTask = (r: any): StudyTask => ({
  id: r.id,
  userId: r.user_id,
  subjectId: r.subject_id,
  chapterId: r.chapter_id,
  parentTaskId: r.parent_task_id,
  title: r.title,
  taskType: r.task_type,
  durationMinutes: r.duration_minutes,
  priority: r.priority,
  scheduledDate: r.scheduled_date,
  originalDate: r.original_date,
  status: r.status,
  notes: r.notes ?? '',
  inBacklog: r.in_backlog,
  backlogRecovered: r.backlog_recovered,
  rescheduleCount: r.reschedule_count,
  completedAt: r.completed_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapSession = (r: any): FocusSession => ({
  id: r.id,
  userId: r.user_id,
  subjectId: r.subject_id,
  chapterId: r.chapter_id,
  taskId: r.task_id,
  mode: r.mode,
  plannedMinutes: r.planned_minutes,
  actualSeconds: r.actual_seconds,
  startedAt: r.started_at,
  endedAt: r.ended_at,
  status: r.status,
  notes: r.notes ?? '',
  createdAt: r.created_at,
});

const mapRevision = (r: any): RevisionTask => ({
  id: r.id,
  userId: r.user_id,
  subjectId: r.subject_id,
  chapterId: r.chapter_id,
  dueDate: r.due_date,
  intervalDays: r.interval_days,
  revisionRound: r.revision_round,
  status: r.status,
  confidence: r.confidence,
  notes: r.notes ?? '',
  completedAt: r.completed_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapActivity = (r: any): StudyActivity => ({
  id: r.id,
  userId: r.user_id,
  activityDate: r.activity_date,
  focusedSeconds: r.focused_seconds,
  tasksCompleted: r.tasks_completed,
  sessionsCompleted: r.sessions_completed,
  revisionsCompleted: r.revisions_completed,
  backlogRecovered: r.backlog_recovered,
  updatedAt: r.updated_at,
});

const mapTest = (r: any): TestResult => ({
  id: r.id,
  userId: r.user_id,
  subjectId: r.subject_id,
  title: r.title,
  testDate: r.test_date,
  score: Number(r.score),
  maxScore: Number(r.max_score),
  correctCount: r.correct_count,
  incorrectCount: r.incorrect_count,
  unattemptedCount: r.unattempted_count,
  notes: r.notes ?? '',
  createdAt: r.created_at,
});

export const supabaseAuthService: AuthService = {
  mode: 'supabase',

  async getCurrentUser() {
    const { data, error } = await requireClient().auth.getUser();
    if (error || !data.user) return null;
    return mapAuthUser(data.user);
  },

  onAuthChange(cb) {
    const { data } = requireClient().auth.onAuthStateChange((_event, session) => {
      cb(session?.user ? mapAuthUser(session.user) : null);
    });
    return () => data.subscription.unsubscribe();
  },

  async signUp({ fullName, email, password }) {
    const { data, error } = await requireClient().auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim() } },
    });
    if (error) throw error;
    const needsEmailConfirmation = !data.session;
    return {
      user: data.user ? mapAuthUser(data.user) : null,
      needsEmailConfirmation,
    };
  },

  async signIn({ email, password }) {
    const { data, error } = await requireClient().auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    return mapAuthUser(data.user);
  },

  async signInWithGoogle() {
    const { error } = await requireClient().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (error) throw error;
  },

  async sendPasswordReset(email) {
    const { error } = await requireClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}?reset=1`,
    });
    if (error) throw error;
  },

  async updatePassword(newPassword) {
    const { error } = await requireClient().auth.updateUser({ password: newPassword });
    if (error) throw error;
  },

  async signOut() {
    const { error } = await requireClient().auth.signOut();
    if (error) throw error;
  },

  async deleteAccount() {
    const client = requireClient();
    const { error } = await client.rpc('delete_my_account');
    if (error) throw error;
    await client.auth.signOut();
  },
};

export const supabaseRepository: ScholarXRepository = {
  mode: 'supabase',

  async loadAll(userId): Promise<ScholarXDataSnapshot> {
    const client = requireClient();
    const [profileRes, prefsRes, subjRes, chapRes, topicRes, taskRes, sessRes, revRes, actRes, testRes] =
      await Promise.all([
        client.from('profiles').select('*').eq('id', userId).maybeSingle(),
        client.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
        client.from('subjects').select('*').eq('user_id', userId).order('sort_order').order('created_at'),
        client.from('chapters').select('*').eq('user_id', userId).order('sort_order').order('created_at'),
        client.from('topics').select('*').eq('user_id', userId).order('created_at'),
        client.from('study_tasks').select('*').eq('user_id', userId).order('scheduled_date').order('created_at'),
        client.from('focus_sessions').select('*').eq('user_id', userId).order('started_at', { ascending: false }),
        client.from('revision_tasks').select('*').eq('user_id', userId).order('due_date'),
        client.from('study_activity').select('*').eq('user_id', userId).order('activity_date', { ascending: false }),
        client.from('test_results').select('*').eq('user_id', userId).order('test_date', { ascending: false }),
      ]);

    const firstError =
      profileRes.error || prefsRes.error || subjRes.error || chapRes.error || topicRes.error ||
      taskRes.error || sessRes.error || revRes.error || actRes.error || testRes.error;
    if (firstError) throw firstError;

    return {
      profile: profileRes.data ? mapProfile(profileRes.data) : null,
      preferences: prefsRes.data ? mapPrefs(prefsRes.data) : null,
      subjects: (subjRes.data ?? []).map(mapSubject),
      chapters: (chapRes.data ?? []).map(mapChapter),
      topics: (topicRes.data ?? []).map(mapTopic),
      tasks: (taskRes.data ?? []).map(mapTask),
      focusSessions: (sessRes.data ?? []).map(mapSession),
      revisions: (revRes.data ?? []).map(mapRevision),
      activity: (actRes.data ?? []).map(mapActivity),
      testResults: (testRes.data ?? []).map(mapTest),
    };
  },

  async upsertProfile(profile) {
    const { data, error } = await requireClient()
      .from('profiles')
      .upsert({
        id: profile.id,
        full_name: profile.fullName,
        email: profile.email,
        avatar_url: profile.avatarUrl,
        education_board: profile.educationBoard,
        class_level: profile.classLevel,
        exam_goal: profile.examGoal,
        daily_available_minutes: profile.dailyAvailableMinutes,
        preferred_study_window: profile.preferredStudyWindow,
      })
      .select()
      .single();
    if (error) throw error;
    return mapProfile(data);
  },

  async upsertPreferences(prefs) {
    const { data, error } = await requireClient()
      .from('user_preferences')
      .upsert({
        user_id: prefs.userId,
        theme: prefs.theme,
        backlog_recovery_paused: prefs.backlogRecoveryPaused,
        backlog_daily_cap_minutes: prefs.backlogDailyCapMinutes,
        default_focus_minutes: prefs.defaultFocusMinutes,
        weekly_target_days: prefs.weeklyTargetDays,
        notify_task_reminders: prefs.notifyTaskReminders,
        notify_revision_due: prefs.notifyRevisionDue,
        notify_weekly_summary: prefs.notifyWeeklySummary,
      })
      .select()
      .single();
    if (error) throw error;
    return mapPrefs(data);
  },

  async createSubject(userId, input) {
    const { data, error } = await requireClient()
      .from('subjects')
      .insert({ user_id: userId, name: input.name, code: input.code, color: input.color })
      .select()
      .single();
    if (error) throw error;
    return mapSubject(data);
  },

  async updateSubject(subject) {
    const { data, error } = await requireClient()
      .from('subjects')
      .update({ name: subject.name, code: subject.code, color: subject.color, sort_order: subject.sortOrder })
      .eq('id', subject.id)
      .eq('user_id', subject.userId)
      .select()
      .single();
    if (error) throw error;
    return mapSubject(data);
  },

  async deleteSubject(userId, subjectId) {
    const { error } = await requireClient().from('subjects').delete().eq('id', subjectId).eq('user_id', userId);
    if (error) throw error;
  },

  async createChapter(userId, input) {
    const { data, error } = await requireClient()
      .from('chapters')
      .insert({
        user_id: userId,
        subject_id: input.subjectId,
        title: input.title,
        priority: input.priority,
        exam_weightage: input.examWeightage,
        status: input.status,
        lecture_progress: input.lectureProgress,
        notes_progress: input.notesProgress,
        practice_progress: input.practiceProgress,
        revision_progress: input.revisionProgress,
        prerequisite_chapter_ids: input.prerequisiteChapterIds,
        estimated_hours: input.estimatedHours,
        notes: input.notes,
        sort_order: input.sortOrder,
      })
      .select()
      .single();
    if (error) throw error;
    return mapChapter(data);
  },

  async updateChapter(ch) {
    const { data, error } = await requireClient()
      .from('chapters')
      .update({
        title: ch.title,
        priority: ch.priority,
        exam_weightage: ch.examWeightage,
        status: ch.status,
        lecture_progress: ch.lectureProgress,
        notes_progress: ch.notesProgress,
        practice_progress: ch.practiceProgress,
        revision_progress: ch.revisionProgress,
        prerequisite_chapter_ids: ch.prerequisiteChapterIds,
        estimated_hours: ch.estimatedHours,
        notes: ch.notes,
        sort_order: ch.sortOrder,
      })
      .eq('id', ch.id)
      .eq('user_id', ch.userId)
      .select()
      .single();
    if (error) throw error;
    return mapChapter(data);
  },

  async deleteChapter(userId, chapterId) {
    const { error } = await requireClient().from('chapters').delete().eq('id', chapterId).eq('user_id', userId);
    if (error) throw error;
  },

  async createTopic(userId, chapterId, title) {
    const { data, error } = await requireClient()
      .from('topics')
      .insert({ user_id: userId, chapter_id: chapterId, title })
      .select()
      .single();
    if (error) throw error;
    return mapTopic(data);
  },

  async updateTopic(topic) {
    const { data, error } = await requireClient()
      .from('topics')
      .update({ title: topic.title, completed: topic.completed, confidence: topic.confidence })
      .eq('id', topic.id)
      .eq('user_id', topic.userId)
      .select()
      .single();
    if (error) throw error;
    return mapTopic(data);
  },

  async deleteTopic(userId, topicId) {
    const { error } = await requireClient().from('topics').delete().eq('id', topicId).eq('user_id', userId);
    if (error) throw error;
  },

  async createTask(userId, input) {
    const { data, error } = await requireClient()
      .from('study_tasks')
      .insert({
        user_id: userId,
        subject_id: input.subjectId,
        chapter_id: input.chapterId,
        parent_task_id: input.parentTaskId,
        title: input.title,
        task_type: input.taskType,
        duration_minutes: input.durationMinutes,
        priority: input.priority,
        scheduled_date: input.scheduledDate,
        original_date: input.originalDate,
        status: input.status,
        notes: input.notes,
        in_backlog: input.inBacklog,
        backlog_recovered: input.backlogRecovered,
        reschedule_count: input.rescheduleCount,
        completed_at: input.completedAt,
      })
      .select()
      .single();
    if (error) throw error;
    return mapTask(data);
  },

  async updateTask(task) {
    const { data, error } = await requireClient()
      .from('study_tasks')
      .update({
        subject_id: task.subjectId,
        chapter_id: task.chapterId,
        title: task.title,
        task_type: task.taskType,
        duration_minutes: task.durationMinutes,
        priority: task.priority,
        scheduled_date: task.scheduledDate,
        status: task.status,
        notes: task.notes,
        in_backlog: task.inBacklog,
        backlog_recovered: task.backlogRecovered,
        reschedule_count: task.rescheduleCount,
        completed_at: task.completedAt,
      })
      .eq('id', task.id)
      .eq('user_id', task.userId)
      .select()
      .single();
    if (error) throw error;
    return mapTask(data);
  },

  async deleteTask(userId, taskId) {
    const { error } = await requireClient().from('study_tasks').delete().eq('id', taskId).eq('user_id', userId);
    if (error) throw error;
  },

  async createFocusSession(userId, input) {
    const { data, error } = await requireClient()
      .from('focus_sessions')
      .insert({
        user_id: userId,
        subject_id: input.subjectId,
        chapter_id: input.chapterId,
        task_id: input.taskId,
        mode: input.mode,
        planned_minutes: input.plannedMinutes,
        actual_seconds: input.actualSeconds,
        started_at: input.startedAt,
        ended_at: input.endedAt,
        status: input.status,
        notes: input.notes,
      })
      .select()
      .single();
    if (error) throw error;
    return mapSession(data);
  },

  async updateFocusSession(s) {
    const { data, error } = await requireClient()
      .from('focus_sessions')
      .update({
        subject_id: s.subjectId,
        chapter_id: s.chapterId,
        actual_seconds: s.actualSeconds,
        ended_at: s.endedAt,
        status: s.status,
        notes: s.notes,
      })
      .eq('id', s.id)
      .eq('user_id', s.userId)
      .select()
      .single();
    if (error) throw error;
    return mapSession(data);
  },

  async deleteFocusSession(userId, sessionId) {
    const { error } = await requireClient().from('focus_sessions').delete().eq('id', sessionId).eq('user_id', userId);
    if (error) throw error;
  },

  async createRevision(userId, input) {
    const { data, error } = await requireClient()
      .from('revision_tasks')
      .insert({
        user_id: userId,
        subject_id: input.subjectId,
        chapter_id: input.chapterId,
        due_date: input.dueDate,
        interval_days: input.intervalDays,
        revision_round: input.revisionRound,
        status: input.status,
        confidence: input.confidence,
        notes: input.notes,
        completed_at: input.completedAt,
      })
      .select()
      .single();
    if (error) throw error;
    return mapRevision(data);
  },

  async updateRevision(r) {
    const { data, error } = await requireClient()
      .from('revision_tasks')
      .update({
        due_date: r.dueDate,
        interval_days: r.intervalDays,
        revision_round: r.revisionRound,
        status: r.status,
        confidence: r.confidence,
        notes: r.notes,
        completed_at: r.completedAt,
      })
      .eq('id', r.id)
      .eq('user_id', r.userId)
      .select()
      .single();
    if (error) throw error;
    return mapRevision(data);
  },

  async deleteRevision(userId, revisionId) {
    const { error } = await requireClient().from('revision_tasks').delete().eq('id', revisionId).eq('user_id', userId);
    if (error) throw error;
  },

  async recordActivityDelta(userId, dateKey, delta) {
    const client = requireClient();
    const { data: existing } = await client
      .from('study_activity')
      .select('*')
      .eq('user_id', userId)
      .eq('activity_date', dateKey)
      .maybeSingle();

    const next = {
      user_id: userId,
      activity_date: dateKey,
      focused_seconds: Math.max(0, (existing?.focused_seconds ?? 0) + (delta.focusedSeconds ?? 0)),
      tasks_completed: Math.max(0, (existing?.tasks_completed ?? 0) + (delta.tasksCompleted ?? 0)),
      sessions_completed: Math.max(0, (existing?.sessions_completed ?? 0) + (delta.sessionsCompleted ?? 0)),
      revisions_completed: Math.max(0, (existing?.revisions_completed ?? 0) + (delta.revisionsCompleted ?? 0)),
      backlog_recovered: Math.max(0, (existing?.backlog_recovered ?? 0) + (delta.backlogRecovered ?? 0)),
    };

    const { error } = await client
      .from('study_activity')
      .upsert(next, { onConflict: 'user_id,activity_date' });
    if (error) throw error;
  },

  async createTestResult(userId, input) {
    const { data, error } = await requireClient()
      .from('test_results')
      .insert({
        user_id: userId,
        subject_id: input.subjectId,
        title: input.title,
        test_date: input.testDate,
        score: input.score,
        max_score: input.maxScore,
        correct_count: input.correctCount,
        incorrect_count: input.incorrectCount,
        unattempted_count: input.unattemptedCount,
        notes: input.notes,
      })
      .select()
      .single();
    if (error) throw error;
    return mapTest(data);
  },

  async deleteTestResult(userId, testId) {
    const { error } = await requireClient().from('test_results').delete().eq('id', testId).eq('user_id', userId);
    if (error) throw error;
  },

  async exportUserData(userId) {
    return this.loadAll(userId);
  },
};
