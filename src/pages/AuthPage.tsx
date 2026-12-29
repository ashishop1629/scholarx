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
  Sparkles,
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
    <div className="min-h-dvh flex items-center justify-center px-4 py-8 sm:py-12">
      <div className="grid w-full max-w-5xl gap-6 lg:grid-cols-2 lg:items-stretch">
        {/* Left — warm, joyful, welcoming hero panel */}
        <section className="sx-sunrise flex flex-col justify-between p-7 sm:p-10 text-white">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm text-white shadow-sm">
                <GraduationCap className="h-6 w-6" />
              </span>
              <div>
                <div className="text-xl font-extrabold tracking-tight">{APP_NAME}</div>
                <div className="text-xs text-white/85">Warm, simple study companion</div>
              </div>
            </div>

            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
              {APP_TAGLINE}
            </h1>

            <p className="max-w-md text-base leading-relaxed text-white/90">
              A calm, friendly space for Class 11–12, JEE, and NEET students to organise chapters,
              plan realistic days, and recover pending backlogs without stress.
            </p>
          </div>

          <ul className="mt-8 space-y-3">
            {[
              {
                icon: LifeBuoy,
                title: 'Gentle Backlog Recovery',
                text: 'Breaks big pending chapters into easy daily blocks.',
              },
              {
                icon: HeartHandshake,
                title: 'No Punishing Streaks',
                text: 'Missed a day? Pick right back up with your history safe.',
              },
              {
                icon: RefreshCw,
                title: 'All-in-One Simplicity',
                text: 'Syllabus, Focus timer, Revision queue, and synced cloud data.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl bg-white/14 p-3.5 backdrop-blur-sm"
                >
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20 text-white">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-white">{item.title}</div>
                    <div className="text-xs text-white/85">{item.text}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Right — clean, inviting auth card */}
        <section className="sx-card flex flex-col justify-center p-6 sm:p-9">
          <div className="mb-6">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--sx-accent-soft)] px-3 py-1 text-xs font-bold text-[var(--sx-accent-text)]">
              <Sparkles className="h-3.5 w-3.5" />
              Welcome to {APP_NAME}
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight">
              {mode === 'signin'
                ? 'Good to see you again!'
                : mode === 'signup'
                  ? 'Let’s set up your space'
                  : 'Reset your password'}
            </h2>
            <p className="mt-1 text-sm text-[var(--sx-text-muted)]">
              {mode === 'signin'
                ? 'Sign in to jump straight back into your study plan.'
                : mode === 'signup'
                  ? 'Create your free account — simple, clean, and synced across devices.'
                  : 'Enter your email and we’ll send a reset link.'}
            </p>
          </div>

          {backendMode === 'local' && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl bg-[var(--sx-sky-soft)] p-3.5 text-xs text-[var(--sx-sky)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong>Local Preview Mode:</strong> Your account and data are stored privately in this browser.
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-2xl bg-[var(--sx-danger-soft)] p-3.5 text-sm font-medium text-[var(--sx-danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div
              role="status"
              className="mb-4 flex items-start gap-2 rounded-2xl bg-[var(--sx-success-soft)] p-3.5 text-sm font-medium text-[var(--sx-success)]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-fullname" className="mb-1.5 block text-sm font-semibold">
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
                  placeholder="Your name"
                  className="sx-input"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1.5 block text-sm font-semibold">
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
                  <label htmlFor="auth-password" className="block text-sm font-semibold">
                    Password
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-semibold text-[var(--sx-accent)] hover:underline cursor-pointer"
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
                    className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-xl text-[var(--sx-text-muted)] hover:bg-[var(--sx-surface-subtle)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {mode === 'signup' && (
                  <p id="pw-hint" className="mt-1 text-xs text-[var(--sx-text-muted)]">
                    Use 8 or more characters.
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
                    ? 'Create Free Account'
                    : 'Send Reset Link'}
            </Button>
          </form>

          {mode !== 'forgot' && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs font-medium text-[var(--sx-text-muted)]">
                <span className="h-px flex-1 bg-[var(--sx-border)]" />
                <span>or continue with</span>
                <span className="h-px flex-1 bg-[var(--sx-border)]" />
              </div>

              <Button
                variant="secondary"
                size="lg"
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
                New here?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-bold text-[var(--sx-accent)] hover:underline cursor-pointer"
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
                  className="font-bold text-[var(--sx-accent)] hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            )}
            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="font-bold text-[var(--sx-accent)] hover:underline cursor-pointer"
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
