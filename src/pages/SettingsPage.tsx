import { useEffect, useState, type FormEvent } from 'react';
import {
  Cloud,
  Download,
  HardDrive,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  Sun,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { authService } from '../lib/backend';
import { CLASS_LEVELS, EDUCATION_BOARDS, EXAM_GOALS } from '../shared/constants';
import type {
  ClassLevel,
  EducationBoard,
  ExamGoal,
  ThemePreference,
} from '../shared/types';
import { validatePassword } from '../shared/validation';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';

export function SettingsPage() {
  const {
    backendMode,
    user,
    data,
    updateProfile,
    updatePreferences,
    exportData,
    signOut,
    deleteAccount,
    notify,
  } = useApp();
  const { theme, setTheme } = useTheme();

  const [fullName, setFullName] = useState(data.profile?.fullName ?? user?.fullName ?? '');
  const [avatarUrl, setAvatarUrl] = useState(data.profile?.avatarUrl ?? '');
  const [board, setBoard] = useState<EducationBoard>(data.profile?.educationBoard ?? 'CBSE');
  const [classLevel, setClassLevel] = useState<ClassLevel>(data.profile?.classLevel ?? 'Class 12');
  const [examGoal, setExamGoal] = useState<ExamGoal>(data.profile?.examGoal ?? 'Boards + JEE');
  const [dailyMinutes, setDailyMinutes] = useState(data.profile?.dailyAvailableMinutes ?? 240);
  const [studyWindow, setStudyWindow] = useState(
    data.profile?.preferredStudyWindow ?? '06:00-09:00, 17:00-21:00'
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  useEffect(() => {
    if (data.profile) {
      setFullName(data.profile.fullName);
      setAvatarUrl(data.profile.avatarUrl ?? '');
      setBoard(data.profile.educationBoard);
      setClassLevel(data.profile.classLevel);
      setExamGoal(data.profile.examGoal);
      setDailyMinutes(data.profile.dailyAvailableMinutes);
      setStudyWindow(data.profile.preferredStudyWindow);
    }
  }, [data.profile]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile({
        fullName: fullName.trim() || user?.fullName || 'Student',
        avatarUrl: avatarUrl.trim() || null,
        educationBoard: board,
        classLevel,
        examGoal,
        dailyAvailableMinutes: Math.max(30, Math.min(960, Number(dailyMinutes) || 240)),
        preferredStudyWindow: studyWindow.trim(),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleThemeChange = async (next: ThemePreference) => {
    setTheme(next);
    await updatePreferences({ theme: next });
  };

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwError(null);
    const err = validatePassword(newPassword);
    if (err) {
      setPwError(err);
      return;
    }
    setPwSaving(true);
    try {
      await authService.updatePassword(newPassword);
      setNewPassword('');
      notify('success', 'Password updated securely.');
    } catch (error) {
      setPwError(error instanceof Error ? error.message : 'Unable to update password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    await deleteAccount();
    setDeleteConfirmOpen(false);
  };

  const prefs = data.preferences;

  return (
    <div className="space-y-6 animate-fade-in">
      <section>
        <h1 className="text-2xl font-bold tracking-tight">Profile &amp; Settings</h1>
        <p className="mt-1 text-sm text-[var(--sx-text-secondary)]">
          Manage your academic profile, study capacity, appearance, notifications, and personal data.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Academic Profile */}
        <section className="sx-card p-6 lg:col-span-7">
          <h2 className="text-lg font-semibold">Student Profile</h2>
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-name" className="mb-1.5 block text-sm font-medium">
                  Full name
                </label>
                <input
                  id="prof-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="sx-input"
                />
              </div>
              <div>
                <label htmlFor="prof-email" className="mb-1.5 block text-sm font-medium">
                  Email (account)
                </label>
                <input
                  id="prof-email"
                  type="email"
                  disabled
                  value={user?.email ?? ''}
                  className="sx-input opacity-70"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-avatar" className="mb-1.5 block text-sm font-medium">
                Profile image URL (optional)
              </label>
              <input
                id="prof-avatar"
                type="url"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://…"
                className="sx-input"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="prof-board" className="mb-1.5 block text-sm font-medium">
                  Education board
                </label>
                <select
                  id="prof-board"
                  value={board}
                  onChange={(e) => setBoard(e.target.value as EducationBoard)}
                  className="sx-input"
                >
                  {EDUCATION_BOARDS.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prof-class" className="mb-1.5 block text-sm font-medium">
                  Class
                </label>
                <select
                  id="prof-class"
                  value={classLevel}
                  onChange={(e) => setClassLevel(e.target.value as ClassLevel)}
                  className="sx-input"
                >
                  {CLASS_LEVELS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prof-goal" className="mb-1.5 block text-sm font-medium">
                  Exam goal
                </label>
                <select
                  id="prof-goal"
                  value={examGoal}
                  onChange={(e) => setExamGoal(e.target.value as ExamGoal)}
                  className="sx-input"
                >
                  {EXAM_GOALS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-daily-mins" className="mb-1.5 block text-sm font-medium">
                  Daily available study time (min)
                </label>
                <input
                  id="prof-daily-mins"
                  type="number"
                  min={30}
                  max={960}
                  step={15}
                  value={dailyMinutes}
                  onChange={(e) => setDailyMinutes(Number(e.target.value))}
                  className="sx-input"
                />
                <p className="mt-1 text-xs text-[var(--sx-text-muted)]">
                  Used by Backlog Recovery so your schedule stays realistic.
                </p>
              </div>
              <div>
                <label htmlFor="prof-window" className="mb-1.5 block text-sm font-medium">
                  Preferred study hours
                </label>
                <input
                  id="prof-window"
                  value={studyWindow}
                  onChange={(e) => setStudyWindow(e.target.value)}
                  placeholder="06:00-09:00, 17:00-21:00"
                  className="sx-input"
                />
              </div>
            </div>

            <div className="pt-2">
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? 'Saving…' : 'Save Profile'}
              </Button>
            </div>
          </form>
        </section>

        {/* Right column: Theme, Notifications, Backend status */}
        <div className="space-y-6 lg:col-span-5">
          {/* 3-State Theme Selector */}
          <section className="sx-card p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Appearance</h2>
              <p className="text-xs text-[var(--sx-text-muted)]">
                Choose Light, Dark, or follow your device setting.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'system', label: 'System', icon: Monitor },
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void handleThemeChange(opt.id)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--sx-accent)] bg-[var(--sx-accent-soft)] text-[var(--sx-accent-text)]'
                        : 'border-[var(--sx-border)] bg-[var(--sx-surface-subtle)] text-[var(--sx-text-secondary)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Notifications */}
          <section className="sx-card p-6 space-y-3">
            <h2 className="text-lg font-semibold">Notification Preferences</h2>
            {(
              [
                { key: 'notifyTaskReminders', label: 'Daily study task reminders' },
                { key: 'notifyRevisionDue', label: 'Revision due alerts' },
                { key: 'notifyWeeklySummary', label: 'Weekly consistency summary' },
              ] as const
            ).map((item) => (
              <label key={item.key} className="flex items-center justify-between gap-3 rounded-xl bg-[var(--sx-surface-subtle)] px-3.5 py-2.5 text-sm cursor-pointer">
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={prefs?.[item.key] ?? true}
                  onChange={(e) => void updatePreferences({ [item.key]: e.target.checked })}
                  className="h-4 w-4 cursor-pointer"
                />
              </label>
            ))}
          </section>

          {/* Backend Connection Status */}
          <section className="sx-card p-6 space-y-3">
            <div className="flex items-center gap-2">
              {backendMode === 'supabase' ? (
                <Cloud className="h-5 w-5 text-[var(--sx-success)]" />
              ) : (
                <HardDrive className="h-5 w-5 text-[var(--sx-accent)]" />
              )}
              <h2 className="text-lg font-semibold">
                {backendMode === 'supabase' ? 'Supabase Connected' : 'Local Preview Storage'}
              </h2>
            </div>
            {backendMode === 'supabase' ? (
              <p className="text-xs text-[var(--sx-text-secondary)]">
                Your data is securely synced to Supabase PostgreSQL protected by per-user Row Level Security (RLS).
              </p>
            ) : (
              <div className="space-y-2 text-xs text-[var(--sx-text-secondary)]">
                <p>
                  To enable cloud sync, Google Sign-In, and email password resets across Web &amp; Android, add these keys to{' '}
                  <code className="font-mono">.env</code> and run{' '}
                  <code className="font-mono">supabase/migrations/001_initial_schema.sql</code>:
                </p>
                <pre className="sx-inset whitespace-pre-wrap break-all p-3 text-[11px] font-mono leading-relaxed">
{`VITE_SUPABASE_URL=https://YOUR_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY`}
                </pre>
                <p className="text-[var(--sx-text-muted)]">
                  Never place your Supabase <code className="font-mono">service_role</code> key in frontend code.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Password & Data Management */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="sx-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[var(--sx-accent)]" />
            <h2 className="text-lg font-semibold">Password Management</h2>
          </div>
          <form onSubmit={handleUpdatePassword} className="space-y-3">
            {pwError && (
              <div role="alert" className="rounded-xl bg-[var(--sx-danger-soft)] p-3 text-sm text-[var(--sx-danger)]">
                {pwError}
              </div>
            )}
            <div>
              <label htmlFor="new-pw" className="mb-1.5 block text-sm font-medium">
                New password
              </label>
              <input
                id="new-pw"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="sx-input"
              />
            </div>
            <Button type="submit" variant="secondary" disabled={pwSaving}>
              {pwSaving ? 'Updating…' : 'Update Password'}
            </Button>
          </form>
        </section>

        <section className="sx-card p-6 space-y-4">
          <h2 className="text-lg font-semibold">Account &amp; Data Privacy</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void exportData()}>
              <Download className="h-4 w-4" />
              Export My Data (JSON)
            </Button>
            <Button variant="ghost" onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" />
              Log Out
            </Button>
          </div>
          <div className="border-t border-[var(--sx-border)] pt-4">
            <p className="text-xs text-[var(--sx-text-muted)] mb-2.5">
              Permanently delete your account and all associated subjects, chapters, tasks, focus sessions, and test results.
            </p>
            <Button variant="danger" size="sm" onClick={() => setDeleteConfirmOpen(true)}>
              <Trash2 className="h-4 w-4" />
              Delete Account
            </Button>
          </div>
        </section>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Delete your ScholarX account?"
        description="This permanently removes all your personal academic records and cannot be undone."
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="confirm-delete" className="mb-1.5 block text-sm font-medium">
              Type <strong>DELETE</strong> to confirm
            </label>
            <input
              id="confirm-delete"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              className="sx-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteConfirmOpen(false)}>Cancel</Button>
            <Button
              variant="danger"
              disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
              onClick={() => void handleDeleteAccount()}
            >
              Permanently Delete
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
