import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BriefcaseBusiness,
  Calendar,
  CheckCircle2,
  Clock,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  MoreHorizontal,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Truck,
  UserRound,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  containsPortfolioContactInfo,
  normalizeUgandaPhone,
  providerRespondToAssignedJob,
  providerUpdateBusinessProfile,
  requestPasswordReset,
} from '../client/firestoreService';
import { ThemeToggleButton } from '../client/theme';
import {
  DISTRICTS,
  formatUGX,
  getCatalogName,
  safeArray,
  type District,
  type EventRequest,
  type ProviderJobStatus,
  type ProviderPayoutSummary,
  type ProviderPortfolio,
  type ProviderProfile,
  type RequestSharedContact,
  type UserAccount,
  type VerifiedReview,
} from '../shared/types';
import { BrandLogo } from './BrandLogo';
import { CatalogIcon } from './CatalogIcon';
import { ProviderPortfolioEditor } from './ProviderPortfolioEditor';
import { EscrowStatusLabel, JobStatusLabel } from './StatusText';

interface ProviderHubViewProps {
  user: User;
  userAccount?: UserAccount | null;
  providerProfile: ProviderProfile | null;
  assignedRequests: EventRequest[];
  sharedContacts: Record<string, RequestSharedContact>;
  ownPortfolio: ProviderPortfolio | null;
  payouts: ProviderPayoutSummary[];
  reviews?: VerifiedReview[];
  onSignOut: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type ProviderSection = 'dashboard' | 'jobs' | 'portfolio' | 'payouts' | 'profile';
type JobStageFilter = 'ALL' | 'AWAITING_REPLY' | 'ACCEPTED' | 'DELIVERED' | 'COMPLETED';

const SECTION_META: Record<ProviderSection, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Provider Dashboard',
    subtitle: 'Overview of your assigned jobs, upcoming events, and escrow payouts.',
  },
  jobs: {
    title: 'My Jobs',
    subtitle: 'Review assigned briefs, accept or decline jobs, and mark deliveries complete.',
  },
  portfolio: {
    title: 'My Portfolio',
    subtitle: 'Showcase your past event photos, bio, and starting UGX packages.',
  },
  payouts: {
    title: 'My Payouts',
    subtitle: 'Track net escrow funds held and released for your assigned jobs.',
  },
  profile: {
    title: 'Provider Profile',
    subtitle: 'Update your business details and Uganda phone, or request a password reset email.',
  },
};

function getEffectiveProviderStage(req: EventRequest): ProviderJobStatus {
  return req.providerStatus || 'assigned';
}

function ProviderStageBadge({ req }: { req: EventRequest }) {
  if (req.status === 'COMPLETED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] border border-[var(--theme-border)] whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" aria-hidden="true" />
        <span>Completed</span>
      </span>
    );
  }
  const stage = getEffectiveProviderStage(req);
  switch (stage) {
    case 'accepted':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] border border-[var(--theme-border)] whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" aria-hidden="true" />
          <span>Accepted</span>
        </span>
      );
    case 'delivered':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--theme-accent-tint)] text-[var(--theme-accent-text)] border border-[var(--theme-accent-border)] whitespace-nowrap">
          <Truck className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" aria-hidden="true" />
          <span>Delivered</span>
        </span>
      );
    case 'declined':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-red-50 text-[#9F1239] border border-red-200 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Declined</span>
        </span>
      );
    case 'assigned':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--theme-accent-tint)] text-[var(--theme-accent-text)] border border-[var(--theme-accent-border)] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" aria-hidden="true" />
          <span>Assigned (Reply Needed)</span>
        </span>
      );
  }
}

export function ProviderHubView({
  user,
  userAccount,
  providerProfile,
  assignedRequests,
  sharedContacts,
  ownPortfolio,
  payouts,
  onSignOut,
  onNotify,
}: ProviderHubViewProps) {
  const [activeSection, setActiveSection] = useState<ProviderSection>('dashboard');
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  // My Jobs filters & action state
  const [stageFilter, setStageFilter] = useState<JobStageFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [decliningReqId, setDecliningReqId] = useState<string | null>(null);
  const [declineReasonDraft, setDeclineReasonDraft] = useState<string>('');
  const [busyJobId, setBusyJobId] = useState<string | null>(null);

  // Profile form state
  const [businessName, setBusinessName] = useState<string>(providerProfile?.businessName || '');
  const [phone, setPhone] = useState<string>(userAccount?.phone || '+256 ');
  const [district, setDistrict] = useState<District>(
    providerProfile?.district || userAccount?.district || 'Kampala'
  );
  const [yearsExperience, setYearsExperience] = useState<string>(
    String(providerProfile?.yearsExperience || 1)
  );
  const [description, setDescription] = useState<string>(providerProfile?.description || '');
  const [profileError, setProfileError] = useState<string>('');
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);
  const [isSendingReset, setIsSendingReset] = useState<boolean>(false);
  const [resetSentMsg, setResetSentMsg] = useState<string>('');

  useEffect(() => {
    if (!providerProfile) return;
    setBusinessName(providerProfile.businessName || '');
    setPhone(userAccount?.phone || '+256 ');
    setDistrict(providerProfile.district || userAccount?.district || 'Kampala');
    setYearsExperience(String(providerProfile.yearsExperience || 1));
    setDescription(providerProfile.description || '');
  }, [providerProfile, userAccount]);

  const safeJobs = safeArray<EventRequest>(assignedRequests);
  const safePayouts = safeArray<ProviderPayoutSummary>(payouts);

  const metrics = useMemo(() => {
    const awaitingReply = safeJobs.filter(
      (r) =>
        r.status !== 'COMPLETED' &&
        r.status !== 'DISPUTED' &&
        getEffectiveProviderStage(r) === 'assigned'
    );
    const upcomingJobs = safeJobs
      .filter(
        (r) =>
          r.status !== 'COMPLETED' &&
          r.status !== 'DISPUTED' &&
          getEffectiveProviderStage(r) !== 'declined'
      )
      .sort((a, b) => a.date.localeCompare(b.date));
    const completedJobs = safeJobs.filter((r) => r.status === 'COMPLETED');
    const heldPayouts = safePayouts.filter((p) => p.status === 'held');
    const releasedPayouts = safePayouts.filter((p) => p.status === 'released');

    return {
      awaitingReplyCount: awaitingReply.length,
      upcomingJobs,
      upcomingCount: upcomingJobs.length,
      completedCount: completedJobs.length,
      heldPayoutsCount: heldPayouts.length,
      heldPayoutTotal: heldPayouts.reduce((sum, p) => sum + (Number(p.netAmount) || 0), 0),
      releasedPayoutTotal: releasedPayouts.reduce((sum, p) => sum + (Number(p.netAmount) || 0), 0),
    };
  }, [safeJobs, safePayouts]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return safeJobs.filter((req) => {
      const stage = getEffectiveProviderStage(req);
      if (stageFilter === 'AWAITING_REPLY') {
        if (stage !== 'assigned' || req.status === 'COMPLETED' || req.status === 'DISPUTED') {
          return false;
        }
      } else if (stageFilter === 'ACCEPTED') {
        if (stage !== 'accepted' || req.status === 'COMPLETED' || req.status === 'DISPUTED') {
          return false;
        }
      } else if (stageFilter === 'DELIVERED') {
        if (stage !== 'delivered' || req.status === 'COMPLETED' || req.status === 'DISPUTED') {
          return false;
        }
      } else if (stageFilter === 'COMPLETED') {
        if (req.status !== 'COMPLETED') return false;
      }

      if (q) {
        const catName = getCatalogName(req.catalog);
        const hay = `${req.trackerCode} ${req.eventType} ${catName} ${req.district} ${req.landmark} ${req.brief}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [safeJobs, stageFilter, searchQuery]);

  // Strict Gate 1: Pending or missing provider profile sees ONLY "Your application is being reviewed"
  if (!providerProfile || providerProfile.status === 'pending') {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--theme-bg)] text-[var(--theme-ink)]">
        <header className="h-16 bg-[var(--theme-nav-bg)] text-white border-b border-[#C5A04A]/25 px-4 sm:px-6 flex items-center justify-between gap-2">
          <BrandLogo variant="dark" size="sm" />
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggleButton variant="topbar" />
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-4 py-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-[#C5A04A]" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-10">
          <section className="w-full max-w-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
            <div className="flex items-start gap-3 pb-4 border-b border-[var(--theme-border)]">
              <div className="w-11 h-11 rounded-xl bg-[var(--theme-accent-tint)] border border-[var(--theme-accent-border)] text-[var(--theme-accent)] flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--theme-accent-text)]">
                  Provider Application
                </p>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--theme-primary)]">
                  Your application is being reviewed
                </h1>
              </div>
            </div>

            <p className="text-sm text-[var(--theme-ink-muted)] leading-relaxed">
              BETH EVENTS UG Admin is reviewing your service provider application. Until your account
              is approved, jobs, portfolios, and payouts stay locked.
            </p>

            {providerProfile && (
              <div className="bg-[var(--theme-bg)] border border-[var(--theme-border)] rounded-xl p-4 space-y-1.5 text-xs text-[var(--theme-ink)]">
                <p>
                  <span className="font-semibold text-[var(--theme-primary)]">Business:</span>{' '}
                  {providerProfile.businessName}
                </p>
                <p>
                  <span className="font-semibold text-[var(--theme-primary)]">Catalog:</span>{' '}
                  {getCatalogName(providerProfile.catalog)}
                </p>
                <p>
                  <span className="font-semibold text-[var(--theme-primary)]">District:</span>{' '}
                  {providerProfile.district}
                </p>
              </div>
            )}

            <p className="text-xs text-[var(--theme-ink-muted)]">
              Sign back in anytime to check your approval status.
            </p>
          </section>
        </main>
      </div>
    );
  }

  // Strict Gate 2: Suspended provider sees ONLY "Account suspended, contact BETH EVENTS UG"
  if (providerProfile.status === 'suspended') {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--theme-bg)] text-[var(--theme-ink)]">
        <header className="h-16 bg-[var(--theme-nav-bg)] text-white border-b border-[#C5A04A]/25 px-4 sm:px-6 flex items-center justify-between gap-2">
          <BrandLogo variant="dark" size="sm" />
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggleButton variant="topbar" />
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-4 py-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-[#C5A04A]" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-4 py-10">
          <section className="w-full max-w-xl bg-[var(--theme-surface)] border border-red-300 dark:border-rose-800/70 rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
            <div className="flex items-start gap-3 pb-4 border-b border-[var(--theme-border)]">
              <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-200 text-[#9F1239] dark:bg-rose-950/50 dark:border-rose-800/70 dark:text-rose-200 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--theme-danger)]">
                  Account Status
                </p>
                <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--theme-primary)]">
                  Account suspended, contact BETH EVENTS UG
                </h1>
              </div>
            </div>
            <p className="text-sm text-[var(--theme-ink-muted)] leading-relaxed">
              Your provider account ({providerProfile.businessName}) is currently suspended. Access
              to assigned jobs, portfolio tools, and payouts is disabled while suspended.
            </p>
          </section>
        </main>
      </div>
    );
  }

  // Approved Provider Interactive Handlers
  const selectSection = (section: ProviderSection) => {
    setActiveSection(section);
    setMoreMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAcceptJob = async (req: EventRequest) => {
    try {
      setBusyJobId(req.id);
      await providerRespondToAssignedJob(req, 'accepted');
      onNotify(`Job ${req.trackerCode} accepted.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to accept job.', 'error');
    } finally {
      setBusyJobId(null);
    }
  };

  const handleConfirmDecline = async (req: EventRequest) => {
    try {
      setBusyJobId(req.id);
      await providerRespondToAssignedJob(req, 'declined', declineReasonDraft);
      setDecliningReqId(null);
      setDeclineReasonDraft('');
      onNotify(`Declined ${req.trackerCode}. BETH EVENTS UG Admin has been notified.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to decline job.', 'error');
    } finally {
      setBusyJobId(null);
    }
  };

  const handleMarkDelivered = async (req: EventRequest) => {
    try {
      setBusyJobId(req.id);
      await providerRespondToAssignedJob(req, 'delivered');
      onNotify(
        `Marked ${req.trackerCode} as Delivered. Admin will verify completion and release payout.`,
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to mark job as delivered.', 'error');
    } finally {
      setBusyJobId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');

    const cleanName = businessName.trim();
    if (cleanName.length < 2) {
      setProfileError('Business name must be at least 2 characters.');
      return;
    }

    try {
      normalizeUgandaPhone(phone);
    } catch (err) {
      setProfileError(
        err instanceof Error
          ? err.message
          : 'Phone number must use Uganda +256 format (e.g. +256 772 123 456).'
      );
      return;
    }

    const parsedYears = Math.round(Number(yearsExperience));
    if (!Number.isFinite(parsedYears) || parsedYears < 1 || parsedYears > 60) {
      setProfileError('Years of experience must be between 1 and 60.');
      return;
    }

    if (description.trim().length < 10) {
      setProfileError('Business summary must be at least 10 characters.');
      return;
    }
    if (containsPortfolioContactInfo(description)) {
      setProfileError('Business summary must not contain phone numbers, emails, or WhatsApp details.');
      return;
    }

    try {
      setIsSavingProfile(true);
      await providerUpdateBusinessProfile(user, providerProfile, {
        businessName: cleanName,
        phone: phone.trim(),
        district,
        yearsExperience: parsedYears,
        description: description.trim(),
      });
      onNotify('Provider profile updated successfully.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update profile.';
      setProfileError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSendResetEmail = async () => {
    const targetEmail = (userAccount?.email || user.email || '').trim().toLowerCase();
    if (!targetEmail) {
      onNotify('No email address found on this account.', 'error');
      return;
    }
    setProfileError('');
    setResetSentMsg('');
    try {
      setIsSendingReset(true);
      await requestPasswordReset(targetEmail);
      const msg = `Password reset email sent to ${targetEmail}. Check your inbox.`;
      setResetSentMsg(msg);
      onNotify(msg, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send password reset email.';
      setProfileError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsSendingReset(false);
    }
  };

  const desktopNavItems: {
    id: ProviderSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'jobs',
      label: 'My Jobs',
      icon: BriefcaseBusiness,
      badge: metrics.awaitingReplyCount,
    },
    { id: 'portfolio', label: 'My Portfolio', icon: FolderKanban },
    { id: 'payouts', label: 'My Payouts', icon: Wallet },
    { id: 'profile', label: 'Profile', icon: UserRound },
  ];

  const currentMeta = SECTION_META[activeSection];
  const providerEmail = userAccount?.email || user.email || 'Approved Provider';
  const isMoreTabActive = activeSection === 'payouts' || activeSection === 'profile';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--theme-bg)] text-[var(--theme-ink)]">
      {/* Desktop Luxury Black Left Sidebar */}
      <aside
        aria-label="Provider Sidebar Navigation"
        className="hidden lg:flex lg:flex-col lg:w-[272px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[var(--theme-nav-bg)] text-white border-r border-[#C5A04A]/25 select-none"
      >
        <div className="px-4 pt-5 pb-4 border-b border-white/10 space-y-4">
          <BrandLogo variant="dark" size="sm" />

          <div className="rounded-xl bg-[#0D0D0D] border border-[#C5A04A]/25 px-3.5 py-3 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C5A04A]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C5A04A] shrink-0" aria-hidden="true" />
              <span>Approved Provider</span>
            </div>
            <p className="text-xs font-bold text-white truncate" title={providerProfile.businessName}>
              {providerProfile.businessName}
            </p>
            <p className="text-[11px] text-white/75 truncate" title={providerEmail}>
              {providerEmail}
            </p>
          </div>
        </div>

        <nav
          aria-label="Provider Desktop Menu"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
        >
          {desktopNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            const badgeCount = item.badge || 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left text-sm font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#C5A04A] text-[#171717] shadow-sm'
                    : 'text-white/85 hover:text-white hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#171717]' : 'text-[#C5A04A]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {badgeCount > 0 && (
                  <span
                    aria-label={`${badgeCount} new jobs awaiting reply`}
                    className={`font-mono-tabular text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      isActive
                        ? 'bg-[#171717] text-[#C5A04A]'
                        : 'bg-[#C5A04A] text-[#171717]'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          <ThemeToggleButton variant="sidebar" />
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[48px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-sm font-semibold text-white/90 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-[#C5A04A] shrink-0" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slim Top Header */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-[var(--theme-nav-bg)] text-white border-b border-[#C5A04A]/25 px-4 flex items-center justify-between gap-2 shadow-sm">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#C5A04A] leading-none truncate">
            {providerProfile.businessName}
          </p>
          <p className="text-sm font-bold text-white truncate mt-0.5">{currentMeta.title}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {metrics.awaitingReplyCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setStageFilter('AWAITING_REPLY');
                selectSection('jobs');
              }}
              className="font-mono-tabular text-[11px] font-bold bg-[#C5A04A] text-[#171717] px-2.5 py-1 rounded-full shrink-0 cursor-pointer"
            >
              {metrics.awaitingReplyCount} new job{metrics.awaitingReplyCount === 1 ? '' : 's'}
            </button>
          )}
          <ThemeToggleButton variant="topbar" />
        </div>
      </header>

      {/* Mobile "More" Action Sheet (My Payouts, Profile, Sign out) */}
      {moreMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="More Provider Options"
        >
          <div
            className="absolute inset-0 bg-[#171717]/70 backdrop-blur-[1px]"
            onClick={() => setMoreMenuOpen(false)}
          />
          <div className="relative z-10 bg-[var(--theme-surface)] border-t border-[var(--theme-border)] rounded-t-2xl p-5 pb-8 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--theme-border)]">
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[var(--theme-primary)] truncate">
                  {providerProfile.businessName}
                </p>
                <p className="text-xs text-[var(--theme-ink-muted)] truncate">{providerEmail}</p>
              </div>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMoreMenuOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--theme-ink-muted)] hover:bg-[var(--theme-card-subtle)] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => selectSection('payouts')}
              className={`w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                activeSection === 'payouts'
                  ? 'bg-[var(--theme-accent-btn)] text-white border-[var(--theme-accent-btn)]'
                  : 'bg-[var(--theme-bg)] text-[var(--theme-primary)] border-[var(--theme-border)] hover:bg-[var(--theme-card-subtle)]'
              }`}
            >
              <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>My Payouts</span>
            </button>

            <button
              type="button"
              onClick={() => selectSection('profile')}
              className={`w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                activeSection === 'profile'
                  ? 'bg-[var(--theme-accent-btn)] text-white border-[var(--theme-accent-btn)]'
                  : 'bg-[var(--theme-bg)] text-[var(--theme-primary)] border-[var(--theme-border)] hover:bg-[var(--theme-card-subtle)]'
              }`}
            >
              <UserRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Profile</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                onSignOut();
              }}
              className="w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold border border-red-200 bg-red-50 text-[#9F1239] hover:bg-red-100 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200 dark:hover:bg-rose-950/80 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 pb-24 lg:pb-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[var(--theme-border)]">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--theme-accent-text)]">
                BETH EVENTS UG Provider Portal
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--theme-primary)]">
                {currentMeta.title}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--theme-ink-muted)] max-w-2xl">
                {currentMeta.subtitle}
              </p>
            </div>
            <p className="text-xs text-[var(--theme-ink-muted)] shrink-0">
              {getCatalogName(providerProfile.catalog)} · {providerProfile.district}
            </p>
          </div>

          {/* 1. DASHBOARD */}
          {activeSection === 'dashboard' && (
            <div className="space-y-6">
              <section
                aria-label="Provider Summary Cards"
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
              >
                <button
                  type="button"
                  onClick={() => {
                    setStageFilter('AWAITING_REPLY');
                    selectSection('jobs');
                  }}
                  className="text-left bg-[var(--theme-surface)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] rounded-2xl p-5 shadow-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                      New Jobs Awaiting Reply
                    </p>
                    <Clock className="w-4 h-4 text-[var(--theme-accent)]" aria-hidden="true" />
                  </div>
                  <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--theme-accent-text)] mt-2">
                    {metrics.awaitingReplyCount}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    Tap to accept or decline
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStageFilter('ALL');
                    selectSection('jobs');
                  }}
                  className="text-left bg-[var(--theme-surface)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] rounded-2xl p-5 shadow-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                      Upcoming Jobs
                    </p>
                    <BriefcaseBusiness
                      className="w-4 h-4 text-[var(--theme-accent)]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--theme-primary)] mt-2">
                    {metrics.upcomingCount}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    Active assigned events
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStageFilter('COMPLETED');
                    selectSection('jobs');
                  }}
                  className="text-left bg-[var(--theme-surface)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] rounded-2xl p-5 shadow-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                      Completed Jobs
                    </p>
                    <CheckCircle2
                      className="w-4 h-4 text-[var(--theme-accent)]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--theme-primary)] mt-2">
                    {metrics.completedCount}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    Verified by BETH EVENTS UG Admin
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => selectSection('payouts')}
                  className="text-left bg-[var(--theme-surface)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] rounded-2xl p-5 shadow-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                      Payouts Pending
                    </p>
                    <Wallet className="w-4 h-4 text-[var(--theme-accent)]" aria-hidden="true" />
                  </div>
                  <p className="font-mono-tabular text-xl sm:text-2xl font-bold text-[var(--theme-accent-text)] mt-2">
                    {formatUGX(metrics.heldPayoutTotal)}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    <span className="font-mono-tabular font-semibold">
                      {metrics.heldPayoutsCount}
                    </span>{' '}
                    held in escrow
                  </p>
                </button>
              </section>

              {/* Next Upcoming Jobs */}
              <section className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[var(--theme-primary)]">
                      Next Upcoming Jobs
                    </h2>
                    <p className="text-xs text-[var(--theme-ink-muted)] mt-0.5">
                      Your nearest scheduled assignments sorted by event date
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStageFilter('ALL');
                      selectSection('jobs');
                    }}
                    className="min-h-[40px] border border-[var(--theme-border)] bg-[var(--theme-bg)] hover:bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition-colors"
                  >
                    Open My Jobs
                  </button>
                </div>

                {metrics.upcomingJobs.length === 0 ? (
                  <div className="p-10 text-center space-y-1.5">
                    <p className="text-sm font-bold text-[var(--theme-primary)]">
                      No jobs assigned yet
                    </p>
                    <p className="text-xs text-[var(--theme-ink-muted)]">
                      BETH EVENTS UG Admin assigns verified customer requests directly to your business.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--theme-border)]">
                    {metrics.upcomingJobs.slice(0, 5).map((req) => (
                      <div
                        key={req.id}
                        className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[var(--theme-card-subtle)]/30 transition-colors"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <CatalogIcon
                              catalogId={req.catalog}
                              className="w-4 h-4 text-[var(--theme-accent)] shrink-0"
                            />
                            <span className="font-bold text-[var(--theme-primary)]">
                              {getCatalogName(req.catalog)}
                            </span>
                            <span aria-hidden="true" className="text-[var(--theme-ink-muted)]">
                              ·
                            </span>
                            <span className="font-mono-tabular font-semibold text-[var(--theme-accent-text)]">
                              {req.trackerCode}
                            </span>
                            <ProviderStageBadge req={req} />
                          </div>
                          <p className="text-sm font-bold text-[var(--theme-primary)]">
                            {req.eventType} · {req.guestCount} Guests
                          </p>
                          <p className="text-xs text-[var(--theme-ink-muted)]">
                            <span className="font-mono-tabular font-semibold text-[var(--theme-ink)]">
                              {req.date}
                            </span>{' '}
                            · {req.district} ({req.landmark})
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setStageFilter('ALL');
                            selectSection('jobs');
                          }}
                          className="min-h-[44px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] text-white text-xs font-bold px-4 py-2 rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          {getEffectiveProviderStage(req) === 'assigned'
                            ? 'Review & Reply'
                            : 'View Details'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 2. MY JOBS */}
          {activeSection === 'jobs' && (
            <div className="space-y-5">
              {/* Filter Pills + Search */}
              <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                  {([
                    { id: 'ALL', label: `All (${safeJobs.length})` },
                    {
                      id: 'AWAITING_REPLY',
                      label: `Assigned / Reply Needed (${metrics.awaitingReplyCount})`,
                    },
                    {
                      id: 'ACCEPTED',
                      label: `Accepted (${
                        safeJobs.filter(
                          (r) =>
                            getEffectiveProviderStage(r) === 'accepted' &&
                            r.status !== 'COMPLETED' &&
                            r.status !== 'DISPUTED'
                        ).length
                      })`,
                    },
                    {
                      id: 'DELIVERED',
                      label: `Delivered (${
                        safeJobs.filter(
                          (r) =>
                            getEffectiveProviderStage(r) === 'delivered' &&
                            r.status !== 'COMPLETED' &&
                            r.status !== 'DISPUTED'
                        ).length
                      })`,
                    },
                    { id: 'COMPLETED', label: `Completed (${metrics.completedCount})` },
                  ] as { id: JobStageFilter; label: string }[]).map((filterItem) => (
                    <button
                      key={filterItem.id}
                      type="button"
                      onClick={() => setStageFilter(filterItem.id)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        stageFilter === filterItem.id
                          ? 'bg-[var(--theme-accent-btn)] text-white border-[var(--theme-accent-btn)] shadow-sm'
                          : 'bg-[var(--theme-bg)] text-[var(--theme-primary)] border-[var(--theme-border)] hover:bg-[var(--theme-card-subtle)]'
                      }`}
                    >
                      {filterItem.label}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[var(--theme-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search tracker code, catalog, district, landmark, brief..."
                    aria-label="Search assigned jobs"
                    className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] text-xs font-medium text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                  />
                </div>
              </div>

              {filteredJobs.length === 0 ? (
                <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl p-10 text-center space-y-2 shadow-sm">
                  <p className="text-base font-bold text-[var(--theme-primary)]">
                    {safeJobs.length === 0
                      ? 'No jobs assigned yet'
                      : 'No assigned jobs match your filter'}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)]">
                    When BETH EVENTS UG Admin assigns a request to {providerProfile.businessName}, it
                    will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {filteredJobs.map((req) => {
                    const shared = req.contactSharedWithProvider
                      ? sharedContacts[req.id]
                      : undefined;
                    const catName = getCatalogName(req.catalog);
                    const providerStage = getEffectiveProviderStage(req);
                    const isBusy = busyJobId === req.id;
                    const isDecliningThis = decliningReqId === req.id;
                    const isClosed = req.status === 'COMPLETED' || req.status === 'DISPUTED';

                    return (
                      <article
                        key={req.id}
                        className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl p-6 flex flex-col justify-between gap-5 shadow-sm"
                      >
                        <div className="space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs text-[var(--theme-ink-muted)]">
                              <CatalogIcon
                                catalogId={req.catalog}
                                className="w-4 h-4 text-[var(--theme-accent)]"
                              />
                              <span className="font-bold text-[var(--theme-primary)]">
                                {catName}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular font-semibold text-[var(--theme-accent-text)]">
                                {req.trackerCode}
                              </span>
                            </div>
                            <ProviderStageBadge req={req} />
                          </div>

                          <div>
                            <h2 className="text-lg font-extrabold text-[var(--theme-primary)]">
                              {req.eventType}
                            </h2>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--theme-ink-muted)] mt-1">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5 text-[var(--theme-accent)]" aria-hidden="true" />
                                <span className="font-mono-tabular font-semibold text-[var(--theme-ink)]">
                                  {req.date}
                                </span>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Users className="w-3.5 h-3.5 text-[var(--theme-accent)]" aria-hidden="true" />
                                <span className="font-mono-tabular font-semibold text-[var(--theme-ink)]">
                                  {req.guestCount} guests
                                </span>
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-[var(--theme-accent)]" aria-hidden="true" />
                                <span>
                                  {req.district} — {req.landmark}
                                </span>
                              </span>
                            </div>
                          </div>

                          <div className="bg-[var(--theme-bg)] border border-[var(--theme-border)] rounded-xl p-3.5 text-xs text-[var(--theme-ink)] leading-relaxed">
                            <span className="font-bold text-[var(--theme-primary)]">
                              Customer Brief:{' '}
                            </span>
                            {req.brief}
                          </div>

                          {/* Contact Sharing Privacy Gate */}
                          <div
                            className={`rounded-xl px-3.5 py-2.5 text-xs border ${
                              shared
                                ? 'bg-[var(--theme-accent-tint)] border-[var(--theme-accent-border)] text-[var(--theme-ink)]'
                                : 'bg-[var(--theme-card-subtle)]/40 border-[var(--theme-border)] text-[var(--theme-ink-muted)]'
                            }`}
                          >
                            {shared ? (
                              <p>
                                <span className="font-bold text-[var(--theme-primary)]">
                                  Shared Customer Contact:
                                </span>{' '}
                                {shared.hostName} ·{' '}
                                <span className="font-mono-tabular font-semibold">
                                  {shared.hostPhone}
                                </span>
                              </p>
                            ) : (
                              <p className="inline-flex items-start gap-2">
                                <Lock
                                  className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--theme-accent)]"
                                  aria-hidden="true"
                                />
                                <span>
                                  Customer phone and email stay hidden unless BETH EVENTS UG Admin
                                  enables contact sharing for this job.
                                </span>
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                            <span className="text-[var(--theme-ink-muted)]">Admin Stage</span>
                            <JobStatusLabel status={req.status} />
                          </div>
                        </div>

                        {/* Provider Action Footer (Assigned -> Accepted / Declined -> Delivered) */}
                        <div className="pt-4 border-t border-[var(--theme-border)] space-y-3">
                          {!isClosed && providerStage === 'assigned' && (
                            <>
                              {!isDecliningThis ? (
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleAcceptJob(req)}
                                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition-colors"
                                  >
                                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                    <span>{isBusy ? 'Saving...' : 'Accept Job'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => {
                                      setDecliningReqId(req.id);
                                      setDeclineReasonDraft('');
                                    }}
                                    className="min-h-[44px] inline-flex items-center justify-center gap-2 border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-red-50 hover:text-[#9F1239] hover:border-red-200 dark:hover:bg-rose-950/50 dark:hover:text-rose-200 dark:hover:border-rose-800/70 disabled:opacity-60 text-[var(--theme-ink)] text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition-colors"
                                  >
                                    <XCircle className="w-4 h-4" aria-hidden="true" />
                                    <span>Decline</span>
                                  </button>
                                </div>
                              ) : (
                                <div className="bg-[var(--theme-bg)] border border-red-200 dark:border-rose-800/70 rounded-xl p-3.5 space-y-2.5">
                                  <label
                                    htmlFor={`decline-reason-${req.id}`}
                                    className="block text-xs font-bold text-[var(--theme-primary)]"
                                  >
                                    Reason for declining (sent to Admin) *
                                  </label>
                                  <textarea
                                    id={`decline-reason-${req.id}`}
                                    rows={2}
                                    value={declineReasonDraft}
                                    onChange={(e) => setDeclineReasonDraft(e.target.value)}
                                    maxLength={300}
                                    placeholder="e.g., Already fully booked on this date in Kampala."
                                    className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-2 text-xs text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                                  />
                                  <div className="flex flex-wrap items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => {
                                        setDecliningReqId(null);
                                        setDeclineReasonDraft('');
                                      }}
                                      className="min-h-[40px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-ink)] text-xs font-semibold px-3.5 py-2 rounded-xl cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleConfirmDecline(req)}
                                      className="min-h-[40px] inline-flex items-center gap-1.5 bg-[#9F1239] hover:bg-[#881337] disabled:opacity-60 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
                                    >
                                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>{isBusy ? 'Declining...' : 'Confirm Decline'}</span>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </>
                          )}

                          {!isClosed && providerStage === 'accepted' && (
                            <div className="space-y-2.5">
                              <p className="text-xs text-[var(--theme-ink-muted)]">
                                You accepted this job. Once your event service is delivered, mark it
                                below so Admin can confirm completion and release payout.
                              </p>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleMarkDelivered(req)}
                                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer transition-colors"
                              >
                                <Truck className="w-4 h-4" aria-hidden="true" />
                                <span>{isBusy ? 'Updating...' : 'Mark as Delivered'}</span>
                              </button>
                            </div>
                          )}

                          {!isClosed && providerStage === 'delivered' && (
                            <div className="text-xs font-semibold text-[var(--theme-accent-text)] bg-[var(--theme-accent-tint)] border border-[var(--theme-accent-border)] rounded-xl px-3.5 py-2.5">
                              Marked Delivered. Completion confirmation and payout release are
                              handled by BETH EVENTS UG Admin.
                            </div>
                          )}

                          {!isClosed && providerStage === 'declined' && (
                            <div className="text-xs text-[#9F1239] bg-red-50 border border-red-200 dark:text-rose-200 dark:bg-rose-950/50 dark:border-rose-800/70 rounded-xl px-3.5 py-2.5 space-y-1">
                              <p className="font-bold">Declined</p>
                              {req.providerDeclineReason && (
                                <p>Reason: {req.providerDeclineReason}</p>
                              )}
                            </div>
                          )}

                          {req.status === 'COMPLETED' && (
                            <div className="text-xs font-semibold text-[var(--theme-primary)] bg-[var(--theme-card-subtle)]/55 border border-[var(--theme-border)] rounded-xl px-3.5 py-2.5">
                              Job marked Completed by BETH EVENTS UG Admin. Check My Payouts for escrow
                              release status.
                            </div>
                          )}

                          {req.status === 'DISPUTED' && (
                            <div className="text-xs font-semibold text-[#9F1239] bg-red-50 border border-red-200 dark:text-rose-200 dark:bg-rose-950/50 dark:border-rose-800/70 rounded-xl px-3.5 py-2.5">
                              Flagged for BETH EVENTS UG Admin dispute resolution.
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 3. MY PORTFOLIO */}
          {activeSection === 'portfolio' && (
            <ProviderPortfolioEditor
              providerProfile={providerProfile}
              existingPortfolio={ownPortfolio}
              onNotify={onNotify}
            />
          )}

          {/* 4. MY PAYOUTS (Provider's own jobs only, zero customer payment details) */}
          {activeSection === 'payouts' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl p-5 shadow-sm">
                  <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                    Held in Escrow (Pending Release)
                  </p>
                  <p className="font-mono-tabular text-2xl font-bold text-[var(--theme-accent-text)] mt-1.5">
                    {formatUGX(metrics.heldPayoutTotal)}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    Net payout after 10% BETH EVENTS UG fee · Released upon Admin completion review
                  </p>
                </div>

                <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl p-5 shadow-sm">
                  <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                    Released Payouts
                  </p>
                  <p className="font-mono-tabular text-2xl font-bold text-[var(--theme-primary)] mt-1.5">
                    {formatUGX(metrics.releasedPayoutTotal)}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    Total net earnings released to your business
                  </p>
                </div>
              </div>

              <section className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--theme-primary)]">
                    Your Job Payouts
                  </h2>
                  <span className="text-xs text-[var(--theme-ink-muted)]">
                    Only your own assigned jobs · Customer payment details are hidden
                  </span>
                </div>

                {safePayouts.length === 0 ? (
                  <div className="p-10 text-center space-y-1.5">
                    <p className="text-sm font-bold text-[var(--theme-primary)]">No payouts yet</p>
                    <p className="text-xs text-[var(--theme-ink-muted)]">
                      Once BETH EVENTS UG Admin records an escrow deposit on one of your assigned jobs,
                      the payout status and date will appear here.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-[var(--theme-border)]">
                      {safePayouts.map((pay) => (
                        <div key={pay.id} className="p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-tabular text-xs font-bold text-[var(--theme-accent-text)]">
                              {pay.trackerCode}
                            </span>
                            <EscrowStatusLabel status={pay.status} />
                          </div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--theme-primary)]">
                              {getCatalogName(pay.catalog)}
                            </span>
                            <span className="font-mono-tabular text-base font-bold text-[var(--theme-primary)]">
                              {formatUGX(pay.netAmount)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--theme-ink-muted)] font-mono-tabular">
                            Updated {new Date(pay.updatedAt || pay.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-[var(--theme-border)] bg-[var(--theme-card-subtle)]/65 text-xs font-semibold text-[var(--theme-primary)]">
                            <th className="py-3 px-5">Job Tracker</th>
                            <th className="py-3 px-4">Catalog</th>
                            <th className="py-3 px-4 text-right">Amount (Net Payout)</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-5 text-right">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--theme-border)]">
                          {safePayouts.map((pay) => (
                            <tr
                              key={pay.id}
                              className="hover:bg-[var(--theme-card-subtle)]/35 transition-colors"
                            >
                              <td className="py-3.5 px-5 font-mono-tabular font-bold text-[var(--theme-accent-text)]">
                                {pay.trackerCode}
                              </td>
                              <td className="py-3.5 px-4 text-xs font-semibold text-[var(--theme-primary)]">
                                {getCatalogName(pay.catalog)}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono-tabular font-bold text-[var(--theme-primary)]">
                                {formatUGX(pay.netAmount)}
                              </td>
                              <td className="py-3.5 px-4">
                                <EscrowStatusLabel status={pay.status} />
                              </td>
                              <td className="py-3.5 px-5 text-right font-mono-tabular text-xs text-[var(--theme-ink-muted)]">
                                {new Date(pay.updatedAt || pay.createdAt).toLocaleDateString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            </div>
          )}

          {/* 5. PROFILE */}
          {activeSection === 'profile' && (
            <div className="max-w-2xl space-y-6">
              <form
                onSubmit={handleSaveProfile}
                noValidate
                className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm"
              >
                <div className="flex items-center gap-3 pb-4 border-b border-[var(--theme-border)]">
                  <div className="w-11 h-11 rounded-xl bg-[var(--theme-card-subtle)] border border-[var(--theme-border)] text-[var(--theme-accent)] flex items-center justify-center shrink-0">
                    <UserRound className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-[var(--theme-primary)]">
                      Business Details &amp; Phone
                    </h2>
                    <p className="text-xs text-[var(--theme-ink-muted)]">
                      Email, role, catalog, and approval status are locked and managed by Admin.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prov-profile-name"
                      className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                    >
                      Business Name *
                    </label>
                    <input
                      id="prov-profile-name"
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      maxLength={100}
                      required
                      className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prov-profile-phone"
                      className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                    >
                      Business Phone (Uganda +256) *
                    </label>
                    <input
                      id="prov-profile-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+256 772 123 456"
                      required
                      className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm font-mono-tabular text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prov-profile-district"
                      className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                    >
                      Primary District *
                    </label>
                    <select
                      id="prov-profile-district"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value as District)}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                    >
                      {safeArray(DISTRICTS).map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="prov-profile-years"
                      className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                    >
                      Years of Experience *
                    </label>
                    <input
                      id="prov-profile-years"
                      type="number"
                      min={1}
                      max={60}
                      value={yearsExperience}
                      onChange={(e) => setYearsExperience(e.target.value)}
                      required
                      className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm font-mono-tabular text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prov-profile-desc"
                      className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                    >
                      Business Summary (10–400 chars) *
                    </label>
                    <textarea
                      id="prov-profile-desc"
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      maxLength={400}
                      required
                      className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                    />
                  </div>
                </div>

                {/* Locked Account Fields */}
                <div className="bg-[var(--theme-card-subtle)]/45 border border-[var(--theme-border)] rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--theme-primary)]">
                    <Lock
                      className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]"
                      aria-hidden="true"
                    />
                    <span>Protected Account Fields (Read-Only)</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-[var(--theme-ink-muted)]">Email</p>
                      <p className="font-semibold text-[var(--theme-ink)] truncate mt-0.5">
                        {providerEmail}
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--theme-ink-muted)]">Role &amp; Status</p>
                      <p className="font-semibold text-[var(--theme-primary)] mt-0.5">
                        Provider · Approved
                      </p>
                    </div>
                    <div>
                      <p className="text-[var(--theme-ink-muted)]">Assigned Catalog</p>
                      <p className="font-semibold text-[var(--theme-ink)] mt-0.5">
                        {getCatalogName(providerProfile.catalog)}
                      </p>
                    </div>
                    {providerProfile.approvedAt && (
                      <div>
                        <p className="text-[var(--theme-ink-muted)]">Approved Date</p>
                        <p className="font-mono-tabular font-semibold text-[var(--theme-ink)] mt-0.5">
                          {new Date(providerProfile.approvedAt).toLocaleDateString()}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {profileError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
                  >
                    {profileError}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--theme-border)]">
                  <span className="text-xs text-[var(--theme-ink-muted)]">
                    Updates sync securely to your provider account.
                  </span>
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="min-h-[48px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 text-white text-sm font-bold px-6 py-3 rounded-xl shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isSavingProfile ? 'Saving Changes...' : 'Save Changes'}
                  </button>
                </div>
              </form>

              {/* Password Reset Card */}
              <section className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 space-y-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--theme-accent-btn)] text-white flex items-center justify-center shrink-0">
                    <KeyRound className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-extrabold text-[var(--theme-primary)]">
                      Password Security
                    </h2>
                    <p className="text-xs text-[var(--theme-ink-muted)] leading-relaxed">
                      Request a password reset email for{' '}
                      <span className="font-semibold text-[var(--theme-ink)]">{providerEmail}</span>
                      .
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
                    <KeyRound
                      className="w-4 h-4 shrink-0 text-[var(--theme-accent)]"
                      aria-hidden="true"
                    />
                    <span>
                      {isSendingReset ? 'Sending Reset Email...' : 'Send Password Reset Email'}
                    </span>
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Bottom Tab Bar (Dashboard, My Jobs, My Portfolio, More) */}
      <nav
        aria-label="Provider Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--theme-surface)] border-t border-[var(--theme-border)] shadow-[0_-4px_16px_rgba(20,33,61,0.08)]"
      >
        <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
          <button
            type="button"
            onClick={() => selectSection('dashboard')}
            aria-current={activeSection === 'dashboard' ? 'page' : undefined}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
              activeSection === 'dashboard'
                ? 'text-[var(--theme-accent-text)] bg-[var(--theme-card-subtle)]'
                : 'text-[var(--theme-ink-muted)] hover:text-[var(--theme-primary)]'
            }`}
          >
            <LayoutDashboard
              className={`w-4 h-4 ${
                activeSection === 'dashboard'
                  ? 'text-[var(--theme-accent)]'
                  : 'text-[var(--theme-ink-muted)]'
              }`}
              aria-hidden="true"
            />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => selectSection('jobs')}
            aria-current={activeSection === 'jobs' ? 'page' : undefined}
            className={`relative min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
              activeSection === 'jobs'
                ? 'text-[var(--theme-accent-text)] bg-[var(--theme-card-subtle)]'
                : 'text-[var(--theme-ink-muted)] hover:text-[var(--theme-primary)]'
            }`}
          >
            <div className="relative">
              <BriefcaseBusiness
                className={`w-4 h-4 ${
                  activeSection === 'jobs'
                    ? 'text-[var(--theme-accent)]'
                    : 'text-[var(--theme-ink-muted)]'
                }`}
                aria-hidden="true"
              />
              {metrics.awaitingReplyCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--theme-accent-btn)] text-white font-mono-tabular text-[10px] leading-4 text-center font-bold">
                  {metrics.awaitingReplyCount}
                </span>
              )}
            </div>
            <span>My Jobs</span>
          </button>

          <button
            type="button"
            onClick={() => selectSection('portfolio')}
            aria-current={activeSection === 'portfolio' ? 'page' : undefined}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
              activeSection === 'portfolio'
                ? 'text-[var(--theme-accent-text)] bg-[var(--theme-card-subtle)]'
                : 'text-[var(--theme-ink-muted)] hover:text-[var(--theme-primary)]'
            }`}
          >
            <FolderKanban
              className={`w-4 h-4 ${
                activeSection === 'portfolio'
                  ? 'text-[var(--theme-accent)]'
                  : 'text-[var(--theme-ink-muted)]'
              }`}
              aria-hidden="true"
            />
            <span>My Portfolio</span>
          </button>

          <button
            type="button"
            onClick={() => setMoreMenuOpen((prev) => !prev)}
            aria-expanded={moreMenuOpen}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
              moreMenuOpen || isMoreTabActive
                ? 'text-[var(--theme-accent-text)] bg-[var(--theme-card-subtle)]'
                : 'text-[var(--theme-ink-muted)] hover:text-[var(--theme-primary)]'
            }`}
          >
            <MoreHorizontal
              className={`w-4 h-4 ${
                moreMenuOpen || isMoreTabActive
                  ? 'text-[var(--theme-accent)]'
                  : 'text-[var(--theme-ink-muted)]'
              }`}
              aria-hidden="true"
            />
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
