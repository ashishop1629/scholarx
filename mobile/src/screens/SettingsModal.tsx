import React, { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ScholarXTheme } from '../theme';
import { Card, ModalSheet, PrimaryButton, ProgressBar, TextField } from '../components/ui';
import {
  CLASS_LEVELS,
  EDUCATION_BOARDS,
  EXAM_GOALS,
} from '../shared/constants';
import { buildConsistencySummary } from '../shared/engines/consistencyEngine';
import { formatHoursCompact } from '../shared/dateUtils';
import type {
  ClassLevel,
  EducationBoard,
  ExamGoal,
  Profile,
  StudyActivity,
  ThemePreference,
  UserPreferences,
} from '../shared/types';

export function SettingsModal({
  visible,
  onClose,
  theme,
  profile,
  preferences,
  activity,
  onSaveProfile,
  onSavePrefs,
  onSignOut,
}: {
  visible: boolean;
  onClose: () => void;
  theme: ScholarXTheme;
  profile: Profile | null;
  preferences: UserPreferences | null;
  activity: StudyActivity[];
  onSaveProfile: (next: Profile) => Promise<void>;
  onSavePrefs: (next: UserPreferences) => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const [nameDraft, setNameDraft] = useState(profile?.fullName ?? '');
  const [dailyMins, setDailyMins] = useState(String(profile?.dailyAvailableMinutes ?? 240));
  const [board, setBoard] = useState<EducationBoard>(profile?.educationBoard ?? 'CBSE');
  const [classLevel, setClassLevel] = useState<ClassLevel>(profile?.classLevel ?? 'Class 12');
  const [examGoal, setExamGoal] = useState<ExamGoal>(profile?.examGoal ?? 'Boards + JEE');
  const [saving, setSaving] = useState(false);

  const consistency = useMemo(
    () => buildConsistencySummary(activity, preferences?.weeklyTargetDays ?? 5),
    [activity, preferences?.weeklyTargetDays]
  );

  // Sync local drafts when modal opens with updated profile
  React.useEffect(() => {
    if (visible && profile) {
      setNameDraft(profile.fullName);
      setDailyMins(String(profile.dailyAvailableMinutes));
      setBoard(profile.educationBoard);
      setClassLevel(profile.classLevel);
      setExamGoal(profile.examGoal);
    }
  }, [visible, profile]);

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      const parsedMins = Math.max(30, Math.min(960, Math.round(Number(dailyMins) || 240)));
      await onSaveProfile({
        ...profile,
        fullName: (nameDraft.trim() || profile.fullName).slice(0, 120),
        dailyAvailableMinutes: parsedMins,
        educationBoard: board,
        classLevel,
        examGoal,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const levelColor = (level: 0 | 1 | 2 | 3 | 4): string => {
    if (theme.isDark) {
      return ['#22253a', '#164e3e', '#047857', '#10b981', '#34d399'][level];
    }
    return ['#ece9e1', '#bbf7d0', '#4ade80', '#10b981', '#047857'][level];
  };

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title="Rhythm & Settings"
      subtitle={profile?.email ?? ''}
      theme={theme}
    >
      {/* Gentle Consistency Summary */}
      <Card theme={theme} style={{ backgroundColor: theme.successSoft, borderColor: 'transparent', marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="leaf" size={16} color={theme.success} />
            <Text style={{ color: theme.success, fontSize: 13, fontWeight: '800' }}>
              {consistency.currentRhythmLabel}
            </Text>
          </View>
          <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700' }}>
            {consistency.activeDaysLast7}/{consistency.weeklyTargetDays} days this week
          </Text>
        </View>
        <Text style={{ color: theme.textSecondary, fontSize: 12, lineHeight: 17, marginBottom: 10 }}>
          {consistency.encouragingMessage}
        </Text>
        <ProgressBar
          value={consistency.weeklyTargetProgressPercent}
          trackColor={theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(5,150,105,0.18)'}
          fillColor={theme.success}
        />
        <View style={styles.statRow}>
          <View style={styles.statBox}>
            <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
              {consistency.totalActiveDays}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 11 }}>Active Days</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
              {formatHoursCompact(consistency.totalFocusedSeconds)}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 11 }}>Focused</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
              {consistency.totalTasksCompleted}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 11 }}>Tasks Done</Text>
          </View>
        </View>

        {/* 12-week compact heatmap */}
        <Text style={{ color: theme.textMuted, fontSize: 10, fontWeight: '700', marginTop: 12, marginBottom: 6 }}>
          LAST 12 WEEKS (HISTORY ALWAYS PRESERVED)
        </Text>
        <View style={styles.heatmap}>
          {consistency.calendar84Days.map((cell) => (
            <View
              key={cell.date}
              style={{
                width: 12,
                height: 12,
                borderRadius: 3,
                backgroundColor: levelColor(cell.level),
                borderWidth: cell.isToday ? 1.5 : 0,
                borderColor: cell.isToday ? theme.accent : 'transparent',
              }}
            />
          ))}
        </View>
      </Card>

      {/* Theme Selector */}
      {preferences ? (
        <View style={{ marginBottom: 14 }}>
          <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 8 }}>
            Appearance
          </Text>
          <View style={styles.chipRow}>
            {(['system', 'light', 'dark'] as ThemePreference[]).map((opt) => {
              const active = preferences.theme === opt;
              return (
                <Pressable
                  key={opt}
                  onPress={() => onSavePrefs({ ...preferences, theme: opt })}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? theme.accent : theme.surfaceSubtle,
                      borderColor: active ? theme.accent : theme.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#fff' : theme.textSecondary, fontSize: 12, fontWeight: '700' }}>
                    {opt === 'system' ? 'Auto' : opt === 'light' ? 'Warm Light' : 'Cozy Dark'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700', marginTop: 14, marginBottom: 8 }}>
            Weekly Study Goal (Days / Week)
          </Text>
          <View style={styles.chipRow}>
            {[3, 4, 5, 6, 7].map((d) => {
              const active = preferences.weeklyTargetDays === d;
              return (
                <Pressable
                  key={d}
                  onPress={() => onSavePrefs({ ...preferences, weeklyTargetDays: d })}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? theme.success : theme.surfaceSubtle,
                      borderColor: active ? theme.success : theme.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#fff' : theme.textSecondary, fontSize: 12, fontWeight: '700' }}>
                    {d}d
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Profile Editor */}
      <TextField
        theme={theme}
        label="Your Name"
        value={nameDraft}
        onChangeText={setNameDraft}
        placeholder="Full name"
      />
      <TextField
        theme={theme}
        label="Daily Available Study Time (minutes)"
        value={dailyMins}
        onChangeText={setDailyMins}
        keyboardType="number-pad"
        placeholder="240"
      />

      <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
        Board
      </Text>
      <View style={[styles.chipRow, { marginBottom: 12 }]}>
        {EDUCATION_BOARDS.map((b) => (
          <Pressable
            key={b}
            onPress={() => setBoard(b)}
            style={[
              styles.chip,
              {
                backgroundColor: board === b ? theme.accentSoft : theme.surfaceSubtle,
                borderColor: board === b ? theme.accent : theme.border,
              },
            ]}
          >
            <Text style={{ color: board === b ? theme.accentText : theme.textSecondary, fontSize: 12, fontWeight: '700' }}>
              {b}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
        Class
      </Text>
      <View style={[styles.chipRow, { marginBottom: 12 }]}>
        {CLASS_LEVELS.map((c) => (
          <Pressable
            key={c}
            onPress={() => setClassLevel(c)}
            style={[
              styles.chip,
              {
                backgroundColor: classLevel === c ? theme.accentSoft : theme.surfaceSubtle,
                borderColor: classLevel === c ? theme.accent : theme.border,
              },
            ]}
          >
            <Text style={{ color: classLevel === c ? theme.accentText : theme.textSecondary, fontSize: 12, fontWeight: '700' }}>
              {c}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
        Goal
      </Text>
      <View style={[styles.chipRow, { marginBottom: 16 }]}>
        {EXAM_GOALS.map((g) => (
          <Pressable
            key={g}
            onPress={() => setExamGoal(g)}
            style={[
              styles.chip,
              {
                backgroundColor: examGoal === g ? theme.accentSoft : theme.surfaceSubtle,
                borderColor: examGoal === g ? theme.accent : theme.border,
              },
            ]}
          >
            <Text style={{ color: examGoal === g ? theme.accentText : theme.textSecondary, fontSize: 12, fontWeight: '700' }}>
              {g}
            </Text>
          </Pressable>
        ))}
      </View>

      <PrimaryButton theme={theme} label="Save Profile" onPress={handleSave} loading={saving} icon="checkmark" />

      <PrimaryButton
        theme={theme}
        label="Open Full Web App (Analytics, Revisions & Admin)"
        variant="soft"
        icon="globe-outline"
        onPress={() => Linking.openURL('https://scholarx-study.cloud.run')}
        style={{ marginTop: 10 }}
      />

      <PrimaryButton
        theme={theme}
        label="Sign Out"
        variant="danger"
        icon="log-out-outline"
        onPress={async () => {
          onClose();
          await onSignOut();
        }}
        style={{ marginTop: 10 }}
      />

      <Text style={{ color: theme.textMuted, fontSize: 11, textAlign: 'center', marginTop: 14 }}>
        ScholarX Android v1.0.0 · Native React Native App
      </Text>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  statRow: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 8,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  heatmap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
});
