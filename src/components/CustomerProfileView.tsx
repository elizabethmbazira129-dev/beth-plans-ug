import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { KeyRound, Lock, ShieldCheck, UserRound } from 'lucide-react';
import {
  customerUpdateOwnProfile,
  normalizeUgandaPhone,
  requestPasswordReset,
} from '../client/firestoreService';
import { DISTRICTS, safeArray, type District, type UserAccount } from '../shared/types';
import { BrandLogo } from './BrandLogo';

interface CustomerProfileViewProps {
  user: User;
  userAccount: UserAccount | null | undefined;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function CustomerProfileView({
  user,
  userAccount,
  onNotify,
}: CustomerProfileViewProps) {
  const [name, setName] = useState<string>(userAccount?.name || user.displayName || '');
  const [phone, setPhone] = useState<string>(userAccount?.phone || '+256 ');
  const [district, setDistrict] = useState<District>(userAccount?.district || 'Kampala');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [resetSentMsg, setResetSentMsg] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSendingReset, setIsSendingReset] = useState<boolean>(false);

  useEffect(() => {
    if (!userAccount) return;
    setName(userAccount.name || '');
    setPhone(userAccount.phone || '+256 ');
    if (safeArray(DISTRICTS).includes(userAccount.district)) {
      setDistrict(userAccount.district);
    }
  }, [userAccount]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setErrorMsg('Full name must be at least 2 characters.');
      return;
    }

    try {
      normalizeUgandaPhone(phone);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Phone number must be in Uganda +256 format (e.g. +256 772 123 456).'
      );
      return;
    }

    if (!safeArray(DISTRICTS).includes(district)) {
      setErrorMsg('Please select a valid Ugandan district.');
      return;
    }

    try {
      setIsSaving(true);
      await customerUpdateOwnProfile(user, {
        name: cleanName,
        phone: phone.trim(),
        district,
      });
      onNotify('Profile updated successfully.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save profile.';
      setErrorMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendResetEmail = async () => {
    const targetEmail = (userAccount?.email || user.email || '').trim().toLowerCase();
    if (!targetEmail) {
      onNotify('No email address found on this account.', 'error');
      return;
    }
    setErrorMsg('');
    setResetSentMsg('');
    try {
      setIsSendingReset(true);
      await requestPasswordReset(targetEmail);
      const msg = `Password reset email sent to ${targetEmail}. Check your inbox.`;
      setResetSentMsg(msg);
      onNotify(msg, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send password reset email.';
      setErrorMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setIsSendingReset(false);
    }
  };

  const displayEmail = userAccount?.email || user.email || 'Verified account';
  const displayRole = userAccount?.role || 'customer';
  const displayStatus = userAccount?.status || 'active';

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="space-y-2">
        <BrandLogo variant="light" size="sm" subtitle="Customer Account" />
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--theme-primary)]">
          Profile
        </h1>
        <p className="text-xs sm:text-sm text-[var(--theme-ink-muted)]">
          Update your contact name, Uganda phone number, and default district, or request a
          password reset link.
        </p>
      </div>

      {/* Editable Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        noValidate
        className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-[var(--theme-border)]">
          <div className="w-11 h-11 rounded-xl bg-[var(--theme-card-subtle)] border border-[var(--theme-border)] text-[var(--theme-accent)] flex items-center justify-center shrink-0">
            <UserRound className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[var(--theme-primary)]">Personal Details</h2>
            <p className="text-xs text-[var(--theme-ink-muted)]">
              Email, role, and account status are locked and cannot be edited here.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label
              htmlFor="profile-name"
              className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
            >
              Full Name *
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
              required
              maxLength={100}
              className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="profile-phone"
              className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
            >
              Phone Number (Uganda +256) *
            </label>
            <input
              id="profile-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+256 772 123 456"
              required
              className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm font-mono-tabular text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="profile-district"
              className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
            >
              Default District *
            </label>
            <select
              id="profile-district"
              value={district}
              onChange={(e) => setDistrict(e.target.value as District)}
              className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
            >
              {safeArray(DISTRICTS).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Read-only Security Fields (Email, Role, Status) */}
        <div className="bg-[var(--theme-card-subtle)]/45 border border-[var(--theme-border)] rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--theme-primary)]">
            <Lock className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]" aria-hidden="true" />
            <span>Protected Account Fields (Read-Only)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="sm:col-span-1">
              <p className="text-[var(--theme-ink-muted)]">Email</p>
              <p className="font-semibold text-[var(--theme-ink)] truncate mt-0.5">
                {displayEmail}
              </p>
            </div>
            <div>
              <p className="text-[var(--theme-ink-muted)]">Role</p>
              <p className="font-semibold capitalize text-[var(--theme-ink)] mt-0.5">
                {displayRole}
              </p>
            </div>
            <div>
              <p className="text-[var(--theme-ink-muted)]">Status</p>
              <p className="font-semibold capitalize text-[var(--theme-primary)] mt-0.5">
                {displayStatus}
              </p>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--theme-border)]">
          <div className="flex items-center gap-2 text-xs text-[var(--theme-ink-muted)]">
            <ShieldCheck className="w-4 h-4 text-[var(--theme-accent)] shrink-0" aria-hidden="true" />
            <span>Changes apply only to name, phone, and district.</span>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="min-h-[48px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 text-white text-sm font-bold px-6 py-3 rounded-xl shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSaving ? 'Saving Profile...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Password Reset Card */}
      <section className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--theme-accent-btn)] text-white flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-[var(--theme-primary)]">Password Security</h2>
            <p className="text-xs text-[var(--theme-ink-muted)] leading-relaxed">
              Send a password reset link to{' '}
              <span className="font-semibold text-[var(--theme-ink)]">{displayEmail}</span> so you
              can choose a new password safely.
            </p>
          </div>
        </div>

        {resetSentMsg && (
          <div
            role="status"
            className="rounded-xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent-tint)] px-4 py-3 text-xs font-semibold text-[var(--theme-accent-text)]"
          >
            {resetSentMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={isSendingReset}
            onClick={handleSendResetEmail}
            className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 border border-[var(--theme-primary)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] disabled:opacity-60 text-[var(--theme-primary)] text-sm font-bold px-5 py-3 rounded-xl transition-colors cursor-pointer"
          >
            <KeyRound className="w-4 h-4 shrink-0 text-[var(--theme-accent)]" aria-hidden="true" />
            <span>{isSendingReset ? 'Sending Reset Email...' : 'Send Password Reset Email'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
