import type { AuthService, ScholarXRepository } from '../shared/repository';
import type {
  AuthUser,
  Profile,
  ScholarXDataSnapshot,
  UserPreferences,
} from '../shared/types';
import { generateId } from '../shared/validation';

// Persistent Local Preview Mode repository used ONLY when Supabase env vars are not yet configured.
// Enforces the exact same per-user isolation contract and NEVER seeds fake stats or sample data.

const ACCOUNTS_KEY = 'scholarx_local_accounts_v1';
const SESSION_KEY = 'scholarx_local_session_v1';
const DATA_PREFIX = 'scholarx_local_data_v1_';

interface StoredAccount {
  id: string;
  email: string;
  fullName: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

const listeners = new Set<(user: AuthUser | null) => void>();

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder().encode(`${salt}:${password}`);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function defaultProfile(user: AuthUser): Profile {
  const now = new Date().toISOString();
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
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

function defaultPrefs(userId: string): UserPreferences {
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

function emptySnapshot(userId: string, fallbackUser?: AuthUser): ScholarXDataSnapshot {
  const profile = fallbackUser ? defaultProfile(fallbackUser) : null;
  return {
    profile,
    preferences: defaultPrefs(userId),
    subjects: [],
    chapters: [],
    topics: [],
    tasks: [],
    focusSessions: [],
    revisions: [],
    activity: [],
    testResults: [],
  };
}

function getUserSnapshot(userId: string): ScholarXDataSnapshot {
  const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
  const account = accounts.find((a) => a.id === userId);
  const authUser: AuthUser | undefined = account
    ? { id: account.id, email: account.email, fullName: account.fullName, provider: 'email' }
    : undefined;
  const fallback = emptySnapshot(userId, authUser);
  const stored = readJson<ScholarXDataSnapshot | null>(`${DATA_PREFIX}${userId}`, null);
  if (!stored) {
    writeJson(`${DATA_PREFIX}${userId}`, fallback);
    return fallback;
  }
  return {
    ...fallback,
    ...stored,
    profile: stored.profile ?? fallback.profile,
    preferences: stored.preferences ?? fallback.preferences,
  };
}

function saveUserSnapshot(userId: string, snapshot: ScholarXDataSnapshot): void {
  writeJson(`${DATA_PREFIX}${userId}`, snapshot);
}

function emitAuth(user: AuthUser | null): void {
  for (const cb of listeners) cb(user);
}

export const localAuthService: AuthService = {
  mode: 'local',

  async getCurrentUser() {
    return readJson<AuthUser | null>(SESSION_KEY, null);
  },

  onAuthChange(cb) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },

  async signUp({ fullName, email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
    if (accounts.some((a) => a.email === normalizedEmail)) {
      throw new Error('An account with this email already exists on this device.');
    }
    const id = generateId();
    const salt = generateId();
    const passwordHash = await hashPassword(password, salt);
    const now = new Date().toISOString();

    const account: StoredAccount = {
      id,
      email: normalizedEmail,
      fullName: fullName.trim() || normalizedEmail.split('@')[0],
      salt,
      passwordHash,
      createdAt: now,
    };
    writeJson(ACCOUNTS_KEY, [...accounts, account]);

    const user: AuthUser = {
      id,
      email: account.email,
      fullName: account.fullName,
      provider: 'email',
    };
    writeJson(SESSION_KEY, user);
    saveUserSnapshot(id, emptySnapshot(id, user));
    emitAuth(user);
    return { user, needsEmailConfirmation: false };
  },

  async signIn({ email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
    const account = accounts.find((a) => a.email === normalizedEmail);
    if (!account) {
      throw new Error('No account found with this email on this browser. Please create an account first.');
    }
    const candidateHash = await hashPassword(password, account.salt);
    if (candidateHash !== account.passwordHash) {
      throw new Error('Incorrect password. Please try again.');
    }
    const user: AuthUser = {
      id: account.id,
      email: account.email,
      fullName: account.fullName,
      provider: 'email',
    };
    writeJson(SESSION_KEY, user);
    emitAuth(user);
    return user;
  },

  async signInWithGoogle() {
    throw new Error(
      'Google OAuth requires a live Supabase project. Connect VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable Google sign-in.'
    );
  },

  async sendPasswordReset() {
    throw new Error(
      'Email password reset links require a connected Supabase project. In Local Preview Mode, sign in and update your password inside Settings.'
    );
  },

  async updatePassword(newPassword) {
    const current = readJson<AuthUser | null>(SESSION_KEY, null);
    if (!current) throw new Error('You must be signed in to update your password.');
    const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
    const idx = accounts.findIndex((a) => a.id === current.id);
    if (idx === -1) throw new Error('Account record not found.');
    const salt = generateId();
    const passwordHash = await hashPassword(newPassword, salt);
    accounts[idx] = { ...accounts[idx], salt, passwordHash };
    writeJson(ACCOUNTS_KEY, accounts);
  },

  async signOut() {
    localStorage.removeItem(SESSION_KEY);
    emitAuth(null);
  },

  async deleteAccount(userId) {
    const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
    writeJson(
      ACCOUNTS_KEY,
      accounts.filter((a) => a.id !== userId)
    );
    localStorage.removeItem(`${DATA_PREFIX}${userId}`);
    localStorage.removeItem(SESSION_KEY);
    emitAuth(null);
  },
};

export const localRepository: ScholarXRepository = {
  mode: 'local',

  async loadAll(userId) {
    return getUserSnapshot(userId);
  },

  async upsertProfile(profile) {
    const snap = getUserSnapshot(profile.id);
    const updated: Profile = { ...profile, updatedAt: new Date().toISOString() };
    snap.profile = updated;
    saveUserSnapshot(profile.id, snap);

    const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
    const idx = accounts.findIndex((a) => a.id === profile.id);
    if (idx !== -1) {
      accounts[idx] = { ...accounts[idx], fullName: updated.fullName };
      writeJson(ACCOUNTS_KEY, accounts);
    }
    const session = readJson<AuthUser | null>(SESSION_KEY, null);
    if (session && session.id === profile.id) {
      writeJson(SESSION_KEY, { ...session, fullName: updated.fullName });
    }
    return updated;
  },

  async upsertPreferences(prefs) {
    const snap = getUserSnapshot(prefs.userId);
    const updated: UserPreferences = { ...prefs, updatedAt: new Date().toISOString() };
    snap.preferences = updated;
    saveUserSnapshot(prefs.userId, snap);
    return updated;
  },

  async createSubject(userId, data) {
    const snap = getUserSnapshot(userId);
    const now = new Date().toISOString();
    const subject = {
      id: generateId(),
      userId,
      name: data.name.trim(),
      code: data.code.trim().toUpperCase(),
      color: data.color,
      sortOrder: snap.subjects.length,
      createdAt: now,
      updatedAt: now,
    };
    snap.subjects.push(subject);
    saveUserSnapshot(userId, snap);
    return subject;
  },

  async updateSubject(subject) {
    const snap = getUserSnapshot(subject.userId);
    const updated = { ...subject, updatedAt: new Date().toISOString() };
    snap.subjects = snap.subjects.map((s) => (s.id === subject.id ? updated : s));
    saveUserSnapshot(subject.userId, snap);
    return updated;
  },

  async deleteSubject(userId, subjectId) {
    const snap = getUserSnapshot(userId);
    const deletedChapterIds = new Set(snap.chapters.filter((c) => c.subjectId === subjectId).map((c) => c.id));
    snap.subjects = snap.subjects.filter((s) => s.id !== subjectId);
    snap.chapters = snap.chapters.filter((c) => c.subjectId !== subjectId);
    snap.topics = snap.topics.filter((t) => !deletedChapterIds.has(t.chapterId));
    snap.tasks = snap.tasks.map((t) =>
      t.subjectId === subjectId
        ? { ...t, subjectId: null, chapterId: t.chapterId && deletedChapterIds.has(t.chapterId) ? null : t.chapterId }
        : t
    );
    snap.revisions = snap.revisions.filter((r) => !deletedChapterIds.has(r.chapterId));
    saveUserSnapshot(userId, snap);
  },

  async createChapter(userId, data) {
    const snap = getUserSnapshot(userId);
    const now = new Date().toISOString();
    const chapter = {
      ...data,
      id: generateId(),
      userId,
      createdAt: now,
      updatedAt: now,
    };
    snap.chapters.push(chapter);
    saveUserSnapshot(userId, snap);
    return chapter;
  },

  async updateChapter(chapter) {
    const snap = getUserSnapshot(chapter.userId);
    const updated = { ...chapter, updatedAt: new Date().toISOString() };
    snap.chapters = snap.chapters.map((c) => (c.id === chapter.id ? updated : c));
    saveUserSnapshot(chapter.userId, snap);
    return updated;
  },

  async deleteChapter(userId, chapterId) {
    const snap = getUserSnapshot(userId);
    snap.chapters = snap.chapters
      .filter((c) => c.id !== chapterId)
      .map((c) => ({
        ...c,
        prerequisiteChapterIds: c.prerequisiteChapterIds.filter((id) => id !== chapterId),
      }));
    snap.topics = snap.topics.filter((t) => t.chapterId !== chapterId);
    snap.revisions = snap.revisions.filter((r) => r.chapterId !== chapterId);
    snap.tasks = snap.tasks.map((t) => (t.chapterId === chapterId ? { ...t, chapterId: null } : t));
    saveUserSnapshot(userId, snap);
  },

  async createTopic(userId, chapterId, title) {
    const snap = getUserSnapshot(userId);
    const now = new Date().toISOString();
    const topic = {
      id: generateId(),
      userId,
      chapterId,
      title: title.trim(),
      completed: false,
      confidence: 'needs_study' as const,
      createdAt: now,
      updatedAt: now,
    };
    snap.topics.push(topic);
    saveUserSnapshot(userId, snap);
    return topic;
  },

  async updateTopic(topic) {
    const snap = getUserSnapshot(topic.userId);
    const updated = { ...topic, updatedAt: new Date().toISOString() };
    snap.topics = snap.topics.map((t) => (t.id === topic.id ? updated : t));
    saveUserSnapshot(topic.userId, snap);
    return updated;
  },

  async deleteTopic(userId, topicId) {
    const snap = getUserSnapshot(userId);
    snap.topics = snap.topics.filter((t) => t.id !== topicId);
    saveUserSnapshot(userId, snap);
  },

  async createTask(userId, data) {
    const snap = getUserSnapshot(userId);
    const now = new Date().toISOString();
    const task = {
      ...data,
      id: generateId(),
      userId,
      createdAt: now,
      updatedAt: now,
    };
    snap.tasks.push(task);
    saveUserSnapshot(userId, snap);
    return task;
  },

  async updateTask(task) {
    const snap = getUserSnapshot(task.userId);
    const updated = { ...task, updatedAt: new Date().toISOString() };
    snap.tasks = snap.tasks.map((t) => (t.id === task.id ? updated : t));
    saveUserSnapshot(task.userId, snap);
    return updated;
  },

  async deleteTask(userId, taskId) {
    const snap = getUserSnapshot(userId);
    snap.tasks = snap.tasks.filter((t) => t.id !== taskId);
    saveUserSnapshot(userId, snap);
  },

  async createFocusSession(userId, data) {
    const snap = getUserSnapshot(userId);
    const session = {
      ...data,
      id: generateId(),
      userId,
      createdAt: new Date().toISOString(),
    };
    snap.focusSessions.unshift(session);
    saveUserSnapshot(userId, snap);
    return session;
  },

  async updateFocusSession(session) {
    const snap = getUserSnapshot(session.userId);
    snap.focusSessions = snap.focusSessions.map((s) => (s.id === session.id ? session : s));
    saveUserSnapshot(session.userId, snap);
    return session;
  },

  async deleteFocusSession(userId, sessionId) {
    const snap = getUserSnapshot(userId);
    snap.focusSessions = snap.focusSessions.filter((s) => s.id !== sessionId);
    saveUserSnapshot(userId, snap);
  },

  async createRevision(userId, data) {
    const snap = getUserSnapshot(userId);
    const now = new Date().toISOString();
    const rev = {
      ...data,
      id: generateId(),
      userId,
      createdAt: now,
      updatedAt: now,
    };
    snap.revisions.push(rev);
    saveUserSnapshot(userId, snap);
    return rev;
  },

  async updateRevision(revision) {
    const snap = getUserSnapshot(revision.userId);
    const updated = { ...revision, updatedAt: new Date().toISOString() };
    snap.revisions = snap.revisions.map((r) => (r.id === revision.id ? updated : r));
    saveUserSnapshot(revision.userId, snap);
    return updated;
  },

  async deleteRevision(userId, revisionId) {
    const snap = getUserSnapshot(userId);
    snap.revisions = snap.revisions.filter((r) => r.id !== revisionId);
    saveUserSnapshot(userId, snap);
  },

  async recordActivityDelta(userId, dateKey, delta) {
    const snap = getUserSnapshot(userId);
    const idx = snap.activity.findIndex((a) => a.activityDate === dateKey);
    const now = new Date().toISOString();
    if (idx === -1) {
      snap.activity.unshift({
        id: generateId(),
        userId,
        activityDate: dateKey,
        focusedSeconds: Math.max(0, delta.focusedSeconds ?? 0),
        tasksCompleted: Math.max(0, delta.tasksCompleted ?? 0),
        sessionsCompleted: Math.max(0, delta.sessionsCompleted ?? 0),
        revisionsCompleted: Math.max(0, delta.revisionsCompleted ?? 0),
        backlogRecovered: Math.max(0, delta.backlogRecovered ?? 0),
        updatedAt: now,
      });
    } else {
      const existing = snap.activity[idx];
      snap.activity[idx] = {
        ...existing,
        focusedSeconds: Math.max(0, existing.focusedSeconds + (delta.focusedSeconds ?? 0)),
        tasksCompleted: Math.max(0, existing.tasksCompleted + (delta.tasksCompleted ?? 0)),
        sessionsCompleted: Math.max(0, existing.sessionsCompleted + (delta.sessionsCompleted ?? 0)),
        revisionsCompleted: Math.max(0, existing.revisionsCompleted + (delta.revisionsCompleted ?? 0)),
        backlogRecovered: Math.max(0, existing.backlogRecovered + (delta.backlogRecovered ?? 0)),
        updatedAt: now,
      };
    }
    saveUserSnapshot(userId, snap);
  },

  async createTestResult(userId, data) {
    const snap = getUserSnapshot(userId);
    const test = {
      ...data,
      id: generateId(),
      userId,
      createdAt: new Date().toISOString(),
    };
    snap.testResults.unshift(test);
    saveUserSnapshot(userId, snap);
    return test;
  },

  async deleteTestResult(userId, testId) {
    const snap = getUserSnapshot(userId);
    snap.testResults = snap.testResults.filter((t) => t.id !== testId);
    saveUserSnapshot(userId, snap);
  },

  async exportUserData(userId) {
    return getUserSnapshot(userId);
  },
};
