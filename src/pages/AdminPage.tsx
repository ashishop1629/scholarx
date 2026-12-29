import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  Download,
  ExternalLink,
  Eye,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../context/appContextStore';
import { adminService } from '../lib/backend';
import {
  ADMIN_EMAIL,
  CLASS_LEVELS,
  EDUCATION_BOARDS,
} from '../shared/constants';
import { formatHoursCompact } from '../shared/dateUtils';
import type {
  Announcement,
  AnnouncementTone,
  Profile,
  StudentAdminSummary,
} from '../shared/types';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { EmptyState } from '../components/ui/EmptyState';

type AdminTab = 'students' | 'announcements' | 'config' | 'consoles';

const CONSOLE_LINKS = [
  {
    title: 'Firebase Overview',
    desc: 'Monitor project health, connected apps, and quotas.',
    url: 'https://console.firebase.google.com/project/adroit-quality-wtpdm/overview?utm_source=antigravity',
  },
  {
    title: 'Authentication & Users',
    desc: 'View registered accounts, disable users, or toggle Email/Password.',
    url: 'https://console.firebase.google.com/project/adroit-quality-wtpdm/authentication/users?utm_source=antigravity',
  },
  {
    title: 'Firestore Database (scholarx-db)',
    desc: 'Browse collections and documents in real time.',
    url: 'https://console.firebase.google.com/project/adroit-quality-wtpdm/firestore/databases/scholarx-db/data?utm_source=antigravity',
  },
  {
    title: 'Firestore Security Rules',
    desc: 'Review active access-control rules protecting student data.',
    url: 'https://console.firebase.google.com/project/adroit-quality-wtpdm/firestore/databases/scholarx-db/rules?utm_source=antigravity',
  },
  {
    title: 'Cloud Run Service Metrics',
    desc: 'Traffic, latency, logs, revisions, and scholarx-study.cloud.run.',
    url: 'https://console.cloud.google.com/run/detail/asia-south1/scholarx/metrics?project=adroit-quality-wtpdm&utm_source=antigravity',
  },
  {
    title: 'GitHub Repository',
    desc: 'Source code, commits, and Supabase SQL migration.',
    url: 'https://github.com/ashishop1629/scholarx',
  },
];

export function AdminPage() {
  const { user, notify, refreshPlatformMeta } = useApp();
  const [tab, setTab] = useState<AdminTab>('students');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [students, setStudents] = useState<Profile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [boardFilter, setBoardFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');

  const [inspecting, setInspecting] = useState<StudentAdminSummary | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [annDialogOpen, setAnnDialogOpen] = useState(false);
  const [editingAnn, setEditingAnn] = useState<Announcement | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annTone, setAnnTone] = useState<AnnouncementTone>('info');
  const [annActive, setAnnActive] = useState(true);
  const [annSaving, setAnnSaving] = useState(false);

  // Global app config form
  const [maintenanceBanner, setMaintenanceBanner] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [allowStarterTemplates, setAllowStarterTemplates] = useState(true);
  const [defaultDailyMinutes, setDefaultDailyMinutes] = useState(240);
  const [supportEmail, setSupportEmail] = useState(ADMIN_EMAIL);
  const [configSaving, setConfigSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [studentList, annList, cfg] = await Promise.all([
        adminService.listStudents(),
        adminService.listAnnouncements(),
        adminService.getAppConfig(),
      ]);
      setStudents(studentList);
      setAnnouncements(annList);
      setMaintenanceBanner(cfg.maintenanceBanner);
      setMaintenanceMessage(cfg.maintenanceMessage);
      setAllowStarterTemplates(cfg.allowStarterTemplates);
      setDefaultDailyMinutes(cfg.defaultDailyAvailableMinutes);
      setSupportEmail(cfg.supportEmail || ADMIN_EMAIL);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user?.isAdmin) return;
    let active = true;
    Promise.all([
      adminService.listStudents(),
      adminService.listAnnouncements(),
      adminService.getAppConfig(),
    ])
      .then(([studentList, annList, cfg]) => {
        if (!active) return;
        setStudents(studentList);
        setAnnouncements(annList);
        setMaintenanceBanner(cfg.maintenanceBanner);
        setMaintenanceMessage(cfg.maintenanceMessage);
        setAllowStarterTemplates(cfg.allowStarterTemplates);
        setDefaultDailyMinutes(cfg.defaultDailyAvailableMinutes);
        setSupportEmail(cfg.supportEmail || ADMIN_EMAIL);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load admin data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.isAdmin]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (boardFilter !== 'all' && s.educationBoard !== boardFilter) return false;
      if (classFilter !== 'all' && s.classLevel !== classFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.examGoal.toLowerCase().includes(q)
      );
    });
  }, [students, searchQuery, boardFilter, classFilter]);

  const boardBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of students) {
      counts.set(s.educationBoard, (counts.get(s.educationBoard) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [students]);

  const handleInspectStudent = async (profile: Profile) => {
    setInspectLoading(true);
    setInspecting(null);
    try {
      const summary = await adminService.getStudentSummary(profile);
      setInspecting(summary);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to load student details.');
    } finally {
      setInspectLoading(false);
    }
  };

  const handleExportStudentsCsv = () => {
    const header = ['Full Name', 'Email', 'Board', 'Class', 'Exam Goal', 'Daily Minutes', 'Joined'];
    const escape = (val: string | number) => {
      const s = String(val);
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const rows = filteredStudents.map((s) =>
      [s.fullName, s.email, s.educationBoard, s.classLevel, s.examGoal, s.dailyAvailableMinutes, s.createdAt]
        .map(escape)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scholarx-students-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', `Exported ${filteredStudents.length} student(s) to CSV.`);
  };

  const openNewAnnouncement = () => {
    setEditingAnn(null);
    setAnnTitle('');
    setAnnMessage('');
    setAnnTone('info');
    setAnnActive(true);
    setAnnDialogOpen(true);
  };

  const openEditAnnouncement = (a: Announcement) => {
    setEditingAnn(a);
    setAnnTitle(a.title);
    setAnnMessage(a.message);
    setAnnTone(a.tone);
    setAnnActive(a.active);
    setAnnDialogOpen(true);
  };

  const handleSaveAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !annTitle.trim() || !annMessage.trim()) return;
    setAnnSaving(true);
    try {
      const saved = await adminService.saveAnnouncement({
        id: editingAnn?.id,
        title: annTitle.trim(),
        message: annMessage.trim(),
        tone: annTone,
        active: annActive,
        createdBy: user.id,
      });
      setAnnouncements((prev) =>
        editingAnn ? prev.map((a) => (a.id === saved.id ? saved : a)) : [saved, ...prev]
      );
      await refreshPlatformMeta();
      setAnnDialogOpen(false);
      notify('success', editingAnn ? 'Announcement updated.' : 'Announcement published.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save announcement.');
    } finally {
      setAnnSaving(false);
    }
  };

  const handleToggleAnnouncement = async (ann: Announcement) => {
    if (!user) return;
    try {
      const updated = await adminService.saveAnnouncement({
        id: ann.id,
        title: ann.title,
        message: ann.message,
        tone: ann.tone,
        active: !ann.active,
        createdBy: ann.createdBy || user.id,
      });
      setAnnouncements((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      await refreshPlatformMeta();
      notify('info', updated.active ? 'Announcement activated.' : 'Announcement hidden.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update announcement.');
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    try {
      await adminService.deleteAnnouncement(id);
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      await refreshPlatformMeta();
      notify('info', 'Announcement deleted.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to delete announcement.');
    }
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setConfigSaving(true);
    try {
      await adminService.saveAppConfig({
        maintenanceBanner,
        maintenanceMessage,
        allowStarterTemplates,
        defaultDailyAvailableMinutes: Number(defaultDailyMinutes) || 240,
        supportEmail: supportEmail.trim() || ADMIN_EMAIL,
        updatedBy: user.id,
      });
      await refreshPlatformMeta();
      notify('success', 'Platform settings saved and live.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setConfigSaving(false);
    }
  };

  if (!user?.isAdmin) {
    return (
      <div className="sx-card p-8 animate-fade-in">
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6 text-[var(--sx-danger)]" />}
          title="Owner Admin Access Required"
          description="This panel is strictly restricted to the verified ScholarX owner account by Firestore Security Rules."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sx-accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--sx-accent-text)]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Owner Admin
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Admin Control Panel</h1>
          <p className="mt-1 text-sm text-[var(--sx-text-secondary)]">
            Signed in as <strong>{user.email}</strong>. Monitor students, publish announcements, and control live platform settings.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadAll()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </section>

      {error && (
        <div role="alert" className="rounded-xl bg-[var(--sx-danger-soft)] p-4 text-sm text-[var(--sx-danger)]">
          {error}
        </div>
      )}

      {/* KPI Row */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="sx-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--sx-text-muted)]">
            <span>Registered Students</span>
            <Users className="h-4 w-4 text-[var(--sx-accent)]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{students.length}</div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">
            {boardBreakdown[0] ? `Top: ${boardBreakdown[0][0]} (${boardBreakdown[0][1]})` : 'No signups yet'}
          </div>
        </div>

        <div className="sx-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--sx-text-muted)]">
            <span>Active Announcements</span>
            <Megaphone className="h-4 w-4 text-[var(--sx-accent)]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">
            {announcements.filter((a) => a.active).length}
          </div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">
            {announcements.length} total saved
          </div>
        </div>

        <div className="sx-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--sx-text-muted)]">
            <span>Starter Templates</span>
            <Settings2 className="h-4 w-4 text-[var(--sx-accent)]" />
          </div>
          <div className="mt-2 text-2xl font-bold">
            {allowStarterTemplates ? 'Enabled' : 'Hidden'}
          </div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">Syllabus quick-add</div>
        </div>

        <div className="sx-card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--sx-text-muted)]">
            <span>Platform Banner</span>
            <Activity className="h-4 w-4 text-[var(--sx-success)]" />
          </div>
          <div className="mt-2 text-2xl font-bold">
            {maintenanceBanner ? 'Notice On' : 'Normal'}
          </div>
          <div className="mt-1 text-xs text-[var(--sx-text-muted)]">
            Default cap: {defaultDailyMinutes}m/day
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="sx-inset inline-flex flex-wrap gap-1 p-1">
        {(
          [
            { id: 'students', label: 'Students', icon: Users },
            { id: 'announcements', label: 'Announcements', icon: Megaphone },
            { id: 'config', label: 'Platform Controls', icon: Settings2 },
            { id: 'consoles', label: 'Cloud Consoles', icon: ExternalLink },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--sx-surface)] text-[var(--sx-text)] shadow-sm'
                  : 'text-[var(--sx-text-muted)] hover:text-[var(--sx-text)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Students Directory */}
      {tab === 'students' && (
        <section className="sx-card p-6 space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sx-text-muted)]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, email, or exam goal…"
                  className="sx-input !min-h-[38px] !py-1.5 pl-9 !text-sm"
                />
              </div>
              <select
                aria-label="Filter by board"
                value={boardFilter}
                onChange={(e) => setBoardFilter(e.target.value)}
                className="sx-input !w-auto !min-h-[38px] !py-1.5 !text-sm"
              >
                <option value="all">All boards</option>
                {EDUCATION_BOARDS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
              <select
                aria-label="Filter by class"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="sx-input !w-auto !min-h-[38px] !py-1.5 !text-sm"
              >
                <option value="all">All classes</option>
                {CLASS_LEVELS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <Button variant="secondary" size="sm" onClick={handleExportStudentsCsv} disabled={filteredStudents.length === 0}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-[var(--sx-text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading students…
            </div>
          ) : filteredStudents.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title="No matching students"
              description="Registered ScholarX accounts will appear here automatically."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--sx-border)] text-xs text-[var(--sx-text-muted)]">
                    <th className="py-2.5 pr-3 font-medium">Student</th>
                    <th className="py-2.5 pr-3 font-medium">Board / Class</th>
                    <th className="py-2.5 pr-3 font-medium">Exam Goal</th>
                    <th className="py-2.5 pr-3 font-medium">Daily Target</th>
                    <th className="py-2.5 pr-3 font-medium">Joined</th>
                    <th className="py-2.5 text-right font-medium">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sx-border)]">
                  {filteredStudents.map((student) => (
                    <tr key={student.id}>
                      <td className="py-3 pr-3">
                        <div className="font-medium">{student.fullName || 'Student'}</div>
                        <div className="text-xs text-[var(--sx-text-muted)]">{student.email}</div>
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap text-xs">
                        {student.educationBoard} · {student.classLevel}
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <Badge tone="neutral">{student.examGoal}</Badge>
                      </td>
                      <td className="py-3 pr-3 tabular-nums text-xs">
                        {student.dailyAvailableMinutes}m/day
                      </td>
                      <td className="py-3 pr-3 text-xs text-[var(--sx-text-muted)] whitespace-nowrap">
                        {new Date(student.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td className="py-3 text-right">
                        <Button size="sm" variant="soft" onClick={() => void handleInspectStudent(student)}>
                          <Eye className="h-3.5 w-3.5" />
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Announcements */}
      {tab === 'announcements' && (
        <section className="sx-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold">Student Announcements</h2>
              <p className="text-xs text-[var(--sx-text-muted)]">
                Active announcements appear as a calm dismissible banner on every student&apos;s Dashboard.
              </p>
            </div>
            <Button size="sm" onClick={openNewAnnouncement}>
              <Plus className="h-4 w-4" />
              New Announcement
            </Button>
          </div>

          {announcements.length === 0 ? (
            <EmptyState
              icon={<Megaphone className="h-5 w-5" />}
              title="No announcements yet"
              description="Post exam tips, schedule notices, or feature updates for all students."
              action={<Button size="sm" onClick={openNewAnnouncement}>Create Announcement</Button>}
            />
          ) : (
            <div className="space-y-3">
              {announcements.map((ann) => (
                <div
                  key={ann.id}
                  className="sx-surface-subtle flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">{ann.title}</span>
                      <Badge tone={ann.tone === 'warning' ? 'warning' : ann.tone === 'success' ? 'success' : 'accent'}>
                        {ann.tone}
                      </Badge>
                      <Badge tone={ann.active ? 'success' : 'neutral'}>
                        {ann.active ? 'Active' : 'Hidden'}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--sx-text-secondary)]">{ann.message}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => void handleToggleAnnouncement(ann)}>
                      {ann.active ? 'Hide' : 'Publish'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => openEditAnnouncement(ann)}>
                      Edit
                    </Button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAnnouncement(ann.id)}
                      aria-label={`Delete ${ann.title}`}
                      className="rounded-lg p-2 text-[var(--sx-text-muted)] hover:bg-[var(--sx-danger-soft)] hover:text-[var(--sx-danger)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Platform Controls */}
      {tab === 'config' && (
        <section className="sx-card p-6 max-w-2xl">
          <h2 className="text-lg font-semibold">Global Platform Controls</h2>
          <p className="mt-1 text-xs text-[var(--sx-text-muted)]">
            Changes apply immediately across the live web app for all signed-in students.
          </p>

          <form onSubmit={handleSaveConfig} className="mt-5 space-y-4">
            <label className="flex items-center justify-between gap-3 rounded-xl bg-[var(--sx-surface-subtle)] p-4 text-sm cursor-pointer">
              <div>
                <div className="font-medium">Show maintenance / status banner</div>
                <div className="text-xs text-[var(--sx-text-muted)]">Displays a calm top notice bar to all students.</div>
              </div>
              <input
                type="checkbox"
                checked={maintenanceBanner}
                onChange={(e) => setMaintenanceBanner(e.target.checked)}
                className="h-4 w-4 cursor-pointer"
              />
            </label>

            <div>
              <label htmlFor="cfg-msg" className="mb-1.5 block text-sm font-medium">
                Banner message
              </label>
              <input
                id="cfg-msg"
                maxLength={300}
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                placeholder="e.g., Scheduled sync maintenance tonight from 11:00–11:15 PM IST."
                className="sx-input"
              />
            </div>

            <label className="flex items-center justify-between gap-3 rounded-xl bg-[var(--sx-surface-subtle)] p-4 text-sm cursor-pointer">
              <div>
                <div className="font-medium">Allow PCM/PCB starter templates</div>
                <div className="text-xs text-[var(--sx-text-muted)]">
                  Shows optional quick-add template buttons when a student has no subjects yet.
                </div>
              </div>
              <input
                type="checkbox"
                checked={allowStarterTemplates}
                onChange={(e) => setAllowStarterTemplates(e.target.checked)}
                className="h-4 w-4 cursor-pointer"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cfg-mins" className="mb-1.5 block text-sm font-medium">
                  Default daily study time (min)
                </label>
                <input
                  id="cfg-mins"
                  type="number"
                  min={60}
                  max={720}
                  step={15}
                  value={defaultDailyMinutes}
                  onChange={(e) => setDefaultDailyMinutes(Number(e.target.value))}
                  className="sx-input"
                />
              </div>
              <div>
                <label htmlFor="cfg-email" className="mb-1.5 block text-sm font-medium">
                  Support email
                </label>
                <input
                  id="cfg-email"
                  type="email"
                  required
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  className="sx-input"
                />
              </div>
            </div>

            <div className="pt-2">
              <Button type="submit" disabled={configSaving}>
                {configSaving ? 'Saving…' : 'Save Platform Controls'}
              </Button>
            </div>
          </form>
        </section>
      )}

      {/* Tab 4: Cloud Consoles */}
      {tab === 'consoles' && (
        <section className="grid gap-4 md:grid-cols-2">
          {CONSOLE_LINKS.map((item) => (
            <a
              key={item.title}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="sx-card flex items-start justify-between gap-3 p-5 hover:border-[var(--sx-accent)]"
            >
              <div>
                <div className="font-semibold text-[var(--sx-text)]">{item.title}</div>
                <p className="mt-1 text-xs text-[var(--sx-text-muted)]">{item.desc}</p>
              </div>
              <ExternalLink className="h-4 w-4 shrink-0 text-[var(--sx-accent)]" />
            </a>
          ))}
        </section>
      )}

      {/* Student Inspection Dialog */}
      <Dialog
        open={inspectLoading || Boolean(inspecting)}
        onClose={() => setInspecting(null)}
        title={inspecting ? `${inspecting.profile.fullName} — Overview` : 'Loading student…'}
        description={inspecting?.profile.email}
      >
        {inspectLoading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-[var(--sx-text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Fetching read-only summary…
          </div>
        ) : (
          inspecting && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="sx-surface-subtle p-3.5">
                  <div className="text-xs text-[var(--sx-text-muted)]">Subjects / Chapters</div>
                  <div className="mt-1 text-lg font-bold tabular-nums">
                    {inspecting.subjectCount} / {inspecting.chapterCount}
                  </div>
                  <div className="text-xs text-[var(--sx-text-muted)]">
                    {inspecting.completedChapters} chapters completed
                  </div>
                </div>
                <div className="sx-surface-subtle p-3.5">
                  <div className="text-xs text-[var(--sx-text-muted)]">Tasks / Backlog</div>
                  <div className="mt-1 text-lg font-bold tabular-nums">
                    {inspecting.completedTasks}/{inspecting.taskCount}
                  </div>
                  <div className="text-xs text-[var(--sx-text-muted)]">
                    {inspecting.backlogCount} currently in backlog
                  </div>
                </div>
                <div className="sx-surface-subtle p-3.5">
                  <div className="text-xs text-[var(--sx-text-muted)]">Focused Study</div>
                  <div className="mt-1 text-lg font-bold tabular-nums">
                    {formatHoursCompact(inspecting.totalFocusedSeconds)}
                  </div>
                  <div className="text-xs text-[var(--sx-text-muted)]">
                    {inspecting.focusSessionCount} sessions
                  </div>
                </div>
                <div className="sx-surface-subtle p-3.5">
                  <div className="text-xs text-[var(--sx-text-muted)]">Revisions / Tests</div>
                  <div className="mt-1 text-lg font-bold tabular-nums">
                    {inspecting.revisionCount} / {inspecting.testResultCount}
                  </div>
                  <div className="text-xs text-[var(--sx-text-muted)]">Logged records</div>
                </div>
              </div>
              <p className="text-xs text-[var(--sx-text-muted)]">
                Read-only oversight enforced by Firestore Security Rules — student study records cannot be silently modified from the Admin Panel.
              </p>
            </div>
          )
        )}
      </Dialog>

      {/* Announcement Dialog */}
      <Dialog
        open={annDialogOpen}
        onClose={() => setAnnDialogOpen(false)}
        title={editingAnn ? 'Edit Announcement' : 'New Announcement'}
      >
        <form onSubmit={handleSaveAnnouncement} className="space-y-4">
          <div>
            <label htmlFor="ann-title" className="mb-1.5 block text-sm font-medium">Title</label>
            <input
              id="ann-title"
              required
              maxLength={120}
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="e.g., Board Exam Revision Checklist Available"
              className="sx-input"
            />
          </div>
          <div>
            <label htmlFor="ann-msg" className="mb-1.5 block text-sm font-medium">Message</label>
            <textarea
              id="ann-msg"
              required
              maxLength={1000}
              rows={3}
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              placeholder="Keep messages encouraging, short, and helpful…"
              className="sx-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ann-tone" className="mb-1.5 block text-sm font-medium">Tone</label>
              <select
                id="ann-tone"
                value={annTone}
                onChange={(e) => setAnnTone(e.target.value as AnnouncementTone)}
                className="sx-input"
              >
                <option value="info">Info (blue)</option>
                <option value="success">Success (green)</option>
                <option value="warning">Warning (amber)</option>
              </select>
            </div>
            <label className="mt-6 flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={annActive}
                onChange={(e) => setAnnActive(e.target.checked)}
              />
              Publish immediately
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAnnDialogOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={annSaving}>
              {annSaving ? 'Saving…' : editingAnn ? 'Save Changes' : 'Publish'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
