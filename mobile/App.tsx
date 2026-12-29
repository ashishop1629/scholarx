import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { fbAuth } from './src/firebase';
import {
  createChapterDoc,
  createFocusSessionDoc,
  createSubjectDoc,
  createTaskDoc,
  deleteSubjectDoc,
  deleteTaskDoc,
  loadAllUserData,
  recordActivityDeltaDoc,
  savePrefsDoc,
  saveProfileDoc,
  updateChapterDoc,
  updateFocusSessionDoc,
  updateTaskDoc,
} from './src/store';
import { DARK_THEME, LIGHT_THEME, type ScholarXTheme } from './src/theme';
import { AuthScreen } from './src/screens/AuthScreen';
import { SettingsModal } from './src/screens/SettingsModal';
import {
  Badge,
  Card,
  EmptyState,
  ModalSheet,
  PrimaryButton,
  ProgressBar,
  TextField,
} from './src/components/ui';
import {
  CHAPTER_STATUS_LABELS,
  STARTER_TEMPLATES,
  SUBJECT_COLORS,
} from './src/shared/constants';
import {
  addDays,
  formatDurationMinutes,
  formatDurationSeconds,
  formatHoursCompact,
  formatShortDate,
  getGreeting,
  todayKey,
} from './src/shared/dateUtils';
import { buildRecoveryPlan } from './src/shared/engines/backlogEngine';
import { buildConsistencySummary } from './src/shared/engines/consistencyEngine';
import { getStudyRecommendations } from './src/shared/engines/recommendationEngine';
import {
  getChapterProgress,
  getOverallSyllabusProgress,
  getSubjectProgressSummaries,
  inferChapterStatus,
} from './src/shared/engines/syllabusEngine';
import type {
  Announcement,
  Chapter,
  FocusMode,
  FocusSession,
  PriorityLevel,
  Profile,
  ScholarXDataSnapshot,
  StudyTask,
  TaskType,
  UserPreferences,
} from './src/shared/types';

type TabKey = 'home' | 'syllabus' | 'plan' | 'backlog' | 'focus';

const EMPTY_SNAPSHOT: ScholarXDataSnapshot = {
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

function formatCompactSeconds(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  return formatDurationMinutes(Math.round(s / 60));
}

function ScholarXRoot() {
  const systemScheme = useColorScheme();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<ScholarXDataSnapshot>(EMPTY_SNAPSHOT);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [tab, setTab] = useState<TabKey>('home');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Plan tab state
  const [planDayOffset, setPlanDayOffset] = useState<0 | 1>(0);

  // Modals
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectCode, setNewSubjectCode] = useState('');
  const [newSubjectColor, setNewSubjectColor] = useState(SUBJECT_COLORS[0]);
  const [savingSubject, setSavingSubject] = useState(false);

  const [chapterModalSubjectId, setChapterModalSubjectId] = useState<string | null>(null);
  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [newChapterPriority, setNewChapterPriority] = useState<PriorityLevel>('high');
  const [savingChapter, setSavingChapter] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskModalAsBacklog, setTaskModalAsBacklog] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskSubjectId, setNewTaskSubjectId] = useState<string | null>(null);
  const [newTaskDuration, setNewTaskDuration] = useState('45');
  const [newTaskPriority, setNewTaskPriority] = useState<PriorityLevel>('medium');
  const [newTaskType, setNewTaskType] = useState<TaskType>('study');
  const [savingTask, setSavingTask] = useState(false);

  // Persistent Focus timer state (excludes paused time)
  const [focusMode, setFocusMode] = useState<FocusMode>('countdown');
  const [focusPlannedMins, setFocusPlannedMins] = useState(45);
  const [focusSubjectId, setFocusSubjectId] = useState<string | null>(null);
  const [focusStatus, setFocusStatus] = useState<'idle' | 'running' | 'paused'>('idle');
  const [focusElapsedMs, setFocusElapsedMs] = useState(0);
  const [activeSession, setActiveSession] = useState<FocusSession | null>(null);
  const accumulatedMsRef = useRef(0);
  const segmentStartMsRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(id);
  }, [toast]);

  // Theme resolution
  const themePref = data.preferences?.theme ?? 'system';
  const isDark = themePref === 'dark' || (themePref === 'system' && systemScheme === 'dark');
  const theme: ScholarXTheme = isDark ? DARK_THEME : LIGHT_THEME;

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(fbAuth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        setData(EMPTY_SNAPSHOT);
        setAnnouncements([]);
      }
    });
    return unsub;
  }, []);

  const refreshData = useCallback(
    async (silent = false) => {
      if (!user) return;
      if (silent) setRefreshing(true);
      else setLoadingData(true);
      try {
        const res = await loadAllUserData(
          user.uid,
          user.email ?? 'student@example.com',
          user.displayName ?? 'Student'
        );
        setData(res.snapshot);
        setAnnouncements(res.announcements);
        setFocusPlannedMins((prev) => res.snapshot.preferences?.defaultFocusMinutes ?? prev);
      } catch (err) {
        Alert.alert(
          'Sync issue',
          err instanceof Error ? err.message : 'Could not load your ScholarX data.'
        );
      } finally {
        setLoadingData(false);
        setRefreshing(false);
      }
    },
    [user]
  );

  useEffect(() => {
    if (user) {
      void refreshData(false);
    }
  }, [user, refreshData]);

  // Focus ticker
  useEffect(() => {
    if (focusStatus !== 'running') return;
    const id = setInterval(() => {
      const start = segmentStartMsRef.current ?? Date.now();
      setFocusElapsedMs(accumulatedMsRef.current + (Date.now() - start));
    }, 500);
    return () => clearInterval(id);
  }, [focusStatus]);

  const today = todayKey();
  const planDate = addDays(today, planDayOffset);

  const subjectById = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s])),
    [data.subjects]
  );

  const syllabusProgress = useMemo(
    () => getOverallSyllabusProgress(data.chapters),
    [data.chapters]
  );

  const subjectSummaries = useMemo(
    () => getSubjectProgressSummaries(data.subjects, data.chapters),
    [data.subjects, data.chapters]
  );

  const backlogPlan = useMemo(
    () =>
      buildRecoveryPlan({
        tasks: data.tasks,
        subjects: data.subjects,
        chapters: data.chapters,
        dailyAvailableMinutes: data.profile?.dailyAvailableMinutes ?? 240,
        backlogDailyCapMinutes: data.preferences?.backlogDailyCapMinutes ?? 120,
        isPaused: data.preferences?.backlogRecoveryPaused ?? false,
        today,
      }),
    [data.tasks, data.subjects, data.chapters, data.profile, data.preferences, today]
  );

  const recommendations = useMemo(
    () =>
      getStudyRecommendations({
        tasks: data.tasks,
        subjects: data.subjects,
        chapters: data.chapters,
        revisions: data.revisions,
        availableMinutes: Math.max(45, Math.min(180, data.profile?.dailyAvailableMinutes ?? 120)),
        today,
      }),
    [data.tasks, data.subjects, data.chapters, data.revisions, data.profile, today]
  );

  const consistency = useMemo(
    () => buildConsistencySummary(data.activity, data.preferences?.weeklyTargetDays ?? 5, today),
    [data.activity, data.preferences?.weeklyTargetDays, today]
  );

  const todayTasks = useMemo(
    () => data.tasks.filter((t) => t.scheduledDate === today && !t.inBacklog),
    [data.tasks, today]
  );

  const planTasks = useMemo(
    () => data.tasks.filter((t) => t.scheduledDate === planDate && !t.inBacklog),
    [data.tasks, planDate]
  );

  const completedTodayCount = todayTasks.filter((t) => t.status === 'completed').length;

  // Actions
  const handleSaveProfile = async (next: Profile) => {
    const saved = await saveProfileDoc(next);
    setData((prev) => ({ ...prev, profile: saved }));
    showToast('Profile saved');
  };

  const handleSavePrefs = async (next: UserPreferences) => {
    const saved = await savePrefsDoc(next);
    setData((prev) => ({ ...prev, preferences: saved }));
  };

  const handleCreateSubject = async () => {
    if (!user || !newSubjectName.trim()) return;
    setSavingSubject(true);
    try {
      const subj = await createSubjectDoc(
        user.uid,
        newSubjectName,
        newSubjectCode,
        newSubjectColor,
        data.subjects.length
      );
      setData((prev) => ({ ...prev, subjects: [...prev.subjects, subj] }));
      setNewSubjectName('');
      setNewSubjectCode('');
      setSubjectModalOpen(false);
      showToast(`Added ${subj.name}`);
    } catch (err) {
      Alert.alert('Could not add subject', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSavingSubject(false);
    }
  };

  const handleApplyTemplate = async (templateId: string) => {
    if (!user) return;
    const tpl = STARTER_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    setSavingSubject(true);
    try {
      const newSubjects = [...data.subjects];
      const newChapters = [...data.chapters];
      for (const s of tpl.subjects) {
        const subj = await createSubjectDoc(user.uid, s.name, s.code, s.color, newSubjects.length);
        newSubjects.push(subj);
        for (let i = 0; i < s.chapters.length; i++) {
          const c = s.chapters[i];
          const chap = await createChapterDoc(user.uid, {
            subjectId: subj.id,
            title: c.title,
            priority: c.priority,
            examWeightage: c.priority,
            status: 'not_started',
            lectureProgress: 0,
            notesProgress: 0,
            practiceProgress: 0,
            revisionProgress: 0,
            prerequisiteChapterIds: [],
            estimatedHours: Math.max(0.5, Math.min(100, c.estimatedHours)),
            notes: '',
            sortOrder: i,
          });
          newChapters.push(chap);
        }
      }
      setData((prev) => ({ ...prev, subjects: newSubjects, chapters: newChapters }));
      showToast(`${tpl.label} loaded!`);
    } catch (err) {
      Alert.alert('Template failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSavingSubject(false);
    }
  };

  const handleDeleteSubject = (subjectId: string, name: string) => {
    if (!user) return;
    Alert.alert('Remove subject?', `This removes ${name} and its chapters.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteSubjectDoc(user.uid, subjectId);
            await refreshData(true);
            showToast(`Removed ${name}`);
          } catch (err) {
            Alert.alert('Error', err instanceof Error ? err.message : 'Could not delete subject.');
          }
        },
      },
    ]);
  };

  const handleCreateChapter = async () => {
    if (!user || !chapterModalSubjectId || !newChapterTitle.trim()) return;
    setSavingChapter(true);
    try {
      const existingCount = data.chapters.filter((c) => c.subjectId === chapterModalSubjectId).length;
      const chap = await createChapterDoc(user.uid, {
        subjectId: chapterModalSubjectId,
        title: newChapterTitle.trim().slice(0, 140),
        priority: newChapterPriority,
        examWeightage: newChapterPriority,
        status: 'not_started',
        lectureProgress: 0,
        notesProgress: 0,
        practiceProgress: 0,
        revisionProgress: 0,
        prerequisiteChapterIds: [],
        estimatedHours: 5,
        notes: '',
        sortOrder: existingCount,
      });
      setData((prev) => ({ ...prev, chapters: [...prev.chapters, chap] }));
      setNewChapterTitle('');
      setChapterModalSubjectId(null);
      showToast('Chapter added');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not add chapter.');
    } finally {
      setSavingChapter(false);
    }
  };

  const handleBumpChapterPillar = async (
    chapter: Chapter,
    pillar: 'lectureProgress' | 'notesProgress' | 'practiceProgress' | 'revisionProgress'
  ) => {
    const cur = chapter[pillar];
    const nextVal = cur >= 100 ? 0 : Math.min(100, cur + 25);
    const updatedBase: Chapter = {
      ...chapter,
      [pillar]: Math.round(nextVal),
    };
    updatedBase.status = inferChapterStatus(updatedBase);
    try {
      const saved = await updateChapterDoc(updatedBase);
      setData((prev) => ({
        ...prev,
        chapters: prev.chapters.map((c) => (c.id === saved.id ? saved : c)),
      }));
    } catch (err) {
      Alert.alert('Could not update chapter', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const handleCreateTask = async () => {
    if (!user || !newTaskTitle.trim()) return;
    setSavingTask(true);
    try {
      const targetDate = taskModalAsBacklog ? addDays(today, -1) : planDate;
      const duration = Math.max(10, Math.min(480, Math.round(Number(newTaskDuration) || 45)));
      const task = await createTaskDoc(user.uid, {
        subjectId: newTaskSubjectId,
        chapterId: null,
        parentTaskId: null,
        title: newTaskTitle.trim().slice(0, 180),
        taskType: newTaskType,
        durationMinutes: duration,
        priority: newTaskPriority,
        scheduledDate: targetDate,
        originalDate: targetDate,
        status: taskModalAsBacklog ? 'missed' : 'pending',
        notes: '',
        inBacklog: taskModalAsBacklog,
        backlogRecovered: false,
        rescheduleCount: 0,
        completedAt: null,
      });
      setData((prev) => ({ ...prev, tasks: [...prev.tasks, task] }));
      setNewTaskTitle('');
      setTaskModalOpen(false);
      showToast(taskModalAsBacklog ? 'Added to Backlog Recovery' : 'Task added to planner');
    } catch (err) {
      Alert.alert('Could not save task', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSavingTask(false);
    }
  };

  const handleCompleteTask = async (task: StudyTask) => {
    if (!user) return;
    const isCompleting = task.status !== 'completed';
    const wasBacklog = task.inBacklog || task.status === 'missed';
    const next: StudyTask = {
      ...task,
      status: isCompleting ? 'completed' : 'pending',
      backlogRecovered: isCompleting && wasBacklog ? true : task.backlogRecovered,
      completedAt: isCompleting ? new Date().toISOString() : null,
    };
    try {
      const saved = await updateTaskDoc(next);
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === saved.id ? saved : t)),
      }));
      if (isCompleting) {
        await recordActivityDeltaDoc(user.uid, today, {
          tasksCompleted: 1,
          backlogRecovered: wasBacklog ? 1 : 0,
        });
        void refreshData(true);
        showToast(wasBacklog ? 'Backlog task recovered! 🎉' : 'Task completed!');
      }
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not update task.');
    }
  };

  const handleSendToBacklog = async (task: StudyTask) => {
    try {
      const saved = await updateTaskDoc({
        ...task,
        status: 'missed',
        inBacklog: true,
      });
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === saved.id ? saved : t)),
      }));
      showToast('Moved safely to Backlog Recovery');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const handleScheduleBacklogToToday = async (taskId: string) => {
    const task = data.tasks.find((t) => t.id === taskId);
    if (!task) return;
    try {
      const saved = await updateTaskDoc({
        ...task,
        scheduledDate: today,
        status: 'rescheduled',
        inBacklog: false,
        rescheduleCount: Math.min(1000, task.rescheduleCount + 1),
      });
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === saved.id ? saved : t)),
      }));
      showToast('Scheduled for today (original date preserved)');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!user) return;
    try {
      await deleteTaskDoc(user.uid, taskId);
      setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== taskId) }));
      showToast('Task removed');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Try again.');
    }
  };

  // Focus Room handlers
  const handleFocusStart = async () => {
    if (!user) return;
    if (focusStatus === 'paused' && activeSession) {
      segmentStartMsRef.current = Date.now();
      setFocusStatus('running');
      try {
        const saved = await updateFocusSessionDoc({ ...activeSession, status: 'running' });
        setActiveSession(saved);
      } catch {
        // local timer continues safely
      }
      return;
    }

    accumulatedMsRef.current = 0;
    segmentStartMsRef.current = Date.now();
    setFocusElapsedMs(0);
    setFocusStatus('running');
    try {
      const created = await createFocusSessionDoc(user.uid, {
        subjectId: focusSubjectId,
        chapterId: null,
        taskId: null,
        mode: focusMode,
        plannedMinutes: focusMode === 'countdown' ? focusPlannedMins : 0,
        actualSeconds: 0,
        startedAt: new Date().toISOString(),
        endedAt: null,
        status: 'running',
        notes: '',
      });
      setActiveSession(created);
    } catch (err) {
      showToast('Timer started (cloud sync delayed)');
      console.warn('Focus create error', err);
    }
  };

  const handleFocusPause = async () => {
    if (focusStatus !== 'running') return;
    const start = segmentStartMsRef.current ?? Date.now();
    accumulatedMsRef.current += Date.now() - start;
    segmentStartMsRef.current = null;
    setFocusElapsedMs(accumulatedMsRef.current);
    setFocusStatus('paused');
    if (activeSession) {
      try {
        const saved = await updateFocusSessionDoc({
          ...activeSession,
          status: 'paused',
          actualSeconds: Math.round(accumulatedMsRef.current / 1000),
        });
        setActiveSession(saved);
      } catch {
        // keep paused locally
      }
    }
  };

  const handleFocusEnd = async () => {
    if (!user) return;
    let totalMs = accumulatedMsRef.current;
    if (focusStatus === 'running' && segmentStartMsRef.current !== null) {
      totalMs += Date.now() - segmentStartMsRef.current;
    }
    const seconds = Math.round(totalMs / 1000);
    accumulatedMsRef.current = 0;
    segmentStartMsRef.current = null;
    setFocusElapsedMs(0);
    setFocusStatus('idle');

    const finalStatus = seconds >= 5 ? 'completed' : 'cancelled';
    const endedAt = new Date().toISOString();

    if (activeSession) {
      try {
        const saved = await updateFocusSessionDoc({
          ...activeSession,
          status: finalStatus,
          endedAt,
          actualSeconds: seconds,
        });
        setData((prev) => ({
          ...prev,
          focusSessions: [saved, ...prev.focusSessions.filter((s) => s.id !== saved.id)],
        }));
      } catch (err) {
        Alert.alert('Save error', err instanceof Error ? err.message : 'Could not save session.');
      }
    } else if (seconds >= 5) {
      try {
        const created = await createFocusSessionDoc(user.uid, {
          subjectId: focusSubjectId,
          chapterId: null,
          taskId: null,
          mode: focusMode,
          plannedMinutes: focusMode === 'countdown' ? focusPlannedMins : 0,
          actualSeconds: seconds,
          startedAt: new Date(Date.now() - totalMs).toISOString(),
          endedAt,
          status: 'completed',
          notes: '',
        });
        setData((prev) => ({ ...prev, focusSessions: [created, ...prev.focusSessions] }));
      } catch {
        // ignore
      }
    }

    setActiveSession(null);

    if (seconds >= 5) {
      await recordActivityDeltaDoc(user.uid, today, {
        focusedSeconds: seconds,
        sessionsCompleted: 1,
      });
      void refreshData(true);
      showToast(`Saved ${formatCompactSeconds(seconds)} focus session!`);
    } else {
      showToast('Session cancelled (< 5s)');
    }
  };

  const launchFocusPreset = (subjectId: string | null, minutes: number) => {
    setFocusSubjectId(subjectId);
    setFocusMode('countdown');
    setFocusPlannedMins(Math.max(15, Math.min(120, minutes)));
    setTab('focus');
  };

  if (!authReady) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: theme.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ActivityIndicator size="large" color={theme.accent} />
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AuthScreen theme={theme} />
      </>
    );
  }

  const focusElapsedSeconds = Math.floor(focusElapsedMs / 1000);
  const focusTargetSeconds = focusPlannedMins * 60;
  const focusDisplaySeconds =
    focusMode === 'countdown'
      ? Math.max(0, focusTargetSeconds - focusElapsedSeconds)
      : focusElapsedSeconds;

  const firstName = (data.profile?.fullName ?? user.displayName ?? 'Student').split(' ')[0];

  const tabs: Array<{
    key: TabKey;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    activeIcon: keyof typeof Ionicons.glyphMap;
    color: string;
    soft: string;
  }> = [
    { key: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home', color: theme.accent, soft: theme.accentSoft },
    { key: 'syllabus', label: 'Syllabus', icon: 'book-outline', activeIcon: 'book', color: theme.teal, soft: theme.tealSoft },
    { key: 'plan', label: 'Plan', icon: 'calendar-outline', activeIcon: 'calendar', color: theme.sky, soft: theme.skySoft },
    { key: 'backlog', label: 'Backlog', icon: 'refresh-circle-outline', activeIcon: 'refresh-circle', color: theme.coral, soft: theme.coralSoft },
    { key: 'focus', label: 'Focus', icon: 'timer-outline', activeIcon: 'timer', color: theme.rose, soft: theme.roseSoft },
  ];

  const priorityColor = (p: PriorityLevel) =>
    p === 'high' ? { bg: theme.dangerSoft, fg: theme.danger } : p === 'medium' ? { bg: theme.warningSoft, fg: theme.warning } : { bg: theme.surfaceSubtle, fg: theme.textMuted };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }} edges={['top']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Top Header */}
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <LinearGradient
            colors={['#4f46e5', '#ec4899', '#f97316']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.headerLogo}
          >
            <Ionicons name="school" size={18} color="#fff" />
          </LinearGradient>
          <View>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: '900', letterSpacing: -0.3 }}>
              ScholarX
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '600' }}>
              {tabs.find((t) => t.key === tab)?.label}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {focusStatus !== 'idle' && tab !== 'focus' ? (
            <Pressable
              onPress={() => setTab('focus')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                backgroundColor: theme.roseSoft,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 999,
              }}
            >
              <Ionicons name="timer" size={14} color={theme.rose} />
              <Text style={{ color: theme.rose, fontSize: 12, fontWeight: '800' }}>
                {formatDurationSeconds(focusDisplaySeconds)}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => setSettingsOpen(true)}
            style={{
              width: 38,
              height: 38,
              borderRadius: 14,
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderWidth: 1,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="person-circle-outline" size={22} color={theme.accent} />
          </Pressable>
        </View>
      </View>

      {loadingData && !data.profile ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.accent} />
          <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 10 }}>
            Syncing your study workspace…
          </Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: 28 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refreshData(true)}
              tintColor={theme.accent}
            />
          }
        >
          {/* ========== HOME TAB ========== */}
          {tab === 'home' ? (
            <View style={{ gap: 14 }}>
              {announcements.map((ann) => (
                <View
                  key={ann.id}
                  style={{
                    backgroundColor:
                      ann.tone === 'warning'
                        ? theme.warningSoft
                        : ann.tone === 'success'
                          ? theme.successSoft
                          : theme.accentSoft,
                    borderRadius: 16,
                    padding: 12,
                    flexDirection: 'row',
                    gap: 10,
                    alignItems: 'flex-start',
                  }}
                >
                  <Ionicons
                    name="megaphone"
                    size={16}
                    color={
                      ann.tone === 'warning'
                        ? theme.warning
                        : ann.tone === 'success'
                          ? theme.success
                          : theme.accent
                    }
                    style={{ marginTop: 2 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.text, fontSize: 13, fontWeight: '800' }}>
                      {ann.title}
                    </Text>
                    <Text style={{ color: theme.textSecondary, fontSize: 12, marginTop: 2 }}>
                      {ann.message}
                    </Text>
                  </View>
                </View>
              ))}

              {/* Sunrise welcome hero */}
              <LinearGradient
                colors={['#4f46e5', '#0ea5e9', '#14b8a6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.heroCard}
              >
                <Text style={{ color: 'rgba(255,255,255,0.88)', fontSize: 12, fontWeight: '700' }}>
                  {getGreeting()} · {data.profile?.examGoal ?? 'Study Goal'}
                </Text>
                <Text style={{ color: '#fff', fontSize: 24, fontWeight: '900', marginTop: 4 }}>
                  Ready to move forward, {firstName}?
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13, marginTop: 4 }}>
                  {consistency.encouragingMessage}
                </Text>
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                  <Pressable
                    onPress={() => setTab('focus')}
                    style={styles.heroActionPrimary}
                  >
                    <Ionicons name="play" size={14} color="#4f46e5" />
                    <Text style={{ color: '#4f46e5', fontWeight: '800', fontSize: 13 }}>
                      Start Focus
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setTab('backlog')}
                    style={styles.heroActionSecondary}
                  >
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                      Recovery Plan
                    </Text>
                  </Pressable>
                </View>
              </LinearGradient>

              {/* 4 Colourful KPI cards */}
              <View style={styles.kpiGrid}>
                <Pressable style={styles.kpiHalf} onPress={() => setTab('plan')}>
                  <Card theme={theme}>
                    <View style={[styles.kpiIcon, { backgroundColor: theme.skySoft }]}>
                      <Ionicons name="checkbox" size={18} color={theme.sky} />
                    </View>
                    <Text style={{ color: theme.text, fontSize: 20, fontWeight: '900', marginTop: 8 }}>
                      {completedTodayCount}/{todayTasks.length}
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '600' }}>
                      Today’s tasks
                    </Text>
                  </Card>
                </Pressable>
                <Pressable style={styles.kpiHalf} onPress={() => setTab('syllabus')}>
                  <Card theme={theme}>
                    <View style={[styles.kpiIcon, { backgroundColor: theme.tealSoft }]}>
                      <Ionicons name="book" size={18} color={theme.teal} />
                    </View>
                    <Text style={{ color: theme.text, fontSize: 20, fontWeight: '900', marginTop: 8 }}>
                      {syllabusProgress}%
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '600' }}>
                      Syllabus done
                    </Text>
                  </Card>
                </Pressable>
                <Pressable style={styles.kpiHalf} onPress={() => setTab('backlog')}>
                  <Card theme={theme}>
                    <View style={[styles.kpiIcon, { backgroundColor: theme.coralSoft }]}>
                      <Ionicons name="refresh-circle" size={18} color={theme.coral} />
                    </View>
                    <Text style={{ color: theme.text, fontSize: 20, fontWeight: '900', marginTop: 8 }}>
                      {backlogPlan.totalBacklogTasks}
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '600' }}>
                      Backlog queue
                    </Text>
                  </Card>
                </Pressable>
                <Pressable style={styles.kpiHalf} onPress={() => setSettingsOpen(true)}>
                  <Card theme={theme}>
                    <View style={[styles.kpiIcon, { backgroundColor: theme.successSoft }]}>
                      <Ionicons name="leaf" size={18} color={theme.success} />
                    </View>
                    <Text style={{ color: theme.text, fontSize: 20, fontWeight: '900', marginTop: 8 }}>
                      {consistency.activeDaysLast7}/{consistency.weeklyTargetDays}d
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '600' }}>
                      Weekly rhythm
                    </Text>
                  </Card>
                </Pressable>
              </View>

              {/* What should I study next? */}
              <View>
                <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>
                  What should I study next?
                </Text>
                {recommendations.length === 0 ? (
                  <EmptyState
                    theme={theme}
                    icon="sparkles"
                    iconBg={theme.accentSoft}
                    iconColor={theme.accent}
                    title="Your slate is clear!"
                    body="Add subjects in Syllabus or plan a task to get calm, priority-aware suggestions."
                    action={
                      <PrimaryButton
                        theme={theme}
                        label="Set Up Syllabus"
                        icon="book-outline"
                        color={theme.teal}
                        onPress={() => setTab('syllabus')}
                      />
                    }
                  />
                ) : (
                  <View style={{ gap: 10 }}>
                    {recommendations.slice(0, 3).map((rec) => (
                      <Card key={rec.id} theme={theme} style={{ padding: 14 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <View
                            style={{
                              width: 10,
                              height: 36,
                              borderRadius: 99,
                              backgroundColor: rec.subjectColor,
                            }}
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: theme.text, fontSize: 14, fontWeight: '800' }}>
                              {rec.title}
                            </Text>
                            <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
                              {rec.subtitle} · {rec.estimatedMinutes}m
                            </Text>
                            <Text style={{ color: theme.accent, fontSize: 11, fontWeight: '600', marginTop: 3 }}>
                              {rec.reasons[0]}
                            </Text>
                          </View>
                          <PrimaryButton
                            theme={theme}
                            label="Focus"
                            compact
                            icon="play"
                            color={theme.rose}
                            onPress={() => launchFocusPreset(rec.subjectId, rec.estimatedMinutes)}
                          />
                        </View>
                      </Card>
                    ))}
                  </View>
                )}
              </View>

              {/* Today quick tasks */}
              <View>
                <View style={styles.rowBetween}>
                  <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>
                    Today’s Tasks
                  </Text>
                  <Pressable
                    onPress={() => {
                      setPlanDayOffset(0);
                      setTaskModalAsBacklog(false);
                      setNewTaskSubjectId(data.subjects[0]?.id ?? null);
                      setTaskModalOpen(true);
                    }}
                  >
                    <Text style={{ color: theme.sky, fontSize: 13, fontWeight: '800' }}>+ Add</Text>
                  </Pressable>
                </View>
                {todayTasks.length === 0 ? (
                  <Card theme={theme} style={{ marginTop: 8 }}>
                    <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center' }}>
                      No tasks planned for today yet. Tap + Add to plan a realistic session.
                    </Text>
                  </Card>
                ) : (
                  <View style={{ gap: 8, marginTop: 8 }}>
                    {todayTasks.slice(0, 5).map((task) => {
                      const done = task.status === 'completed';
                      const subj = task.subjectId ? subjectById.get(task.subjectId) : undefined;
                      return (
                        <Card key={task.id} theme={theme} style={{ padding: 12 }}>
                          <Pressable
                            onPress={() => void handleCompleteTask(task)}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
                          >
                            <Ionicons
                              name={done ? 'checkmark-circle' : 'ellipse-outline'}
                              size={24}
                              color={done ? theme.success : theme.textMuted}
                            />
                            <View style={{ flex: 1 }}>
                              <Text
                                style={{
                                  color: done ? theme.textMuted : theme.text,
                                  fontSize: 14,
                                  fontWeight: '700',
                                  textDecorationLine: done ? 'line-through' : 'none',
                                }}
                              >
                                {task.title}
                              </Text>
                              <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 2 }}>
                                {subj?.name ?? 'General'} · {task.durationMinutes}m
                              </Text>
                            </View>
                          </Pressable>
                        </Card>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          ) : null}

          {/* ========== SYLLABUS TAB ========== */}
          {tab === 'syllabus' ? (
            <View style={{ gap: 14 }}>
              <Card theme={theme} style={{ backgroundColor: theme.tealSoft, borderColor: 'transparent' }}>
                <View style={styles.rowBetween}>
                  <Text style={{ color: theme.teal, fontSize: 14, fontWeight: '800' }}>
                    Overall Syllabus Progress
                  </Text>
                  <Text style={{ color: theme.teal, fontSize: 20, fontWeight: '900' }}>
                    {syllabusProgress}%
                  </Text>
                </View>
                <View style={{ marginTop: 8 }}>
                  <ProgressBar
                    value={syllabusProgress}
                    trackColor={theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(13,148,136,0.18)'}
                    fillColor={theme.teal}
                    height={10}
                  />
                </View>
                <Text style={{ color: theme.textSecondary, fontSize: 12, marginTop: 8 }}>
                  {data.subjects.length} subjects · {data.chapters.length} chapters. Tap any pillar pill to add +25%.
                </Text>
              </Card>

              <PrimaryButton
                theme={theme}
                label="Add Custom Subject"
                icon="add-circle-outline"
                color={theme.teal}
                onPress={() => setSubjectModalOpen(true)}
              />

              {data.subjects.length === 0 ? (
                <View style={{ gap: 10 }}>
                  <EmptyState
                    theme={theme}
                    icon="library-outline"
                    iconBg={theme.tealSoft}
                    iconColor={theme.teal}
                    title="Start your syllabus"
                    body="Add custom subjects above, or load a starter template to customize."
                  />
                  {STARTER_TEMPLATES.map((tpl) => (
                    <Card key={tpl.id} theme={theme}>
                      <Text style={{ color: theme.text, fontSize: 15, fontWeight: '800' }}>
                        {tpl.label}
                      </Text>
                      <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2, marginBottom: 10 }}>
                        {tpl.description}
                      </Text>
                      <PrimaryButton
                        theme={theme}
                        label={`Load ${tpl.label}`}
                        variant="soft"
                        color={theme.teal}
                        loading={savingSubject}
                        onPress={() => void handleApplyTemplate(tpl.id)}
                      />
                    </Card>
                  ))}
                </View>
              ) : (
                subjectSummaries.map((summary) => {
                  const chaps = data.chapters
                    .filter((c) => c.subjectId === summary.subject.id)
                    .sort((a, b) => a.sortOrder - b.sortOrder);
                  return (
                    <Card key={summary.subject.id} theme={theme} style={{ gap: 10 }}>
                      <View style={styles.rowBetween}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                          <View
                            style={{
                              width: 14,
                              height: 14,
                              borderRadius: 99,
                              backgroundColor: summary.subject.color,
                            }}
                          />
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
                              {summary.subject.name}
                            </Text>
                            <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                              {summary.chapterCount} chapters · {summary.overallProgress}% complete
                            </Text>
                          </View>
                        </View>
                        <Pressable
                          onPress={() => handleDeleteSubject(summary.subject.id, summary.subject.name)}
                          style={{ padding: 6 }}
                        >
                          <Ionicons name="trash-outline" size={18} color={theme.textMuted} />
                        </Pressable>
                      </View>
                      <ProgressBar
                        value={summary.overallProgress}
                        trackColor={theme.surfaceSubtle}
                        fillColor={summary.subject.color}
                      />
                      {chaps.map((ch) => {
                        const pct = getChapterProgress(ch);
                        return (
                          <View
                            key={ch.id}
                            style={{
                              backgroundColor: theme.surfaceSubtle,
                              borderRadius: 14,
                              padding: 12,
                              gap: 8,
                            }}
                          >
                            <View style={styles.rowBetween}>
                              <Text
                                style={{ color: theme.text, fontSize: 13, fontWeight: '700', flex: 1, marginRight: 8 }}
                              >
                                {ch.title}
                              </Text>
                              <Badge
                                label={`${pct}% · ${CHAPTER_STATUS_LABELS[ch.status]}`}
                                bg={ch.status === 'completed' ? theme.successSoft : theme.surface}
                                color={ch.status === 'completed' ? theme.success : theme.textSecondary}
                              />
                            </View>
                            <View style={styles.pillarRow}>
                              {(
                                [
                                  ['lectureProgress', 'Lec'],
                                  ['notesProgress', 'Notes'],
                                  ['practiceProgress', 'Prac'],
                                  ['revisionProgress', 'Rev'],
                                ] as const
                              ).map(([field, label]) => {
                                const val = ch[field];
                                return (
                                  <Pressable
                                    key={field}
                                    onPress={() => void handleBumpChapterPillar(ch, field)}
                                    style={{
                                      flex: 1,
                                      paddingVertical: 6,
                                      borderRadius: 10,
                                      alignItems: 'center',
                                      backgroundColor:
                                        val >= 100
                                          ? theme.successSoft
                                          : val > 0
                                            ? theme.accentSoft
                                            : theme.surface,
                                    }}
                                  >
                                    <Text
                                      style={{
                                        fontSize: 10,
                                        fontWeight: '800',
                                        color:
                                          val >= 100
                                            ? theme.success
                                            : val > 0
                                              ? theme.accentText
                                              : theme.textMuted,
                                      }}
                                    >
                                      {label} {val}%
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          </View>
                        );
                      })}
                      <PrimaryButton
                        theme={theme}
                        label="Add Chapter"
                        variant="outline"
                        compact
                        icon="add"
                        color={summary.subject.color}
                        onPress={() => {
                          setChapterModalSubjectId(summary.subject.id);
                          setNewChapterTitle('');
                        }}
                      />
                    </Card>
                  );
                })
              )}
            </View>
          ) : null}

          {/* ========== PLAN TAB ========== */}
          {tab === 'plan' ? (
            <View style={{ gap: 14 }}>
              <View style={[styles.segment, { backgroundColor: theme.surfaceSubtle }]}>
                {([0, 1] as const).map((offset) => {
                  const active = planDayOffset === offset;
                  return (
                    <Pressable
                      key={offset}
                      onPress={() => setPlanDayOffset(offset)}
                      style={[
                        styles.segmentBtn,
                        active && { backgroundColor: theme.surface },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? theme.sky : theme.textSecondary,
                          fontWeight: '800',
                          fontSize: 13,
                        }}
                      >
                        {offset === 0 ? 'Today' : 'Tomorrow'} ({formatShortDate(addDays(today, offset))})
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <PrimaryButton
                theme={theme}
                label={`Add Task for ${planDayOffset === 0 ? 'Today' : 'Tomorrow'}`}
                icon="add-circle-outline"
                color={theme.sky}
                onPress={() => {
                  setTaskModalAsBacklog(false);
                  setNewTaskSubjectId(data.subjects[0]?.id ?? null);
                  setTaskModalOpen(true);
                }}
              />

              {planTasks.length === 0 ? (
                <EmptyState
                  theme={theme}
                  icon="calendar-outline"
                  iconBg={theme.skySoft}
                  iconColor={theme.sky}
                  title="No tasks planned yet"
                  body="Plan manageable study blocks (30–60m). Unfinished tasks can always move safely to Backlog Recovery."
                />
              ) : (
                planTasks.map((task) => {
                  const subj = task.subjectId ? subjectById.get(task.subjectId) : undefined;
                  const done = task.status === 'completed';
                  const pCol = priorityColor(task.priority);
                  return (
                    <Card key={task.id} theme={theme} style={{ gap: 10 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                        <Pressable onPress={() => void handleCompleteTask(task)}>
                          <Ionicons
                            name={done ? 'checkmark-circle' : 'ellipse-outline'}
                            size={26}
                            color={done ? theme.success : theme.textMuted}
                          />
                        </Pressable>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={{
                              color: done ? theme.textMuted : theme.text,
                              fontSize: 15,
                              fontWeight: '800',
                              textDecorationLine: done ? 'line-through' : 'none',
                            }}
                          >
                            {task.title}
                          </Text>
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                            <Badge label={subj?.name ?? 'General'} bg={theme.surfaceSubtle} color={theme.textSecondary} />
                            <Badge label={`${task.durationMinutes}m`} bg={theme.skySoft} color={theme.sky} />
                            <Badge label={task.priority.toUpperCase()} bg={pCol.bg} color={pCol.fg} />
                          </View>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        {!done ? (
                          <PrimaryButton
                            theme={theme}
                            label="Focus"
                            compact
                            variant="soft"
                            color={theme.rose}
                            icon="play"
                            style={{ flex: 1 }}
                            onPress={() => launchFocusPreset(task.subjectId, task.durationMinutes)}
                          />
                        ) : null}
                        {!done ? (
                          <PrimaryButton
                            theme={theme}
                            label="To Backlog"
                            compact
                            variant="outline"
                            color={theme.coral}
                            style={{ flex: 1 }}
                            onPress={() => void handleSendToBacklog(task)}
                          />
                        ) : null}
                        <Pressable
                          onPress={() => void handleDeleteTask(task.id)}
                          style={{
                            paddingHorizontal: 10,
                            borderRadius: 12,
                            backgroundColor: theme.surfaceSubtle,
                            justifyContent: 'center',
                          }}
                        >
                          <Ionicons name="trash-outline" size={16} color={theme.textMuted} />
                        </Pressable>
                      </View>
                    </Card>
                  );
                })
              )}
            </View>
          ) : null}

          {/* ========== BACKLOG RECOVERY TAB ========== */}
          {tab === 'backlog' ? (
            <View style={{ gap: 14 }}>
              <Card theme={theme} style={{ backgroundColor: theme.coralSoft, borderColor: 'transparent' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="refresh-circle" size={22} color={theme.coral} />
                  <Text style={{ color: theme.coral, fontSize: 16, fontWeight: '900' }}>
                    Backlog Recovery Centre
                  </Text>
                </View>
                <Text style={{ color: theme.textSecondary, fontSize: 12, marginTop: 4, lineHeight: 18 }}>
                  No punishment for missed days. ScholarX calmly breaks large tasks into 45m blocks inside your daily cap.
                </Text>
                <View style={[styles.statRow3, { marginTop: 12 }]}>
                  <View style={styles.statCol}>
                    <Text style={{ color: theme.text, fontSize: 20, fontWeight: '900' }}>
                      {backlogPlan.totalBacklogTasks}
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 11 }}>Pending</Text>
                  </View>
                  <View style={styles.statCol}>
                    <Text style={{ color: theme.coral, fontSize: 20, fontWeight: '900' }}>
                      {backlogPlan.highPriorityCount}
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 11 }}>High Priority</Text>
                  </View>
                  <View style={styles.statCol}>
                    <Text style={{ color: theme.success, fontSize: 20, fontWeight: '900' }}>
                      {backlogPlan.recoveredCount}
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 11 }}>Recovered</Text>
                  </View>
                </View>
              </Card>

              {/* Guardrail controls */}
              {data.preferences ? (
                <Card theme={theme} style={{ gap: 10 }}>
                  <View style={styles.rowBetween}>
                    <View>
                      <Text style={{ color: theme.text, fontSize: 14, fontWeight: '800' }}>
                        Daily Recovery Cap
                      </Text>
                      <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                        Protects your day from overload
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Pressable
                        onPress={() =>
                          void handleSavePrefs({
                            ...data.preferences!,
                            backlogDailyCapMinutes: Math.max(30, data.preferences!.backlogDailyCapMinutes - 15),
                          })
                        }
                        style={[styles.stepBtn, { backgroundColor: theme.surfaceSubtle }]}
                      >
                        <Text style={{ color: theme.text, fontWeight: '900', fontSize: 16 }}>−</Text>
                      </Pressable>
                      <Text style={{ color: theme.coral, fontWeight: '900', fontSize: 14, minWidth: 48, textAlign: 'center' }}>
                        {formatDurationMinutes(data.preferences.backlogDailyCapMinutes)}
                      </Text>
                      <Pressable
                        onPress={() =>
                          void handleSavePrefs({
                            ...data.preferences!,
                            backlogDailyCapMinutes: Math.min(480, data.preferences!.backlogDailyCapMinutes + 15),
                          })
                        }
                        style={[styles.stepBtn, { backgroundColor: theme.surfaceSubtle }]}
                      >
                        <Text style={{ color: theme.text, fontWeight: '900', fontSize: 16 }}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <PrimaryButton
                      theme={theme}
                      label={backlogPlan.isPaused ? 'Resume Recovery' : 'Pause Recovery'}
                      variant="outline"
                      icon={backlogPlan.isPaused ? 'play-outline' : 'pause-outline'}
                      color={theme.coral}
                      compact
                      style={{ flex: 1 }}
                      onPress={() =>
                        void handleSavePrefs({
                          ...data.preferences!,
                          backlogRecoveryPaused: !backlogPlan.isPaused,
                        })
                      }
                    />
                    <PrimaryButton
                      theme={theme}
                      label="Log Backlog Task"
                      icon="add"
                      color={theme.coral}
                      compact
                      style={{ flex: 1 }}
                      onPress={() => {
                        setTaskModalAsBacklog(true);
                        setNewTaskSubjectId(data.subjects[0]?.id ?? null);
                        setTaskModalOpen(true);
                      }}
                    />
                  </View>
                </Card>
              ) : null}

              {backlogPlan.nextActions.length > 0 ? (
                <Card theme={theme} style={{ backgroundColor: theme.accentSoft, borderColor: 'transparent' }}>
                  <Text style={{ color: theme.accentText, fontSize: 12, fontWeight: '800', marginBottom: 4 }}>
                    Calm Next Step
                  </Text>
                  <Text style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 19 }}>
                    {backlogPlan.nextActions[0]}
                  </Text>
                </Card>
              ) : null}

              {backlogPlan.isPaused ? (
                <EmptyState
                  theme={theme}
                  icon="pause-circle-outline"
                  iconBg={theme.warningSoft}
                  iconColor={theme.warning}
                  title="Recovery is paused"
                  body="All your pending tasks remain safe. Focus on today’s core routine and resume whenever ready."
                />
              ) : backlogPlan.items.length === 0 ? (
                <EmptyState
                  theme={theme}
                  icon="checkmark-done-circle"
                  iconBg={theme.successSoft}
                  iconColor={theme.success}
                  title="Backlog is completely clear!"
                  body="Enjoy the breathing room and keep protecting your steady weekly rhythm."
                />
              ) : (
                backlogPlan.items.map((item, idx) => {
                  const rawTask = data.tasks.find((t) => t.id === item.taskId);
                  return (
                    <Card key={`${item.taskId}-${idx}`} theme={theme} style={{ gap: 8 }}>
                      <View style={styles.rowBetween}>
                        <Badge
                          label={formatShortDate(item.suggestedDate)}
                          bg={item.suggestedDate === today ? theme.coralSoft : theme.surfaceSubtle}
                          color={item.suggestedDate === today ? theme.coral : theme.textSecondary}
                        />
                        {item.sessionPartLabel ? (
                          <Badge label={item.sessionPartLabel} bg={theme.violetSoft} color={theme.violet} />
                        ) : null}
                      </View>
                      <Text style={{ color: theme.text, fontSize: 15, fontWeight: '800' }}>
                        {item.title}
                      </Text>
                      <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                        {item.subjectName} · {item.suggestedMinutes}m block · {item.reason}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                        <PrimaryButton
                          theme={theme}
                          label="Schedule Today"
                          compact
                          variant="soft"
                          color={theme.sky}
                          style={{ flex: 1 }}
                          onPress={() => void handleScheduleBacklogToToday(item.taskId)}
                        />
                        <PrimaryButton
                          theme={theme}
                          label="Focus"
                          compact
                          color={theme.rose}
                          icon="play"
                          onPress={() => launchFocusPreset(item.subjectId, item.suggestedMinutes)}
                        />
                        {rawTask ? (
                          <PrimaryButton
                            theme={theme}
                            label="Done"
                            compact
                            color={theme.success}
                            icon="checkmark"
                            onPress={() => void handleCompleteTask(rawTask)}
                          />
                        ) : null}
                      </View>
                    </Card>
                  );
                })
              )}
            </View>
          ) : null}

          {/* ========== FOCUS ROOM TAB ========== */}
          {tab === 'focus' ? (
            <View style={{ gap: 14 }}>
              <View style={[styles.segment, { backgroundColor: theme.surfaceSubtle }]}>
                {(['countdown', 'stopwatch'] as FocusMode[]).map((m) => {
                  const active = focusMode === m;
                  return (
                    <Pressable
                      key={m}
                      disabled={focusStatus !== 'idle'}
                      onPress={() => setFocusMode(m)}
                      style={[
                        styles.segmentBtn,
                        active && { backgroundColor: theme.surface },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? theme.rose : theme.textSecondary,
                          fontWeight: '800',
                          fontSize: 13,
                        }}
                      >
                        {m === 'countdown' ? 'Countdown' : 'Stopwatch'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Card theme={theme} style={{ alignItems: 'center', paddingVertical: 28 }}>
                <View
                  style={[
                    styles.timerRing,
                    {
                      borderColor: focusStatus === 'running' ? theme.rose : theme.roseSoft,
                      backgroundColor: theme.roseSoft,
                    },
                  ]}
                >
                  <Text style={{ color: theme.rose, fontSize: 11, fontWeight: '800', letterSpacing: 1 }}>
                    {focusStatus === 'running'
                      ? 'FOCUSING'
                      : focusStatus === 'paused'
                        ? 'PAUSED'
                        : 'READY'}
                  </Text>
                  <Text style={{ color: theme.text, fontSize: 40, fontWeight: '900', marginTop: 4 }}>
                    {formatDurationSeconds(focusDisplaySeconds)}
                  </Text>
                  <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 4 }}>
                    Elapsed: {formatCompactSeconds(focusElapsedSeconds)}
                  </Text>
                </View>

                {focusMode === 'countdown' && focusStatus === 'idle' ? (
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
                    {[25, 45, 60, 90].map((m) => {
                      const active = focusPlannedMins === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() => setFocusPlannedMins(m)}
                          style={{
                            paddingHorizontal: 14,
                            paddingVertical: 8,
                            borderRadius: 12,
                            backgroundColor: active ? theme.rose : theme.surfaceSubtle,
                          }}
                        >
                          <Text
                            style={{
                              color: active ? '#fff' : theme.textSecondary,
                              fontWeight: '800',
                              fontSize: 12,
                            }}
                          >
                            {m}m
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                {/* Subject selector */}
                {data.subjects.length > 0 && focusStatus === 'idle' ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8, marginTop: 16, paddingHorizontal: 4 }}
                  >
                    <Pressable
                      onPress={() => setFocusSubjectId(null)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 999,
                        backgroundColor: focusSubjectId === null ? theme.accent : theme.surfaceSubtle,
                      }}
                    >
                      <Text
                        style={{
                          color: focusSubjectId === null ? '#fff' : theme.textSecondary,
                          fontSize: 12,
                          fontWeight: '700',
                        }}
                      >
                        General
                      </Text>
                    </Pressable>
                    {data.subjects.map((s) => (
                      <Pressable
                        key={s.id}
                        onPress={() => setFocusSubjectId(s.id)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          borderRadius: 999,
                          backgroundColor: focusSubjectId === s.id ? s.color : theme.surfaceSubtle,
                        }}
                      >
                        <Text
                          style={{
                            color: focusSubjectId === s.id ? '#fff' : theme.textSecondary,
                            fontSize: 12,
                            fontWeight: '700',
                          }}
                        >
                          {s.name}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}

                <View style={{ flexDirection: 'row', gap: 10, marginTop: 22, width: '100%' }}>
                  {focusStatus === 'running' ? (
                    <PrimaryButton
                      theme={theme}
                      label="Pause"
                      icon="pause"
                      color={theme.warning}
                      style={{ flex: 1 }}
                      onPress={() => void handleFocusPause()}
                    />
                  ) : (
                    <PrimaryButton
                      theme={theme}
                      label={focusStatus === 'paused' ? 'Resume' : 'Start Session'}
                      icon="play"
                      color={theme.rose}
                      style={{ flex: 1 }}
                      onPress={() => void handleFocusStart()}
                    />
                  )}
                  {focusStatus !== 'idle' ? (
                    <PrimaryButton
                      theme={theme}
                      label="End & Save"
                      icon="stop"
                      variant="outline"
                      color={theme.success}
                      style={{ flex: 1 }}
                      onPress={() => void handleFocusEnd()}
                    />
                  ) : null}
                </View>

                <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 14, textAlign: 'center' }}>
                  Paused time is excluded automatically. Tracks user-started sessions transparently.
                </Text>
              </Card>

              {/* Recent focus history */}
              <View>
                <View style={styles.rowBetween}>
                  <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
                    Recent Sessions
                  </Text>
                  <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '700' }}>
                    Total: {formatHoursCompact(consistency.totalFocusedSeconds)}
                  </Text>
                </View>
                {data.focusSessions.length === 0 ? (
                  <Card theme={theme} style={{ marginTop: 8 }}>
                    <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center' }}>
                      No saved focus sessions yet. Start your first timer above!
                    </Text>
                  </Card>
                ) : (
                  <View style={{ gap: 8, marginTop: 8 }}>
                    {data.focusSessions.slice(0, 8).map((s) => {
                      const subj = s.subjectId ? subjectById.get(s.subjectId) : undefined;
                      return (
                        <Card key={s.id} theme={theme} style={{ padding: 12 }}>
                          <View style={styles.rowBetween}>
                            <View>
                              <Text style={{ color: theme.text, fontSize: 14, fontWeight: '700' }}>
                                {subj?.name ?? 'General Study'}
                              </Text>
                              <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                                {s.mode} · {s.status}
                              </Text>
                            </View>
                            <Badge
                              label={formatCompactSeconds(s.actualSeconds)}
                              bg={s.status === 'completed' ? theme.roseSoft : theme.surfaceSubtle}
                              color={s.status === 'completed' ? theme.rose : theme.textMuted}
                            />
                          </View>
                        </Card>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          ) : null}
        </ScrollView>
      )}

      {/* Toast */}
      {toast ? (
        <View
          style={{
            position: 'absolute',
            bottom: 84,
            alignSelf: 'center',
            backgroundColor: '#1f2336',
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 999,
          }}
        >
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{toast}</Text>
        </View>
      ) : null}

      {/* Colour-coded 5-tab Bottom Bar */}
      <SafeAreaView
        edges={['bottom']}
        style={{ backgroundColor: theme.surface, borderTopColor: theme.border, borderTopWidth: 1 }}
      >
        <View style={styles.tabBar}>
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <Pressable key={t.key} onPress={() => setTab(t.key)} style={styles.tabBtn}>
                <View
                  style={{
                    width: 44,
                    height: 30,
                    borderRadius: 12,
                    backgroundColor: active ? t.soft : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons
                    name={active ? t.activeIcon : t.icon}
                    size={21}
                    color={active ? t.color : theme.textMuted}
                  />
                </View>
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: active ? '800' : '600',
                    color: active ? t.color : theme.textMuted,
                    marginTop: 2,
                  }}
                >
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>

      {/* Modals */}
      <SettingsModal
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        profile={data.profile}
        preferences={data.preferences}
        activity={data.activity}
        onSaveProfile={handleSaveProfile}
        onSavePrefs={handleSavePrefs}
        onSignOut={() => signOut(fbAuth)}
      />

      <ModalSheet
        visible={subjectModalOpen}
        onClose={() => setSubjectModalOpen(false)}
        title="Add Subject"
        theme={theme}
      >
        <TextField
          theme={theme}
          label="Subject Name"
          value={newSubjectName}
          onChangeText={setNewSubjectName}
          placeholder="e.g. Physics, Biology, Accounts"
        />
        <TextField
          theme={theme}
          label="Short Code (optional)"
          value={newSubjectCode}
          onChangeText={setNewSubjectCode}
          placeholder="e.g. PHY"
          autoCapitalize="characters"
        />
        <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 8 }}>
          Colour
        </Text>
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
          {SUBJECT_COLORS.map((c) => (
            <Pressable
              key={c}
              onPress={() => setNewSubjectColor(c)}
              style={{
                width: 32,
                height: 32,
                borderRadius: 99,
                backgroundColor: c,
                borderWidth: newSubjectColor === c ? 3 : 0,
                borderColor: theme.text,
              }}
            />
          ))}
        </View>
        <PrimaryButton
          theme={theme}
          label="Save Subject"
          color={theme.teal}
          loading={savingSubject}
          onPress={() => void handleCreateSubject()}
        />
      </ModalSheet>

      <ModalSheet
        visible={Boolean(chapterModalSubjectId)}
        onClose={() => setChapterModalSubjectId(null)}
        title="Add Chapter"
        theme={theme}
      >
        <TextField
          theme={theme}
          label="Chapter Title"
          value={newChapterTitle}
          onChangeText={setNewChapterTitle}
          placeholder="e.g. Electrostatics"
        />
        <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 8 }}>
          Priority
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 18 }}>
          {(['low', 'medium', 'high'] as PriorityLevel[]).map((p) => (
            <Pressable
              key={p}
              onPress={() => setNewChapterPriority(p)}
              style={{
                flex: 1,
                paddingVertical: 10,
                borderRadius: 12,
                alignItems: 'center',
                backgroundColor: newChapterPriority === p ? theme.accent : theme.surfaceSubtle,
              }}
            >
              <Text
                style={{
                  color: newChapterPriority === p ? '#fff' : theme.textSecondary,
                  fontWeight: '700',
                  fontSize: 13,
                  textTransform: 'capitalize',
                }}
              >
                {p}
              </Text>
            </Pressable>
          ))}
        </View>
        <PrimaryButton
          theme={theme}
          label="Save Chapter"
          color={theme.teal}
          loading={savingChapter}
          onPress={() => void handleCreateChapter()}
        />
      </ModalSheet>

      <ModalSheet
        visible={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title={taskModalAsBacklog ? 'Log Backlog Task' : 'New Study Task'}
        subtitle={
          taskModalAsBacklog
            ? 'Will be placed into Backlog Recovery calmly'
            : `For ${planDayOffset === 0 ? 'Today' : 'Tomorrow'}`
        }
        theme={theme}
      >
        <TextField
          theme={theme}
          label="Task Title"
          value={newTaskTitle}
          onChangeText={setNewTaskTitle}
          placeholder="e.g. Finish Current Electricity Lecture 2"
        />
        <TextField
          theme={theme}
          label="Duration (minutes)"
          value={newTaskDuration}
          onChangeText={setNewTaskDuration}
          keyboardType="number-pad"
          placeholder="45"
        />
        {data.subjects.length > 0 ? (
          <>
            <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 8 }}>
              Subject
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {data.subjects.map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => setNewTaskSubjectId(s.id)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 12,
                    backgroundColor: newTaskSubjectId === s.id ? s.color : theme.surfaceSubtle,
                  }}
                >
                  <Text
                    style={{
                      color: newTaskSubjectId === s.id ? '#fff' : theme.textSecondary,
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {s.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
        <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 8 }}>
          Type
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {(['study', 'lecture', 'notes', 'practice', 'revision'] as TaskType[]).map((tt) => (
            <Pressable
              key={tt}
              onPress={() => setNewTaskType(tt)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 12,
                backgroundColor: newTaskType === tt ? theme.sky : theme.surfaceSubtle,
              }}
            >
              <Text
                style={{
                  color: newTaskType === tt ? '#fff' : theme.textSecondary,
                  fontSize: 12,
                  fontWeight: '700',
                  textTransform: 'capitalize',
                }}
              >
                {tt}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 8 }}>
          Priority
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 18 }}>
          {(['low', 'medium', 'high'] as PriorityLevel[]).map((p) => (
            <Pressable
              key={p}
              onPress={() => setNewTaskPriority(p)}
              style={{
                flex: 1,
                paddingVertical: 9,
                borderRadius: 12,
                alignItems: 'center',
                backgroundColor: newTaskPriority === p ? theme.coral : theme.surfaceSubtle,
              }}
            >
              <Text
                style={{
                  color: newTaskPriority === p ? '#fff' : theme.textSecondary,
                  fontSize: 12,
                  fontWeight: '700',
                  textTransform: 'capitalize',
                }}
              >
                {p}
              </Text>
            </Pressable>
          ))}
        </View>
        <PrimaryButton
          theme={theme}
          label={taskModalAsBacklog ? 'Add to Backlog' : 'Save Task'}
          color={taskModalAsBacklog ? theme.coral : theme.sky}
          loading={savingTask}
          onPress={() => void handleCreateTask()}
        />
      </ModalSheet>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ScholarXRoot />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerLogo: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    borderRadius: 24,
    padding: 20,
  },
  heroActionPrimary: {
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroActionSecondary: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiHalf: {
    width: '48.4%',
  },
  kpiIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pillarRow: {
    flexDirection: 'row',
    gap: 6,
  },
  segment: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    alignItems: 'center',
  },
  statRow3: {
    flexDirection: 'row',
    gap: 8,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerRing: {
    width: 210,
    height: 210,
    borderRadius: 105,
    borderWidth: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
