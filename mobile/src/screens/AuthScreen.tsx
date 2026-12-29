import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fbAuth } from '../firebase';
import { ensureUserDocs } from '../store';
import type { ScholarXTheme } from '../theme';
import { PrimaryButton, TextField } from '../components/ui';
import { APP_NAME, APP_TAGLINE } from '../shared/constants';
import { isValidEmail, validatePassword } from '../shared/validation';

type AuthMode = 'signin' | 'signup' | 'reset';

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email. Try signing in.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Please choose a password with at least 8 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network issue — check your internet connection and try again.';
    default:
      return err instanceof Error ? err.message : 'Something went wrong. Please try again.';
  }
}

export function AuthScreen({ theme }: { theme: ScholarXTheme }) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setLoading(true);
      try {
        await sendPasswordResetEmail(fbAuth, trimmedEmail);
        setNotice('Password reset link sent! Check your email inbox.');
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    const pwErr = validatePassword(password);
    if (mode === 'signup' && pwErr) {
      setError(pwErr);
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    if (mode === 'signup' && !fullName.trim()) {
      setError('Please enter your name so ScholarX can greet you.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(fbAuth, trimmedEmail, password);
      } else {
        const cred = await createUserWithEmailAndPassword(fbAuth, trimmedEmail, password);
        const cleanName = fullName.trim();
        await updateProfile(cred.user, { displayName: cleanName });
        await ensureUserDocs(cred.user.uid, cred.user.email ?? trimmedEmail, cleanName);
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        >
          <LinearGradient
            colors={['#4f46e5', '#7c3aed', '#ec4899', '#f97316']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            <View style={styles.logoTile}>
              <Ionicons name="school" size={26} color="#ffffff" />
            </View>
            <Text style={styles.heroTitle}>{APP_NAME}</Text>
            <Text style={styles.heroTagline}>{APP_TAGLINE}</Text>
            <View style={styles.pillRow}>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>Backlog Recovery</Text>
              </View>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>Gentle Consistency</Text>
              </View>
            </View>
          </LinearGradient>

          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={[styles.switcher, { backgroundColor: theme.surfaceSubtle }]}>
              {(['signin', 'signup'] as const).map((tab) => {
                const active = mode === tab || (mode === 'reset' && tab === 'signin');
                return (
                  <Pressable
                    key={tab}
                    onPress={() => {
                      setMode(tab);
                      setError(null);
                      setNotice(null);
                    }}
                    style={[
                      styles.switchTab,
                      active && { backgroundColor: theme.surface },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? theme.accent : theme.textSecondary,
                        fontWeight: '700',
                        fontSize: 13,
                      }}
                    >
                      {tab === 'signin' ? 'Sign In' : 'Create Account'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={{ color: theme.text, fontSize: 19, fontWeight: '800', marginBottom: 4 }}>
              {mode === 'signin'
                ? 'Welcome back'
                : mode === 'signup'
                  ? 'Start your calm study plan'
                  : 'Reset your password'}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 16 }}>
              {mode === 'reset'
                ? 'Enter your email and we’ll send a reset link.'
                : 'Synced live with your ScholarX web account.'}
            </Text>

            {mode === 'signup' ? (
              <TextField
                theme={theme}
                label="Full Name"
                value={fullName}
                onChangeText={setFullName}
                placeholder="e.g. Aarav Sharma"
                autoCapitalize="words"
              />
            ) : null}

            <TextField
              theme={theme}
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="student@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            {mode !== 'reset' ? (
              <View>
                <TextField
                  theme={theme}
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder={mode === 'signup' ? 'Minimum 8 characters' : 'Your password'}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  style={styles.eyeBtn}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={theme.textMuted}
                  />
                </Pressable>
              </View>
            ) : null}

            {error ? (
              <View style={[styles.alert, { backgroundColor: theme.dangerSoft }]}>
                <Ionicons name="alert-circle" size={16} color={theme.danger} />
                <Text style={{ color: theme.danger, fontSize: 12, flex: 1, fontWeight: '600' }}>
                  {error}
                </Text>
              </View>
            ) : null}

            {notice ? (
              <View style={[styles.alert, { backgroundColor: theme.successSoft }]}>
                <Ionicons name="checkmark-circle" size={16} color={theme.success} />
                <Text style={{ color: theme.success, fontSize: 12, flex: 1, fontWeight: '600' }}>
                  {notice}
                </Text>
              </View>
            ) : null}

            <PrimaryButton
              theme={theme}
              label={
                mode === 'signin'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Create Free Account'
                    : 'Send Reset Link'
              }
              onPress={handleSubmit}
              loading={loading}
              style={{ marginTop: 4 }}
            />

            <Pressable
              onPress={() => {
                setMode(mode === 'reset' ? 'signin' : 'reset');
                setError(null);
                setNotice(null);
              }}
              style={{ alignItems: 'center', marginTop: 14 }}
            >
              <Text style={{ color: theme.accent, fontSize: 13, fontWeight: '700' }}>
                {mode === 'reset' ? 'Back to Sign In' : 'Forgot password?'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => Linking.openURL('https://scholarx-study.cloud.run')}
              style={[styles.webHint, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border }]}
            >
              <Ionicons name="globe-outline" size={16} color={theme.accent} />
              <Text style={{ color: theme.textSecondary, fontSize: 12, flex: 1 }}>
                Signed up with Google on the web? Open{' '}
                <Text style={{ color: theme.accent, fontWeight: '700' }}>scholarx-study.cloud.run</Text>
                {' '}or use Forgot Password above to set an app password.
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 28,
    padding: 24,
    marginBottom: 18,
  },
  logoTile: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  heroTitle: {
    color: '#ffffff',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  heroTagline: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 14,
    fontWeight: '500',
    marginTop: 4,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
    flexWrap: 'wrap',
  },
  heroPill: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroPillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#1e2240',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  switcher: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    marginBottom: 18,
  },
  switchTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    alignItems: 'center',
  },
  eyeBtn: {
    position: 'absolute',
    right: 12,
    top: 32,
    padding: 6,
  },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  webHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 18,
  },
});
