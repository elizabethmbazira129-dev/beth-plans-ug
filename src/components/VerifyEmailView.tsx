import { useState } from 'react';
import type { User } from 'firebase/auth';
import { MailCheck, RefreshCw } from 'lucide-react';
import {
  refreshEmailVerification,
  resendVerificationEmail,
  signOutUser,
} from '../client/firestoreService';
import { BrandLogo } from './BrandLogo';

interface VerifyEmailViewProps {
  user: User;
  onVerified: () => void;
  onBackToLogin: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function VerifyEmailView({
  user,
  onVerified,
  onBackToLogin,
  onNotify,
}: VerifyEmailViewProps) {
  const [isResending, setIsResending] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  const handleResend = async () => {
    try {
      setIsResending(true);
      await resendVerificationEmail(user);
      onNotify(`Verification link resent to ${user.email}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to resend email.', 'error');
    } finally {
      setIsResending(false);
    }
  };

  const handleCheck = async () => {
    try {
      setIsChecking(true);
      const verified = await refreshEmailVerification(user);
      if (verified) {
        onNotify('Email verified. Redirecting to your portal...', 'success');
        onVerified();
      } else {
        onNotify('Email is not verified yet. Please click the link in your inbox.', 'info');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to check status.', 'error');
    } finally {
      setIsChecking(false);
    }
  };

  const handleSignOutToLogin = async () => {
    await signOutUser();
    onBackToLogin();
  };

  return (
    <div className="max-w-lg mx-auto py-10">
      <section className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-8 space-y-5 shadow-sm">
        <BrandLogo variant="light" size="sm" />
        <div className="flex items-center gap-3 border-b border-[var(--theme-border)] pb-4 text-[var(--theme-accent)]">
          <MailCheck className="w-6 h-6 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--theme-accent-text)]">
              Step Required
            </p>
            <h1 className="text-xl font-extrabold text-[var(--theme-primary)]">
              Verify your email address
            </h1>
          </div>
        </div>

        <p className="text-sm text-[var(--theme-ink-muted)] leading-relaxed">
          We sent a verification link to{' '}
          <span className="font-semibold text-[var(--theme-ink)]">{user.email}</span>. Portal access
          is blocked until you verify your email address.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={isChecking}
            onClick={handleCheck}
            className="min-h-[44px] inline-flex items-center gap-2 bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 text-white text-xs font-bold px-5 py-3 rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isChecking ? 'Checking...' : "I've verified — Continue"}</span>
          </button>

          <button
            type="button"
            disabled={isResending}
            onClick={handleResend}
            className="min-h-[44px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] disabled:opacity-60 text-[var(--theme-ink)] text-xs font-bold px-4 py-3 rounded-xl transition-colors cursor-pointer"
          >
            {isResending ? 'Sending...' : 'Resend verification email'}
          </button>
        </div>

        <div className="pt-3 border-t border-[var(--theme-border)]">
          <button
            type="button"
            onClick={handleSignOutToLogin}
            className="text-xs font-semibold text-[var(--theme-accent-text)] hover:text-[var(--theme-primary)] underline cursor-pointer"
          >
            Sign out &amp; return to Log in
          </button>
        </div>
      </section>
    </div>
  );
}
