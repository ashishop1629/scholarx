import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  HeartHandshake,
  Info,
  LifeBuoy,
  RefreshCw,
} from 'lucide-react';
import { authService, backendMode } from '../lib/backend';
import { APP_NAME, APP_TAGLINE } from '../shared/constants';
import { isValidEmail, validatePassword } from '../shared/validation';
import { Button } from '../components/ui/Button';

type AuthMode = 'signin' | 'signup' | 'forgot';

export function AuthPage() {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfo(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode !== 'forgot') {
      const pwError = validatePassword(password);
      if (pwError) {
        setError(pwError);
        return;
      }
    }

    if (mode === 'signup' && !fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await authService.signIn({ email, password });
      } else if (mode === 'signup') {
        const res = await authService.signUp({ fullName, email, password });
        if (res.needsEmailConfirmation) {
          setInfo('Check your inbox to confirm your email address, then sign in.');
          setMode('signin');
        }
      } else {
        await authService.sendPasswordReset(email);
        setInfo('Password reset link sent. Please check your email inbox.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfo(null);
    try {
      await authService.signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in is unavailable right now.';
      if (
        msg.includes('popup-blocked') ||
        msg.includes('popup-closed-by-user') ||
        msg.includes('cancelled-popup-request') ||
        msg.includes('unauthorized-domain')
      ) {
        setError(
          'Google sign-in popup was blocked or closed. Please allow popups or open ScholarX directly in a browser tab.'
        );
      } else {
        setError(msg);
      }
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--sx-bg)] flex items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-5xl gap-8 lg:grid-cols-2 lg:items-center">
        {/* Left — calm product intro */}
        <section className="space-y-6 px-2">
          <div className="inline-flex items-center gap-2.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--sx-accent)] text-white shadow-sm">
              <GraduationCap className="h-6 w-6" />
            </span>
            <div>
              <div className="text-xl font-bold tracking-tight">{APP_NAME}</div>
              <div className="text-xs text-[var(--sx-text-muted)]">Academic Productivity Platform</div>
            </div>
          </div>

          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            {APP_TAGLINE}
          </h1>

          <p className="max-w-md text-base text-[var(--sx-text-secondary)]">
            Built for CBSE Class 11–12, JEE, and NEET students. Organise your syllabus, plan realistic study days,
            and recover pending backlogs without burnout.
          </p>

          <ul className="space-y-3.5 pt-2">
            {[
              {
                icon: LifeBuoy,
                title: 'Backlog Recovery Centre',
                text: 'Splits large pending chapters into calm daily blocks that fit your actual time.',
              },
              {
                icon: HeartHandshake,
                title: 'Supportive Consistency Engine',
                text: 'Tracks active days and steady progress without punishing breaks or resetting history.',
              },
              {
                icon: RefreshCw,
                title: 'Syllabus, Focus & Revision Connected',
                text: 'Track lectures, notes, practice, revision queues, and real elapsed focus time in one place.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--sx-accent-soft)] text-[var(--sx-accent)]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold">{item.title}</div>
                    <div className="text-sm text-[var(--sx-text-muted)]">{item.text}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Right — Auth card */}
        <section className="sx-card p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight">
              {mode === 'signin'
                ? 'Welcome back'
                : mode === 'signup'
                  ? 'Create your ScholarX account'
                  : 'Reset your password'}
            </h2>
            <p className="mt-1 text-sm text-[var(--sx-text-muted)]">
              {mode === 'signin'
                ? 'Sign in to continue your study plan and progress.'
                : mode === 'signup'
                  ? 'Start with a clean personal workspace — zero fake sample data.'
                  : 'Enter your email address and we will send a password reset link.'}
            </p>
          </div>

          {backendMode === 'local' && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-[var(--sx-accent-soft)] p-3.5 text-xs text-[var(--sx-accent-text)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong>Local Preview Mode:</strong> Supabase credentials (
                <code className="font-mono">VITE_SUPABASE_URL</code> &amp;{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>) are not configured yet. Your account and
                data persist privately in this browser so you can test every feature right away.
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl bg-[var(--sx-danger-soft)] p-3 text-sm text-[var(--sx-danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div
              role="status"
              className="mb-4 flex items-start gap-2 rounded-xl bg-[var(--sx-success-soft)] p-3 text-sm text-[var(--sx-success)]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-fullname" className="mb-1.5 block text-sm font-medium">
                  Full name
                </label>
                <input
                  id="auth-fullname"
                  name="full-name"
                  type="text"
                  autoComplete="name"
                  enterKeyHint="next"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="sx-input"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-sm font-medium">
                Email address
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint={mode === 'forgot' ? 'done' : 'next'}
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="you@example.com"
                className="sx-input"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="auth-password" className="block text-sm font-medium">
                    Password
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-medium text-[var(--sx-accent)] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    name={mode === 'signup' ? 'new-password' : 'current-password'}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    minLength={8}
                    enterKeyHint="done"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                    aria-describedby={mode === 'signup' ? 'pw-hint' : undefined}
                    className="sx-input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--sx-text-muted)] hover:bg-[var(--sx-surface-subtle)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {mode === 'signup' && (
                  <p id="pw-hint" className="mt-1 text-xs text-[var(--sx-text-muted)]">
                    Use 8 or more characters. Password managers and pasting are supported.
                  </p>
                )}
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={submitting}>
              {submitting
                ? 'Please wait…'
                : mode === 'signin'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
            </Button>
          </form>

          {mode !== 'forgot' && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-[var(--sx-text-muted)]">
                <span className="h-px flex-1 bg-[var(--sx-border)]" />
                <span>or</span>
                <span className="h-px flex-1 bg-[var(--sx-border)]" />
              </div>

              <Button
                variant="secondary"
                size="md"
                className="w-full"
                onClick={() => void handleGoogleSignIn()}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.74 12.27c0-.85-.07-1.68-.22-2.48H12v4.69h6.6a5.64 5.64 0 0 1-2.44 3.7v3.07h3.95c2.31-2.13 3.63-5.26 3.63-8.98Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.3 0 6.08-1.09 8.1-2.95l-3.95-3.07c-1.1.74-2.5 1.18-4.15 1.18-3.2 0-5.9-2.16-6.87-5.06H1.05v3.17A12 12 0 0 0 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.13 14.1a7.2 7.2 0 0 1 0-4.2V6.73H1.05a12 12 0 0 0 0 10.54l4.08-3.17Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.1 15.3 0 12 0A12 12 0 0 0 1.05 6.73l4.08 3.17C6.1 6.91 8.8 4.75 12 4.75Z"
                  />
                </svg>
                Continue with Google
              </Button>
            </>
          )}

          <div className="mt-6 text-center text-sm text-[var(--sx-text-secondary)]">
            {mode === 'signin' && (
              <>
                New to ScholarX?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-[var(--sx-accent)] hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            )}
            {mode === 'signup' && (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-semibold text-[var(--sx-accent)] hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            )}
            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="font-semibold text-[var(--sx-accent)] hover:underline cursor-pointer"
              >
                Back to sign in
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
