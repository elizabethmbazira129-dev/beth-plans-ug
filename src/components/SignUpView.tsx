import { useState } from 'react';
import type { User } from 'firebase/auth';
import { BriefcaseBusiness, CalendarPlus, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import {
  completeGoogleRegistration,
  containsPortfolioContactInfo,
  normalizeUgandaPhone,
  signOutUser,
  signUpWithEmailPassword,
} from '../client/firestoreService';
import {
  CATALOGS,
  DISTRICTS,
  getCatalogName,
  safeArray,
  type CatalogId,
  type District,
} from '../shared/types';
import { BrandLogo } from './BrandLogo';

interface SignUpViewProps {
  googleUser: User | null;
  selectedCatalog?: CatalogId | null;
  onClearSelectedCatalog?: () => void;
  onRegisteredEmailPassword: () => void;
  onGoToLogin: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

interface FieldErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  district?: string;
  password?: string;
  confirmPassword?: string;
  businessName?: string;
  catalog?: string;
  experienceYears?: string;
  bio?: string;
  acceptedTerms?: string;
}

export function SignUpView({
  googleUser,
  selectedCatalog,
  onClearSelectedCatalog,
  onRegisteredEmailPassword,
  onGoToLogin,
  onNotify,
}: SignUpViewProps) {
  const isGoogleCompletion = Boolean(googleUser);

  const [accountType, setAccountType] = useState<'customer' | 'provider'>('customer');
  const [fullName, setFullName] = useState<string>(googleUser?.displayName || '');
  const [email, setEmail] = useState<string>(googleUser?.email || '');
  const [phone, setPhone] = useState<string>('+256 ');
  const [district, setDistrict] = useState<District>('Kampala');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Provider-only fields
  const [businessName, setBusinessName] = useState<string>('');
  const [catalog, setCatalog] = useState<CatalogId>(selectedCatalog || 'food');
  const [experienceYears, setExperienceYears] = useState<string>('3');
  const [bio, setBio] = useState<string>('');

  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(false);
  const [showTermsSummary, setShowTermsSummary] = useState<boolean>(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const validateAll = (): boolean => {
    const errs: FieldErrors = {};
    const cleanName = fullName.trim();
    const cleanEmail = (googleUser?.email || email).trim().toLowerCase();

    if (cleanName.length < 2) {
      errs.fullName = 'Full name must be at least 2 characters.';
    } else if (cleanName.length > 100) {
      errs.fullName = 'Full name must be 100 characters or fewer.';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errs.email = 'Enter a valid email address.';
    }

    try {
      normalizeUgandaPhone(phone);
    } catch (err) {
      errs.phone =
        err instanceof Error
          ? err.message
          : 'Phone number must be in Uganda +256 format (e.g. +256 772 123 456).';
    }

    if (!safeArray(DISTRICTS).includes(district)) {
      errs.district = 'Select a valid Ugandan district.';
    }

    if (!isGoogleCompletion) {
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        errs.password = 'Use at least 8 characters including a letter and a number.';
      }
      if (confirmPassword !== password || !confirmPassword) {
        errs.confirmPassword = 'Passwords do not match.';
      }
    }

    if (accountType === 'provider') {
      const cleanBiz = businessName.trim();
      const cleanBio = bio.trim();
      const years = Math.round(Number(experienceYears));

      if (cleanBiz.length < 2) {
        errs.businessName = 'Business name must be at least 2 characters.';
      }
      if (!safeArray(CATALOGS).some((c) => c.id === catalog)) {
        errs.catalog = 'Choose a service catalog.';
      }
      if (!Number.isFinite(years) || years < 1 || years > 60) {
        errs.experienceYears = 'Enter years of experience between 1 and 60.';
      }
      if (cleanBio.length < 10) {
        errs.bio = 'Provide a short business description (at least 10 characters).';
      } else if (cleanBio.length > 400) {
        errs.bio = 'Description must be 400 characters or fewer.';
      } else if (containsPortfolioContactInfo(cleanBio)) {
        errs.bio = 'Business description must not contain phone numbers, emails, or WhatsApp details.';
      }
    }

    if (!acceptedTerms) {
      errs.acceptedTerms = 'You must accept the Terms of Service and Privacy Policy.';
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!validateAll()) {
      setFormError('Please review the highlighted fields below.');
      return;
    }

    try {
      setIsSubmitting(true);
      if (googleUser) {
        await completeGoogleRegistration(googleUser, {
          accountType,
          fullName: fullName.trim(),
          email: googleUser.email || email.trim(),
          phone: phone.trim(),
          district,
          acceptedTerms,
          businessName: businessName.trim(),
          catalog,
          experienceYears: Number(experienceYears),
          bio: bio.trim(),
        });
        onNotify(
          accountType === 'provider'
            ? 'Provider application submitted. Waiting for Admin approval.'
            : 'Welcome to BETH EVENTS UG. Your Customer account is active.',
          'success'
        );
      } else {
        const res = await signUpWithEmailPassword({
          accountType,
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          district,
          password,
          confirmPassword,
          acceptedTerms,
          businessName: businessName.trim(),
          catalog,
          experienceYears: Number(experienceYears),
          bio: bio.trim(),
        });
        onNotify(
          res.verificationSent
            ? `Account created. Verification email sent to ${res.user.email}.`
            : 'Account created. Please verify your email address before continuing.',
          'success'
        );
        onRegisteredEmailPassword();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete registration.';
      setFormError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelGoogleSignup = async () => {
    await signOutUser();
    onGoToLogin();
  };

  return (
    <div className="max-w-3xl mx-auto py-4 space-y-6">
      <section className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="border-b border-[var(--theme-border)] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2.5">
            <BrandLogo variant="light" size="md" subtitle="Client & Provider Registration" />
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--theme-primary)] mt-1">
                {isGoogleCompletion ? 'Finish Your Registration' : 'Sign up for BETH EVENTS UG'}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--theme-ink-muted)] mt-1">
                {isGoogleCompletion
                  ? `Complete your profile for ${googleUser?.email} to activate your workspace.`
                  : 'Register as an Event Host (Customer) or apply as a Service Provider.'}
              </p>
            </div>
          </div>
          {!isGoogleCompletion ? (
            <button
              type="button"
              onClick={onGoToLogin}
              className="text-xs font-semibold text-[var(--theme-primary)] hover:text-[var(--theme-accent-text)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Already have an account? Log in
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCancelGoogleSignup}
              className="text-xs font-semibold text-[var(--theme-ink-muted)] hover:text-[var(--theme-ink)] underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Use a different account
            </button>
          )}
        </div>

        {selectedCatalog && accountType === 'customer' && (
          <div className="bg-[var(--theme-accent-tint)] border border-[var(--theme-accent-border)] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--theme-ink)]">
              Selected service:{' '}
              <strong className="text-[var(--theme-primary)]">
                {getCatalogName(selectedCatalog)}
              </strong>{' '}
              — complete your Customer registration to open your service brief.
            </span>
            {onClearSelectedCatalog && (
              <button
                type="button"
                onClick={onClearSelectedCatalog}
                className="font-semibold text-[var(--theme-ink-muted)] hover:text-[var(--theme-ink)] underline cursor-pointer"
              >
                Clear selection
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {/* Account Type Selector */}
          <div className="space-y-2">
            <span className="block text-xs font-bold text-[var(--theme-primary)] uppercase tracking-wide">
              1. Account Type *
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAccountType('customer')}
                aria-pressed={accountType === 'customer'}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  accountType === 'customer'
                    ? 'border-[var(--theme-accent)] bg-[var(--theme-card-subtle)]/55 shadow-sm ring-1 ring-[var(--theme-accent)]/30'
                    : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)]/30'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--theme-primary)]">
                  <CalendarPlus
                    className={`w-4 h-4 ${
                      accountType === 'customer'
                        ? 'text-[var(--theme-accent)]'
                        : 'text-[var(--theme-ink-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Customer (Event Host)</span>
                </div>
                <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                  Submit custom briefs and track quotes &amp; escrow. Active once email is verified.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setAccountType('provider')}
                aria-pressed={accountType === 'provider'}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  accountType === 'provider'
                    ? 'border-[var(--theme-accent)] bg-[var(--theme-card-subtle)]/55 shadow-sm ring-1 ring-[var(--theme-accent)]/30'
                    : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)]/30'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--theme-primary)]">
                  <BriefcaseBusiness
                    className={`w-4 h-4 ${
                      accountType === 'provider'
                        ? 'text-[var(--theme-accent)]'
                        : 'text-[var(--theme-ink-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Service Provider</span>
                </div>
                <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                  Apply for Admin vetting across 9 catalogs. Starts as pending until Admin approves.
                </p>
              </button>
            </div>
          </div>

          {/* Core Identity Fields (All Users) */}
          <div className="space-y-4">
            <span className="block text-xs font-bold text-[var(--theme-primary)] uppercase tracking-wide">
              2. Personal &amp; Contact Details
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="su-name"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1"
                >
                  Full Name *
                </label>
                <input
                  id="su-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full legal name"
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
                {fieldErrors.fullName && (
                  <p className="text-xs text-red-700 dark:text-rose-300 mt-1">{fieldErrors.fullName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="su-email"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1"
                >
                  Email Address *
                </label>
                <input
                  id="su-email"
                  type="email"
                  value={isGoogleCompletion ? googleUser?.email || '' : email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isGoogleCompletion}
                  placeholder="you@example.com"
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] disabled:bg-[var(--theme-card-subtle)] disabled:text-[var(--theme-ink-muted)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
                {fieldErrors.email && (
                  <p className="text-xs text-red-700 dark:text-rose-300 mt-1">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="su-phone"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1"
                >
                  Phone Number (Uganda +256) *
                </label>
                <input
                  id="su-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+256 772 123 456"
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
                {fieldErrors.phone && (
                  <p className="text-xs text-red-700 dark:text-rose-300 mt-1">{fieldErrors.phone}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="su-district"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1"
                >
                  District / Region *
                </label>
                <select
                  id="su-district"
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
                {fieldErrors.district && (
                  <p className="text-xs text-red-700 dark:text-rose-300 mt-1">{fieldErrors.district}</p>
                )}
              </div>

              {!isGoogleCompletion && (
                <>
                  <div>
                    <label
                      htmlFor="su-password"
                      className="block text-xs font-semibold text-[var(--theme-ink)] mb-1"
                    >
                      Password *
                    </label>
                    <div className="relative">
                      <input
                        id="su-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 8 characters (letters + numbers)"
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
                    {fieldErrors.password && (
                      <p className="text-xs text-red-700 dark:text-rose-300 mt-1">{fieldErrors.password}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="su-confirm-password"
                      className="block text-xs font-semibold text-[var(--theme-ink)] mb-1"
                    >
                      Confirm Password *
                    </label>
                    <input
                      id="su-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      required
                      className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                    />
                    {fieldErrors.confirmPassword && (
                      <p className="text-xs text-red-700 dark:text-rose-300 mt-1">{fieldErrors.confirmPassword}</p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Provider Application Fields */}
          {accountType === 'provider' && (
            <div className="space-y-4 pt-4 border-t border-[var(--theme-border)]">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-xs font-bold text-[var(--theme-primary)] uppercase tracking-wide">
                  3. Service Provider Details (Admin Vetting)
                </span>
                <span className="text-[11px] font-semibold text-[var(--theme-accent-text)]">
                  Starts as Pending Approval
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="su-biz-name"
                    className="block text-xs font-semibold text-[var(--theme-ink)] mb-1"
                  >
                    Business Name *
                  </label>
                  <input
                    id="su-biz-name"
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Registered business or catering brand"
                    required
                    className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                  />
                  {fieldErrors.businessName && (
                    <p className="text-xs text-red-700 dark:text-rose-300 mt-1">{fieldErrors.businessName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="su-catalog"
                    className="block text-xs font-semibold text-[var(--theme-ink)] mb-1"
                  >
                    Service Catalog (9 Catalogs) *
                  </label>
                  <select
                    id="su-catalog"
                    value={catalog}
                    onChange={(e) => setCatalog(e.target.value as CatalogId)}
                    className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                  >
                    {safeArray(CATALOGS).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.catalog && (
                    <p className="text-xs text-red-700 dark:text-rose-300 mt-1">{fieldErrors.catalog}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="su-years"
                    className="block text-xs font-semibold text-[var(--theme-ink)] mb-1"
                  >
                    Years of Experience *
                  </label>
                  <input
                    id="su-years"
                    type="number"
                    min={1}
                    max={60}
                    value={experienceYears}
                    onChange={(e) => setExperienceYears(e.target.value)}
                    required
                    className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                  />
                  {fieldErrors.experienceYears && (
                    <p className="text-xs text-red-700 dark:text-rose-300 mt-1">{fieldErrors.experienceYears}</p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="su-bio"
                  className="block text-xs font-semibold text-[var(--theme-ink)] mb-1"
                >
                  Short Description *
                </label>
                <textarea
                  id="su-bio"
                  rows={3}
                  maxLength={400}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Describe your specialties, guest capacity, and equipment (10–400 chars)"
                  required
                  className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
                {fieldErrors.bio && <p className="text-xs text-red-700 dark:text-rose-300 mt-1">{fieldErrors.bio}</p>}
              </div>
            </div>
          )}

          {/* Terms & Privacy Checkbox */}
          <div className="pt-4 border-t border-[var(--theme-border)] space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[var(--theme-ink)]">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[var(--theme-border)] accent-[var(--theme-accent-btn)] cursor-pointer"
              />
              <span>
                I accept the{' '}
                <button
                  type="button"
                  onClick={() => setShowTermsSummary((s) => !s)}
                  className="font-semibold text-[var(--theme-primary)] hover:text-[var(--theme-accent-text)] underline cursor-pointer"
                >
                  BETH EVENTS UG Terms of Service and Privacy Policy
                </button>
                . Personal contacts remain protected in private Firestore records.
              </span>
            </label>
            {fieldErrors.acceptedTerms && (
              <p className="text-xs text-red-700 dark:text-rose-300">{fieldErrors.acceptedTerms}</p>
            )}

            {showTermsSummary && (
              <div className="bg-[var(--theme-bg)] border border-[var(--theme-border)] rounded-xl p-3.5 text-xs text-[var(--theme-ink-muted)] space-y-1">
                <p className="font-bold text-[var(--theme-primary)]">Terms &amp; Privacy Summary</p>
                <p>
                  1. Customers verify email before submitting custom event briefs. Phone numbers are
                  isolated and shared with an assigned provider only upon Admin authorization.
                </p>
                <p>
                  2. Service providers remain pending until vetted and approved by Admin, and view
                  only jobs assigned to their account.
                </p>
                <p>
                  3. Escrow deposits are held in the BETH EVENTS UG ledger and released upon verified
                  venue completion minus 10% platform commission.
                </p>
              </div>
            )}
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
            >
              {formError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-2 text-xs text-[var(--theme-ink-muted)]">
              <ShieldCheck
                className="w-4 h-4 text-[var(--theme-accent)] shrink-0"
                aria-hidden="true"
              />
              <span>Roles and approval status are enforced strictly by server security rules.</span>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[48px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 text-white font-bold text-sm px-7 py-3 rounded-xl shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSubmitting
                ? 'Creating Account...'
                : isGoogleCompletion
                  ? 'Complete Registration'
                  : 'Create Account'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
