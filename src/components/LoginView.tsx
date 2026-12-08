import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import {
  logInWithEmailPassword,
  logInWithGoogle,
  requestPasswordReset,
} from '../client/firestoreService';
import { BrandLogo } from './BrandLogo';

interface LoginViewProps {
  onGoToSignUp: () => void;
  onNeedsVerification: () => void;
  onNeedsGoogleRegistration: () => void;
  onAuthenticated: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function LoginView({
  onGoToSignUp,
  onNeedsVerification,
  onNeedsGoogleRegistration,
  onAuthenticated,
  onNotify,
}: LoginViewProps) {
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [infoMsg, setInfoMsg] = useState<string>('');
  const [isBusy, setIsBusy] = useState<boolean>(false);

  // Forgot password panel
  const [showResetForm, setShowResetForm] = useState<boolean>(false);
  const [resetEmail, setResetEmail] = useState<string>('');
  const [isResetting, setIsResetting] = useState<boolean>(false);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    try {
      setIsBusy(true);
      const res = await logInWithEmailPassword(cleanEmail, password);
      if (res.status === 'unverified') {
        const msg = 'Please verify your email address before logging in.';
        setErrorMsg(msg);
        onNotify(msg, 'info');
        onNeedsVerification();
        return;
      }
      onNotify('Signed in to BETH EVENTS UG.', 'success');
      onAuthenticated();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      setErrorMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setInfoMsg('');
    try {
      setIsBusy(true);
      const res = await logInWithGoogle();
      if (res.status === 'unverified') {
        onNeedsVerification();
        return;
      }
      if (res.status === 'needs_signup') {
        onNotify(
          'No BETH EVENTS UG profile found for this Google account. Complete sign up below.',
          'info'
        );
        onNeedsGoogleRegistration();
        return;
      }
      onNotify('Signed in with Google.', 'success');
      onAuthenticated();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setErrorMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    const targetEmail = (resetEmail || email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      setErrorMsg('Enter your registered email address to receive a reset link.');
      return;
    }

    try {
      setIsResetting(true);
      await requestPasswordReset(targetEmail);
      const msg = `Password reset link sent to ${targetEmail}. Check your inbox.`;
      setInfoMsg(msg);
      setShowResetForm(false);
      onNotify(msg, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send reset email.';
      setErrorMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-8">
      <section className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="space-y-3 border-b border-[var(--theme-border)] pb-4">
          <BrandLogo variant="light" size="md" subtitle="Portal Access" />
          <div className="space-y-1 pt-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--theme-accent-text)]">
              <Lock className="w-3.5 h-3.5 text-[var(--theme-accent)]" aria-hidden="true" />
              <span>BETH EVENTS UG Portal Access</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[var(--theme-primary)]">Log in</h1>
            <p className="text-xs text-[var(--theme-ink-muted)]">
              Sign in with your verified BETH EVENTS UG account to open your portal.
            </p>
          </div>
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="li-email"
              className="block text-xs font-semibold text-[var(--theme-ink)] mb-1"
            >
              Email Address *
            </label>
            <input
              id="li-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="li-password"
                className="block text-xs font-semibold text-[var(--theme-ink)]"
              >
                Password *
              </label>
              <button
                type="button"
                onClick={() => {
                  setResetEmail(email);
                  setShowResetForm((prev) => !prev);
                  setErrorMsg('');
                }}
                className="text-xs font-semibold text-[var(--theme-accent-text)] hover:text-[var(--theme-primary)] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                id="li-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] pl-3.5 pr-10 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--theme-ink-muted)] hover:text-[var(--theme-ink)] p-1 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="rounded-xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent-tint)] px-3.5 py-2.5 text-xs font-semibold text-[var(--theme-accent-text)]"
            >
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className="w-full min-h-[48px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 text-white font-bold text-sm py-3 px-4 rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            {isBusy ? 'Signing in...' : 'Log in'}
          </button>
        </form>

        {showResetForm && (
          <form
            onSubmit={handlePasswordReset}
            className="bg-[var(--theme-card-subtle)]/55 border border-[var(--theme-border)] rounded-xl p-4 space-y-3"
            noValidate
          >
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--theme-primary)]">
              <KeyRound className="w-3.5 h-3.5 text-[var(--theme-accent)]" aria-hidden="true" />
              <span>Reset Your Password</span>
            </div>
            <input
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="Enter your registered email"
              aria-label="Password reset email"
              className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-2 text-xs text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowResetForm(false)}
                className="text-xs font-semibold text-[var(--theme-ink-muted)] hover:text-[var(--theme-ink)] px-3 py-1.5 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isResetting}
                className="bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg cursor-pointer"
              >
                {isResetting ? 'Sending...' : 'Send Reset Link'}
              </button>
            </div>
          </form>
        )}

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[var(--theme-border)]" />
          <span className="shrink mx-3 text-[11px] font-medium text-[var(--theme-ink-muted)] uppercase">
            or
          </span>
          <div className="flex-grow border-t border-[var(--theme-border)]" />
        </div>

        <button
          type="button"
          disabled={isBusy}
          onClick={handleGoogleLogin}
          className="w-full min-h-[48px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] disabled:opacity-60 text-[var(--theme-ink)] font-bold text-sm py-3 px-4 rounded-xl transition-colors cursor-pointer"
        >
          Continue with Google
        </button>

        <p className="text-center text-xs text-[var(--theme-ink-muted)]">
          Don&apos;t have an account yet?{' '}
          <button
            type="button"
            onClick={onGoToSignUp}
            className="font-bold text-[var(--theme-accent-text)] hover:text-[var(--theme-primary)] hover:underline cursor-pointer"
          >
            Sign up
          </button>
        </p>
      </section>
    </div>
  );
}
