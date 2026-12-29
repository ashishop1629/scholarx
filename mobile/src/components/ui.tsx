import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ScholarXTheme } from '../theme';

export function Card({
  theme,
  children,
  style,
}: {
  theme: ScholarXTheme;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View
      style={[
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderWidth: 1,
          borderRadius: 20,
          padding: 16,
          shadowColor: theme.isDark ? '#000' : '#1e2240',
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: theme.isDark ? 0.25 : 0.05,
          shadowRadius: 10,
          elevation: 2,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Badge({
  label,
  bg,
  color,
}: {
  label: string;
  bg: string;
  color: string;
}) {
  return (
    <View style={{ backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
      <Text style={{ color, fontSize: 11, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function PrimaryButton({
  theme,
  label,
  onPress,
  loading,
  disabled,
  icon,
  color,
  variant = 'solid',
  compact,
  style,
}: {
  theme: ScholarXTheme;
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  color?: string;
  variant?: 'solid' | 'soft' | 'outline' | 'danger';
  compact?: boolean;
  style?: ViewStyle;
}) {
  const isDisabled = Boolean(disabled || loading);
  let bg = color ?? theme.accent;
  let fg = '#ffffff';
  let borderColor = 'transparent';

  if (variant === 'soft') {
    bg = theme.accentSoft;
    fg = color ?? theme.accentText;
  } else if (variant === 'outline') {
    bg = 'transparent';
    fg = color ?? theme.text;
    borderColor = theme.borderStrong;
  } else if (variant === 'danger') {
    bg = theme.dangerSoft;
    fg = theme.danger;
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'outline' ? 1 : 0,
          borderRadius: compact ? 12 : 14,
          paddingHorizontal: compact ? 12 : 16,
          paddingVertical: compact ? 8 : 12,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          opacity: isDisabled ? 0.55 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={compact ? 15 : 17} color={fg} /> : null}
          <Text style={{ color: fg, fontWeight: '700', fontSize: compact ? 12 : 14 }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function ProgressBar({
  value,
  trackColor,
  fillColor,
  height = 8,
}: {
  value: number;
  trackColor: string;
  fillColor: string;
  height?: number;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <View
      style={{
        height,
        borderRadius: 999,
        backgroundColor: trackColor,
        overflow: 'hidden',
        width: '100%',
      }}
    >
      <View
        style={{
          height: '100%',
          width: `${clamped}%`,
          borderRadius: 999,
          backgroundColor: fillColor,
        }}
      />
    </View>
  );
}

export function EmptyState({
  theme,
  icon,
  iconBg,
  iconColor,
  title,
  body,
  action,
}: {
  theme: ScholarXTheme;
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <Card theme={theme} style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 20 }}>
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 16,
          backgroundColor: iconBg,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 12,
        }}
      >
        <Ionicons name={icon} size={24} color={iconColor} />
      </View>
      <Text style={{ color: theme.text, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>{title}</Text>
      <Text
        style={{
          color: theme.textMuted,
          fontSize: 13,
          textAlign: 'center',
          marginTop: 6,
          lineHeight: 19,
        }}
      >
        {body}
      </Text>
      {action ? <View style={{ marginTop: 16, width: '100%' }}>{action}</View> : null}
    </Card>
  );
}

export function TextField({
  theme,
  label,
  style,
  ...rest
}: {
  theme: ScholarXTheme;
  label: string;
} & TextInputProps) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
        {label}
      </Text>
      <TextInput
        placeholderTextColor={theme.textMuted}
        style={[
          {
            backgroundColor: theme.surfaceSubtle,
            borderColor: theme.border,
            borderWidth: 1,
            borderRadius: 14,
            paddingHorizontal: 14,
            paddingVertical: 11,
            color: theme.text,
            fontSize: 14,
          },
          style,
        ]}
        {...rest}
      />
    </View>
  );
}

export function ModalSheet({
  visible,
  onClose,
  title,
  subtitle,
  theme,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  theme: ScholarXTheme;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalBackdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.modalSheet,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}
        >
          <View style={styles.modalHandleWrap}>
            <View style={{ width: 40, height: 4, borderRadius: 999, backgroundColor: theme.borderStrong }} />
          </View>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontSize: 18, fontWeight: '800' }}>{title}</Text>
              {subtitle ? (
                <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>{subtitle}</Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                backgroundColor: theme.surfaceSubtle,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="close" size={18} color={theme.textSecondary} />
            </Pressable>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 28 }}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 18, 36, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    maxHeight: '88%',
  },
  modalHandleWrap: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
});
