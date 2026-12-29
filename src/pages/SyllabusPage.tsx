import { useMemo, useState, type FormEvent } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Edit3,
  Layers,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/appContextStore';
import {
  CHAPTER_STATUS_LABELS,
  CLASS_LEVELS,
  EDUCATION_BOARDS,
  PRIORITY_LABELS,
  STARTER_TEMPLATES,
  SUBJECT_COLORS,
} from '../shared/constants';
import { todayKey } from '../shared/dateUtils';
import {
  getChapterProgress,
  getOverallSyllabusProgress,
  getSubjectProgressSummaries,
} from '../shared/engines/syllabusEngine';
import type {
  Chapter,
  ChapterStatus,
  ClassLevel,
  EducationBoard,
  PriorityLevel,
  Subject,
} from '../shared/types';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ProgressBar } from '../components/ui/ProgressBar';

export function SyllabusPage() {
  const {
    data,
    appConfig,
    notify,
    updateProfile,
    createSubject,
    updateSubject,
    deleteSubject,
    createChapter,
    updateChapter,
    deleteChapter,
    createTopic,
    updateTopic,
    deleteTopic,
    createRevision,
  } = useApp();

  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [expandedChapterId, setExpandedChapterId] = useState<string | null>(null);
  const [newTopicText, setNewTopicText] = useState<Record<string, string>>({});

  // Subject modal state
  const [subjectDialogOpen, setSubjectDialogOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [subjectName, setSubjectName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectColor, setSubjectColor] = useState(SUBJECT_COLORS[0]);

  // Chapter modal state
  const [chapterDialogOpen, setChapterDialogOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [chapterTitle, setChapterTitle] = useState('');
  const [chapterPriority, setChapterPriority] = useState<PriorityLevel>('medium');
  const [chapterWeightage, setChapterWeightage] = useState<PriorityLevel>('medium');
  const [chapterHours, setChapterHours] = useState(5);
  const [chapterStatus, setChapterStatus] = useState<ChapterStatus>('not_started');
  const [chapterPrereqs, setChapterPrereqs] = useState<string[]>([]);
  const [chapterNotes, setChapterNotes] = useState('');

  const [importingTemplate, setImportingTemplate] = useState(false);

  const summaries = useMemo(
    () => getSubjectProgressSummaries(data.subjects, data.chapters),
    [data.subjects, data.chapters]
  );
  const overallProgress = useMemo(
    () => getOverallSyllabusProgress(data.chapters),
    [data.chapters]
  );

  const activeSubjectId =
    selectedSubjectId && data.subjects.some((s) => s.id === selectedSubjectId)
      ? selectedSubjectId
      : data.subjects[0]?.id ?? null;

  const activeSubject = data.subjects.find((s) => s.id === activeSubjectId) ?? null;
  const activeChapters = useMemo(
    () =>
      data.chapters
        .filter((c) => c.subjectId === activeSubjectId)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [data.chapters, activeSubjectId]
  );

  const openNewSubject = () => {
    setEditingSubject(null);
    setSubjectName('');
    setSubjectCode('');
    setSubjectColor(SUBJECT_COLORS[data.subjects.length % SUBJECT_COLORS.length]);
    setSubjectDialogOpen(true);
  };

  const openEditSubject = (subject: Subject) => {
    setEditingSubject(subject);
    setSubjectName(subject.name);
    setSubjectCode(subject.code);
    setSubjectColor(subject.color);
    setSubjectDialogOpen(true);
  };

  const handleSaveSubject = async (e: FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim()) return;
    if (editingSubject) {
      await updateSubject({
        ...editingSubject,
        name: subjectName.trim(),
        code: subjectCode.trim().toUpperCase(),
        color: subjectColor,
      });
    } else {
      const created = await createSubject({
        name: subjectName.trim(),
        code: subjectCode.trim().toUpperCase() || subjectName.trim().slice(0, 3).toUpperCase(),
        color: subjectColor,
      });
      setSelectedSubjectId(created.id);
    }
    setSubjectDialogOpen(false);
  };

  const openNewChapter = () => {
    if (!activeSubject) return;
    setEditingChapter(null);
    setChapterTitle('');
    setChapterPriority('medium');
    setChapterWeightage('medium');
    setChapterHours(5);
    setChapterStatus('not_started');
    setChapterPrereqs([]);
    setChapterNotes('');
    setChapterDialogOpen(true);
  };

  const openEditChapter = (ch: Chapter) => {
    setEditingChapter(ch);
    setChapterTitle(ch.title);
    setChapterPriority(ch.priority);
    setChapterWeightage(ch.examWeightage);
    setChapterHours(ch.estimatedHours);
    setChapterStatus(ch.status);
    setChapterPrereqs(ch.prerequisiteChapterIds);
    setChapterNotes(ch.notes);
    setChapterDialogOpen(true);
  };

  const handleSaveChapter = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeSubject || !chapterTitle.trim()) return;
    if (editingChapter) {
      await updateChapter({
        ...editingChapter,
        title: chapterTitle.trim(),
        priority: chapterPriority,
        examWeightage: chapterWeightage,
        estimatedHours: Number(chapterHours) || 4,
        status: chapterStatus,
        prerequisiteChapterIds: chapterPrereqs,
        notes: chapterNotes.trim(),
      });
      notify('success', 'Chapter updated.');
    } else {
      const created = await createChapter({
        subjectId: activeSubject.id,
        title: chapterTitle.trim(),
        priority: chapterPriority,
        examWeightage: chapterWeightage,
        status: chapterStatus,
        lectureProgress: chapterStatus === 'completed' ? 100 : 0,
        notesProgress: chapterStatus === 'completed' ? 100 : 0,
        practiceProgress: chapterStatus === 'completed' ? 100 : 0,
        revisionProgress: chapterStatus === 'completed' ? 100 : 0,
        prerequisiteChapterIds: chapterPrereqs,
        estimatedHours: Number(chapterHours) || 4,
        notes: chapterNotes.trim(),
        sortOrder: activeChapters.length,
      });
      setExpandedChapterId(created.id);
      notify('success', `Added chapter "${created.title}".`);
    }
    setChapterDialogOpen(false);
  };

  const handleImportTemplate = async (templateId: string) => {
    const template = STARTER_TEMPLATES.find((t) => t.id === templateId);
    if (!template) return;
    setImportingTemplate(true);
    try {
      for (const s of template.subjects) {
        const createdSubject = await createSubject(
          { name: s.name, code: s.code, color: s.color },
          { silent: true }
        );
        for (let i = 0; i < s.chapters.length; i++) {
          const ch = s.chapters[i];
          await createChapter({
            subjectId: createdSubject.id,
            title: ch.title,
            priority: ch.priority,
            examWeightage: ch.priority,
            status: 'not_started',
            lectureProgress: 0,
            notesProgress: 0,
            practiceProgress: 0,
            revisionProgress: 0,
            prerequisiteChapterIds: [],
            estimatedHours: ch.estimatedHours,
            notes: '',
            sortOrder: i,
          });
        }
      }
      notify('success', `Added starter subjects for ${template.label}. Customise anything freely!`);
    } finally {
      setImportingTemplate(false);
    }
  };

  const handleAddTopic = async (chapterId: string) => {
    const title = (newTopicText[chapterId] ?? '').trim();
    if (!title) return;
    await createTopic(chapterId, title);
    setNewTopicText((prev) => ({ ...prev, [chapterId]: '' }));
  };

  const handleQueueRevision = async (chapter: Chapter) => {
    await createRevision({
      subjectId: chapter.subjectId,
      chapterId: chapter.id,
      dueDate: todayKey(),
      intervalDays: 7,
      revisionRound: 1,
      status: 'upcoming',
      confidence: 'pending',
      notes: 'Added from Syllabus Manager',
      completedAt: null,
    });
  };

  const statusTone = (status: ChapterStatus) => {
    if (status === 'completed') return 'success';
    if (status === 'revision_due') return 'accent';
    if (status === 'practice_pending') return 'warning';
    if (status === 'learning') return 'accent';
    return 'neutral';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header + Board/Class selector */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Syllabus Manager</h1>
          <p className="mt-1 text-sm text-[var(--sx-text-secondary)]">
            Track custom subjects, chapters, topics, prerequisites, and the 4 pillars: lectures, notes, practice, and revision.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="syllabus-board">Education board</label>
          <select
            id="syllabus-board"
            value={data.profile?.educationBoard ?? 'CBSE'}
            onChange={(e) => void updateProfile({ educationBoard: e.target.value as EducationBoard })}
            className="sx-input !w-auto min-w-[130px] !py-2 !text-sm"
          >
            {EDUCATION_BOARDS.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          <label className="sr-only" htmlFor="syllabus-class">Class level</label>
          <select
            id="syllabus-class"
            value={data.profile?.classLevel ?? 'Class 12'}
            onChange={(e) => void updateProfile({ classLevel: e.target.value as ClassLevel })}
            className="sx-input !w-auto min-w-[120px] !py-2 !text-sm"
          >
            {CLASS_LEVELS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <Button onClick={openNewSubject}>
            <Plus className="h-4 w-4" />
            Add Subject
          </Button>
        </div>
      </section>

      {/* Overall Syllabus Bar */}
      {data.subjects.length > 0 && (
        <section className="sx-card p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[var(--sx-text-muted)]">Overall Syllabus Completion</div>
              <div className="mt-0.5 text-xl font-bold tabular-nums">{overallProgress}%</div>
            </div>
            <div className="text-right text-xs text-[var(--sx-text-muted)] tabular-nums">
              {data.subjects.length} subjects · {data.chapters.filter((c) => c.status === 'completed').length}/
              {data.chapters.length} chapters completed
            </div>
          </div>
          <div className="mt-3">
            <ProgressBar value={overallProgress} height={8} label="Overall syllabus completion" />
          </div>
        </section>
      )}

      {data.subjects.length === 0 ? (
        <section className="sx-card p-6">
          <EmptyState
            icon={<BookOpen className="h-6 w-6" />}
            title="Start building your personal syllabus"
            description="Create your own custom subjects and chapters, or optionally load a starter template for CBSE Class 12 PCM/PCB and customise it however you like."
            action={
              <>
                <Button onClick={openNewSubject}>
                  <Plus className="h-4 w-4" />
                  Create Custom Subject
                </Button>
                {appConfig?.allowStarterTemplates !== false &&
                  STARTER_TEMPLATES.map((tpl) => (
                    <Button
                      key={tpl.id}
                      variant="secondary"
                      disabled={importingTemplate}
                      onClick={() => void handleImportTemplate(tpl.id)}
                    >
                      <Layers className="h-4 w-4" />
                      Add {tpl.label}
                    </Button>
                  ))}
              </>
            }
          />
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Subject List */}
          <aside className="space-y-3 lg:col-span-4">
            {summaries.map((item) => {
              const active = item.subject.id === activeSubjectId;
              return (
                <div
                  key={item.subject.id}
                  className={`sx-card p-4 transition-all ${active ? 'border-[var(--sx-accent)] ring-1 ring-[var(--sx-accent)]/30' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedSubjectId(item.subject.id)}
                      className="flex-1 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{ backgroundColor: item.subject.color }}
                        />
                        <span className="font-semibold">{item.subject.name}</span>
                        {item.subject.code && (
                          <span className="text-[11px] text-[var(--sx-text-muted)]">{item.subject.code}</span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-[var(--sx-text-muted)] tabular-nums">
                        {item.completedCount}/{item.chapterCount} chapters completed · {item.overallProgress}%
                      </div>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditSubject(item.subject)}
                        aria-label={`Edit ${item.subject.name}`}
                        className="rounded-lg p-1.5 text-[var(--sx-text-muted)] hover:bg-[var(--sx-surface-subtle)] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteSubject(item.subject.id)}
                        aria-label={`Delete ${item.subject.name}`}
                        className="rounded-lg p-1.5 text-[var(--sx-text-muted)] hover:bg-[var(--sx-danger-soft)] hover:text-[var(--sx-danger)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3">
                    <ProgressBar value={item.overallProgress} color={item.subject.color} height={6} />
                  </div>
                </div>
              );
            })}
          </aside>

          {/* Active Subject Chapters */}
          <section className="sx-card p-6 lg:col-span-8">
            {activeSubject && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sx-border)] pb-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="h-4 w-4 rounded-full"
                      style={{ backgroundColor: activeSubject.color }}
                    />
                    <div>
                      <h2 className="text-xl font-bold">{activeSubject.name}</h2>
                      <p className="text-xs text-[var(--sx-text-muted)]">
                        {activeChapters.length} chapter{activeChapters.length === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>
                  <Button size="sm" onClick={openNewChapter}>
                    <Plus className="h-4 w-4" />
                    Add Chapter
                  </Button>
                </div>

                {activeChapters.length === 0 ? (
                  <div className="mt-5">
                    <EmptyState
                      icon={<BookOpen className="h-5 w-5" />}
                      title={`No chapters in ${activeSubject.name} yet`}
                      description="Add chapters with priorities, prerequisites, and estimated study hours."
                      action={<Button size="sm" onClick={openNewChapter}>Add First Chapter</Button>}
                    />
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {activeChapters.map((ch) => {
                      const progress = getChapterProgress(ch);
                      const isExpanded = expandedChapterId === ch.id;
                      const chapterTopics = data.topics.filter((t) => t.chapterId === ch.id);
                      const prereqNames = ch.prerequisiteChapterIds
                        .map((id) => data.chapters.find((x) => x.id === id)?.title)
                        .filter(Boolean);

                      return (
                        <div key={ch.id} className="sx-surface-subtle overflow-hidden">
                          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                            <button
                              type="button"
                              onClick={() => setExpandedChapterId(isExpanded ? null : ch.id)}
                              className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4 shrink-0 text-[var(--sx-text-muted)]" />
                              ) : (
                                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--sx-text-muted)]" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold">{ch.title}</span>
                                  <Badge tone={statusTone(ch.status)}>{CHAPTER_STATUS_LABELS[ch.status]}</Badge>
                                  {ch.priority === 'high' && <Badge tone="warning">High priority</Badge>}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--sx-text-muted)] tabular-nums">
                                  <span>{progress}% complete</span>
                                  <span>· Est. {ch.estimatedHours}h</span>
                                  {chapterTopics.length > 0 && (
                                    <span>· {chapterTopics.filter((t) => t.completed).length}/{chapterTopics.length} topics</span>
                                  )}
                                  {prereqNames.length > 0 && (
                                    <span>· Prereq: {prereqNames.join(', ')}</span>
                                  )}
                                </div>
                              </div>
                            </button>

                            <div className="flex items-center gap-1.5">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => void handleQueueRevision(ch)}
                                title="Add to Revision Centre"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Revise</span>
                              </Button>
                              <button
                                type="button"
                                onClick={() => openEditChapter(ch)}
                                aria-label={`Edit ${ch.title}`}
                                className="rounded-lg p-2 text-[var(--sx-text-muted)] hover:bg-[var(--sx-surface)] cursor-pointer"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteChapter(ch.id)}
                                aria-label={`Delete ${ch.title}`}
                                className="rounded-lg p-2 text-[var(--sx-text-muted)] hover:bg-[var(--sx-danger-soft)] hover:text-[var(--sx-danger)] cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          <div className="px-4 pb-3">
                            <ProgressBar value={progress} color={activeSubject.color} height={5} />
                          </div>

                          {isExpanded && (
                            <div className="border-t border-[var(--sx-border)] bg-[var(--sx-surface)] p-4 space-y-5">
                              {/* 4-Pillar Tracking */}
                              <div className="grid gap-4 sm:grid-cols-2">
                                {(
                                  [
                                    { key: 'lectureProgress', label: 'Lectures / Learning' },
                                    { key: 'notesProgress', label: 'Notes Preparation' },
                                    { key: 'practiceProgress', label: 'Question Practice' },
                                    { key: 'revisionProgress', label: 'Revision' },
                                  ] as const
                                ).map((pillar) => (
                                  <div key={pillar.key} className="space-y-1.5">
                                    <div className="flex items-center justify-between text-xs font-medium">
                                      <label htmlFor={`${ch.id}-${pillar.key}`}>{pillar.label}</label>
                                      <span className="tabular-nums text-[var(--sx-text-muted)]">
                                        {ch[pillar.key]}%
                                      </span>
                                    </div>
                                    <input
                                      id={`${ch.id}-${pillar.key}`}
                                      type="range"
                                      min={0}
                                      max={100}
                                      step={10}
                                      value={ch[pillar.key]}
                                      onChange={(e) =>
                                        void updateChapter(
                                          { ...ch, [pillar.key]: Number(e.target.value) },
                                          true
                                        )
                                      }
                                      className="w-full cursor-pointer"
                                    />
                                  </div>
                                ))}
                              </div>

                              {/* Status Quick Switcher */}
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-medium text-[var(--sx-text-muted)] mr-1">
                                  Status:
                                </span>
                                {(Object.keys(CHAPTER_STATUS_LABELS) as ChapterStatus[]).map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => void updateChapter({ ...ch, status: st })}
                                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                                      ch.status === st
                                        ? 'bg-[var(--sx-accent)] text-white'
                                        : 'bg-[var(--sx-surface-subtle)] text-[var(--sx-text-secondary)] hover:bg-[var(--sx-accent-soft)]'
                                    }`}
                                  >
                                    {CHAPTER_STATUS_LABELS[st]}
                                  </button>
                                ))}
                              </div>

                              {/* Individual Topics */}
                              <div className="space-y-2.5">
                                <div className="text-xs font-semibold uppercase tracking-wide text-[var(--sx-text-muted)]">
                                  Topics Checklist
                                </div>
                                {chapterTopics.length > 0 && (
                                  <ul className="space-y-1.5">
                                    {chapterTopics.map((topic) => (
                                      <li
                                        key={topic.id}
                                        className="flex items-center gap-2 rounded-lg bg-[var(--sx-surface-subtle)] px-3 py-2 text-sm"
                                      >
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void updateTopic({ ...topic, completed: !topic.completed })
                                          }
                                          className="cursor-pointer"
                                          aria-label={`Toggle ${topic.title}`}
                                        >
                                          {topic.completed ? (
                                            <CheckCircle2 className="h-4 w-4 text-[var(--sx-success)]" />
                                          ) : (
                                            <Circle className="h-4 w-4 text-[var(--sx-text-muted)]" />
                                          )}
                                        </button>
                                        <span className={`flex-1 ${topic.completed ? 'line-through text-[var(--sx-text-muted)]' : ''}`}>
                                          {topic.title}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => void deleteTopic(topic.id)}
                                          aria-label={`Delete topic ${topic.title}`}
                                          className="text-[var(--sx-text-muted)] hover:text-[var(--sx-danger)] cursor-pointer"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    void handleAddTopic(ch.id);
                                  }}
                                  className="flex gap-2"
                                >
                                  <input
                                    type="text"
                                    value={newTopicText[ch.id] ?? ''}
                                    onChange={(e) =>
                                      setNewTopicText((prev) => ({ ...prev, [ch.id]: e.target.value }))
                                    }
                                    placeholder="Add a topic (e.g., Gauss Law numericals)"
                                    className="sx-input !min-h-[38px] !py-1.5 !text-sm"
                                  />
                                  <Button type="submit" size="sm" variant="soft">
                                    Add
                                  </Button>
                                </form>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}

      {/* Subject Dialog */}
      <Dialog
        open={subjectDialogOpen}
        onClose={() => setSubjectDialogOpen(false)}
        title={editingSubject ? 'Edit Subject' : 'Add Subject'}
      >
        <form onSubmit={handleSaveSubject} className="space-y-4">
          <div>
            <label htmlFor="subj-name" className="mb-1.5 block text-sm font-medium">
              Subject name
            </label>
            <input
              id="subj-name"
              required
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="e.g., Physics, Biology, Economics"
              className="sx-input"
            />
          </div>
          <div>
            <label htmlFor="subj-code" className="mb-1.5 block text-sm font-medium">
              Short code (optional)
            </label>
            <input
              id="subj-code"
              maxLength={6}
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              placeholder="PHY"
              className="sx-input"
            />
          </div>
          <div>
            <span className="mb-2 block text-sm font-medium">Accent colour</span>
            <div className="flex flex-wrap gap-2.5">
              {SUBJECT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSubjectColor(color)}
                  aria-label={`Select color ${color}`}
                  aria-pressed={subjectColor === color}
                  className={`h-8 w-8 rounded-full transition-transform cursor-pointer ${
                    subjectColor === color ? 'scale-110 ring-2 ring-offset-2 ring-[var(--sx-accent)]' : ''
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setSubjectDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingSubject ? 'Save Changes' : 'Create Subject'}</Button>
          </div>
        </form>
      </Dialog>

      {/* Chapter Dialog */}
      <Dialog
        open={chapterDialogOpen}
        onClose={() => setChapterDialogOpen(false)}
        title={editingChapter ? 'Edit Chapter' : `Add Chapter to ${activeSubject?.name ?? ''}`}
      >
        <form onSubmit={handleSaveChapter} className="space-y-4">
          <div>
            <label htmlFor="ch-title" className="mb-1.5 block text-sm font-medium">
              Chapter title
            </label>
            <input
              id="ch-title"
              required
              value={chapterTitle}
              onChange={(e) => setChapterTitle(e.target.value)}
              placeholder="e.g., Rotational Motion"
              className="sx-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ch-priority" className="mb-1.5 block text-sm font-medium">
                Priority
              </label>
              <select
                id="ch-priority"
                value={chapterPriority}
                onChange={(e) => setChapterPriority(e.target.value as PriorityLevel)}
                className="sx-input"
              >
                {(['low', 'medium', 'high'] as PriorityLevel[]).map((p) => (
                  <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ch-weight" className="mb-1.5 block text-sm font-medium">
                Exam weightage
              </label>
              <select
                id="ch-weight"
                value={chapterWeightage}
                onChange={(e) => setChapterWeightage(e.target.value as PriorityLevel)}
                className="sx-input"
              >
                {(['low', 'medium', 'high'] as PriorityLevel[]).map((p) => (
                  <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ch-status" className="mb-1.5 block text-sm font-medium">
                Current status
              </label>
              <select
                id="ch-status"
                value={chapterStatus}
                onChange={(e) => setChapterStatus(e.target.value as ChapterStatus)}
                className="sx-input"
              >
                {(Object.keys(CHAPTER_STATUS_LABELS) as ChapterStatus[]).map((st) => (
                  <option key={st} value={st}>{CHAPTER_STATUS_LABELS[st]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ch-hours" className="mb-1.5 block text-sm font-medium">
                Estimated hours
              </label>
              <input
                id="ch-hours"
                type="number"
                min={0.5}
                max={60}
                step={0.5}
                value={chapterHours}
                onChange={(e) => setChapterHours(Number(e.target.value))}
                className="sx-input"
              />
            </div>
          </div>

          {data.chapters.filter((c) => c.id !== editingChapter?.id).length > 0 && (
            <div>
              <span className="mb-1.5 block text-sm font-medium">Prerequisite chapters (optional)</span>
              <div className="max-h-32 space-y-1.5 overflow-y-auto rounded-xl border border-[var(--sx-border)] p-3">
                {data.chapters
                  .filter((c) => c.id !== editingChapter?.id)
                  .map((c) => {
                    const checked = chapterPrereqs.includes(c.id);
                    return (
                      <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setChapterPrereqs((prev) =>
                              checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                            )
                          }
                        />
                        <span className="truncate">{c.title}</span>
                      </label>
                    );
                  })}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="ch-notes" className="mb-1.5 block text-sm font-medium">
              Notes (optional)
            </label>
            <textarea
              id="ch-notes"
              rows={2}
              value={chapterNotes}
              onChange={(e) => setChapterNotes(e.target.value)}
              placeholder="Important formulas, textbook pages, or weak areas…"
              className="sx-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setChapterDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingChapter ? 'Save Chapter' : 'Create Chapter'}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
