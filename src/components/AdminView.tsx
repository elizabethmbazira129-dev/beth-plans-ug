import { useEffect, useMemo, useState } from 'react';
import {
  ClipboardList,
  Images,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  adminAssignJobToProvider,
  adminDeleteCatalogPhoto,
  adminDeleteReview,
  adminDisputeOrRefundEscrow,
  adminModerateReview,
  adminRecordEscrowDeposit,
  adminReleaseEscrowPayout,
  adminReplaceCatalogPhoto,
  adminSetContactSharing,
  adminSetPortfolioVerified,
  adminSubmitProposalForRequest,
  adminSyncPortfolioGrant,
  adminUpdateProviderStatus,
  adminUpdateRequestStatus,
  adminUploadCatalogPhoto,
} from '../client/firestoreService';
import { ThemeToggleButton } from '../client/theme';
import { CATALOG_SAMPLE_GALLERIES } from '../client/media';
import {
  CATALOGS,
  PAYMENT_METHODS,
  UGANDA_REGIONS,
  formatUGX,
  getCatalogName,
  getDistrictsForRegion,
  getRegionForDistrict,
  safeArray,
  type AuditLogEntry,
  type CatalogGalleryPhoto,
  type CatalogId,
  type District,
  type EscrowPayment,
  type EscrowStatus,
  type EventRequest,
  type JobStatus,
  type MarketplaceSummary,
  type PaymentMethod,
  type ProviderPortfolio,
  type ProviderPrivateRecord,
  type ProviderProfile,
  type ProviderStatus,
  type RequestPrivateContact,
  type ReviewModerationStatus,
  type UgandaRegion,
  type UserAccount,
  type VerifiedReview,
} from '../shared/types';
import { BrandLogo } from './BrandLogo';
import { PortfolioShowcaseCard } from './PortfolioShowcaseCard';
import { EscrowStatusLabel, JobStatusLabel, ProviderStatusLabel } from './StatusText';

interface AdminViewProps {
  adminEmail: string;
  users: UserAccount[];
  requests: EventRequest[];
  privateContacts: Record<string, RequestPrivateContact>;
  providers: ProviderProfile[];
  providerPrivate: ProviderPrivateRecord[];
  portfolios: ProviderPortfolio[];
  catalogPhotos: CatalogGalleryPhoto[];
  payments: EscrowPayment[];
  reviews: VerifiedReview[];
  auditLogs: AuditLogEntry[];
  summary: MarketplaceSummary;
  onSignOut: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type AdminSection =
  | 'dashboard'
  | 'providers'
  | 'requests'
  | 'escrow'
  | 'reviews'
  | 'gallery'
  | 'audit';

type ProviderFilter = 'all' | ProviderStatus;
type RequestFilter = 'all' | JobStatus;
type EscrowFilter = 'all' | EscrowStatus;
type ReviewFilter = 'all' | ReviewModerationStatus;

const SECTION_META: Record<AdminSection, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Live operations overview across open briefs, escrow funds, commission, and provider vetting.',
  },
  providers: {
    title: 'Providers',
    subtitle: 'Review registrations, inspect private contacts and portfolios, and approve or suspend accounts.',
  },
  requests: {
    title: 'Requests & Assignment',
    subtitle: 'Assign approved providers, share customer contacts, issue quotes, and advance booking stages.',
  },
  escrow: {
    title: 'Escrow & Payments',
    subtitle: 'Monitor deposits held in escrow, release net provider payouts, and track 10% platform commission.',
  },
  reviews: {
    title: 'Reviews',
    subtitle: 'Moderate customer event photo reviews before publishing them to the public home page.',
  },
  gallery: {
    title: 'Catalog Photos',
    subtitle: 'Upload and replace home page gallery photos across all 9 event catalogs (JPG/PNG/WEBP, 5 MB max).',
  },
  audit: {
    title: 'Audit Log',
    subtitle: 'Immutable chronological record of every registration, assignment, payout, and moderation action.',
  },
};

export function AdminView({
  adminEmail,
  users,
  requests,
  privateContacts,
  providers,
  providerPrivate,
  portfolios,
  catalogPhotos,
  payments,
  reviews,
  auditLogs,
  summary,
  onSignOut,
  onNotify,
}: AdminViewProps) {
  const [activeSection, setActiveSection] = useState<AdminSection>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Per-section filter state
  const [providerFilter, setProviderFilter] = useState<ProviderFilter>('all');
  const [providerRegionFilter, setProviderRegionFilter] = useState<'all' | UgandaRegion>('all');
  const [providerDistrictFilter, setProviderDistrictFilter] = useState<'all' | District>('all');
  const [requestFilter, setRequestFilter] = useState<RequestFilter>('all');
  const [requestRegionFilter, setRequestRegionFilter] = useState<'all' | UgandaRegion>('all');
  const [requestDistrictFilter, setRequestDistrictFilter] = useState<'all' | District>('all');
  const [escrowFilter, setEscrowFilter] = useState<EscrowFilter>('all');
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  // Action & draft state
  const [busyId, setBusyId] = useState<string | null>(null);
  const [assignDrafts, setAssignDrafts] = useState<Record<string, string>>({});
  const [showAllDistrictsMap, setShowAllDistrictsMap] = useState<Record<string, boolean>>({});
  const [quoteDrafts, setQuoteDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [depositMethodDrafts, setDepositMethodDrafts] = useState<Record<string, PaymentMethod>>({});
  const [depositRefDrafts, setDepositRefDrafts] = useState<Record<string, string>>({});
  const [expandedPortfolioUid, setExpandedPortfolioUid] = useState<string | null>(null);
  const [galleryCatalog, setGalleryCatalog] = useState<CatalogId>('food');
  const [galleryCaption, setGalleryCaption] = useState<string>('');
  const [isUploadingGallery, setIsUploadingGallery] = useState<boolean>(false);
  const [galleryUploadProgress, setGalleryUploadProgress] = useState<number>(0);
  const [replaceUploadProgress, setReplaceUploadProgress] = useState<number>(0);
  const [lightboxReviewPhoto, setLightboxReviewPhoto] = useState<string | null>(null);

  useEffect(() => {
    if (!drawerOpen && !lightboxReviewPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setLightboxReviewPhoto(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, lightboxReviewPhoto]);

  const selectSection = (section: AdminSection) => {
    setActiveSection(section);
    setDrawerOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Lookups
  const approvedProviders = useMemo(
    () => safeArray<ProviderProfile>(providers).filter((p) => p.status === 'approved'),
    [providers]
  );

  const usersByUid = useMemo(() => {
    const map: Record<string, UserAccount> = {};
    for (const u of safeArray<UserAccount>(users)) {
      if (u.uid) map[u.uid] = u;
    }
    return map;
  }, [users]);

  const providersByUid = useMemo(() => {
    const map: Record<string, ProviderProfile> = {};
    for (const p of safeArray<ProviderProfile>(providers)) {
      if (p.uid) map[p.uid] = p;
    }
    return map;
  }, [providers]);

  const providerPrivateByUid = useMemo(() => {
    const map: Record<string, ProviderPrivateRecord> = {};
    for (const rec of safeArray<ProviderPrivateRecord>(providerPrivate)) {
      if (rec.uid) map[rec.uid] = rec;
    }
    return map;
  }, [providerPrivate]);

  const portfoliosByUid = useMemo(() => {
    const map: Record<string, ProviderPortfolio> = {};
    for (const pf of safeArray<ProviderPortfolio>(portfolios)) {
      if (pf.uid) map[pf.uid] = pf;
    }
    return map;
  }, [portfolios]);

  const requestsById = useMemo(() => {
    const map: Record<string, EventRequest> = {};
    for (const r of safeArray<EventRequest>(requests)) {
      if (r.id) map[r.id] = r;
    }
    return map;
  }, [requests]);

  const completedJobsByProvider = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of safeArray<EventRequest>(requests)) {
      if (r.assignedProviderId && r.status === 'COMPLETED') {
        counts[r.assignedProviderId] = (counts[r.assignedProviderId] || 0) + 1;
      }
    }
    return counts;
  }, [requests]);

  // Attention Counts & Filter Metrics
  const providerCounts = useMemo(() => {
    const list = safeArray<ProviderProfile>(providers);
    return {
      all: list.length,
      pending: list.filter((p) => p.status === 'pending').length,
      approved: list.filter((p) => p.status === 'approved').length,
      suspended: list.filter((p) => p.status === 'suspended').length,
    };
  }, [providers]);

  const requestCounts = useMemo(() => {
    const list = safeArray<EventRequest>(requests);
    return {
      all: list.length,
      awaitingAssignment: list.filter((r) => r.status === 'REQUESTED' || !r.assignedProviderId).length,
      REQUESTED: list.filter((r) => r.status === 'REQUESTED').length,
      ASSIGNED: list.filter((r) => r.status === 'ASSIGNED').length,
      PROPOSED: list.filter((r) => r.status === 'PROPOSED').length,
      DEPOSIT_PAID: list.filter((r) => r.status === 'DEPOSIT_PAID').length,
      IN_PROGRESS: list.filter((r) => r.status === 'IN_PROGRESS').length,
      COMPLETED: list.filter((r) => r.status === 'COMPLETED').length,
      DISPUTED: list.filter((r) => r.status === 'DISPUTED').length,
    };
  }, [requests]);

  const escrowCounts = useMemo(() => {
    const list = safeArray<EscrowPayment>(payments);
    const heldList = list.filter((p) => p.status === 'held');
    const heldNetPayoutTotal = heldList.reduce(
      (sum, p) => sum + Math.max(0, (Number(p.amount) || 0) - (Number(p.commission) || 0)),
      0
    );
    return {
      all: list.length,
      held: heldList.length,
      released: list.filter((p) => p.status === 'released').length,
      disputed: list.filter((p) => p.status === 'disputed').length,
      refunded: list.filter((p) => p.status === 'refunded').length,
      heldNetPayoutTotal,
    };
  }, [payments]);

  const reviewCounts = useMemo(() => {
    const list = safeArray<VerifiedReview>(reviews);
    return {
      all: list.length,
      pending: list.filter((r) => r.moderationStatus === 'pending').length,
      approved: list.filter((r) => r.moderationStatus === 'approved').length,
      rejected: list.filter((r) => r.moderationStatus === 'rejected').length,
    };
  }, [reviews]);

  const providerServesDistrict = (
    prov: ProviderProfile,
    targetDistrict: District
  ): boolean => {
    if (prov.district === targetDistrict) return true;
    const pf = portfoliosByUid[prov.uid];
    return safeArray<District>(pf?.districtsServed).includes(targetDistrict);
  };

  const filteredProviders = useMemo(() => {
    return safeArray<ProviderProfile>(providers).filter((p) => {
      if (providerFilter !== 'all' && p.status !== providerFilter) return false;
      if (providerDistrictFilter !== 'all') {
        const pf = portfoliosByUid[p.uid];
        const served = safeArray<District>(pf?.districtsServed);
        if (p.district !== providerDistrictFilter && !served.includes(providerDistrictFilter)) {
          return false;
        }
      } else if (providerRegionFilter !== 'all') {
        const pf = portfoliosByUid[p.uid];
        const served = safeArray<District>(pf?.districtsServed);
        const primaryMatch = getRegionForDistrict(p.district) === providerRegionFilter;
        const servedMatch = served.some((d) => getRegionForDistrict(d) === providerRegionFilter);
        if (!primaryMatch && !servedMatch) return false;
      }
      return true;
    });
  }, [providers, providerFilter, providerRegionFilter, providerDistrictFilter, portfoliosByUid]);

  const orphanPortfolios = useMemo(
    () => safeArray<ProviderPortfolio>(portfolios).filter((pf) => !providersByUid[pf.uid]),
    [portfolios, providersByUid]
  );

  const filteredRequests = useMemo(() => {
    return safeArray<EventRequest>(requests).filter((r) => {
      if (requestFilter !== 'all' && r.status !== requestFilter) return false;
      if (requestDistrictFilter !== 'all' && r.district !== requestDistrictFilter) return false;
      if (
        requestDistrictFilter === 'all' &&
        requestRegionFilter !== 'all' &&
        getRegionForDistrict(r.district) !== requestRegionFilter
      ) {
        return false;
      }
      return true;
    });
  }, [requests, requestFilter, requestRegionFilter, requestDistrictFilter]);

  const filteredPayments = useMemo(() => {
    const list = safeArray<EscrowPayment>(payments);
    if (escrowFilter === 'all') return list;
    return list.filter((p) => p.status === escrowFilter);
  }, [payments, escrowFilter]);

  const filteredReviews = useMemo(() => {
    const list = safeArray<VerifiedReview>(reviews);
    if (reviewFilter === 'all') return list;
    return list.filter((r) => r.moderationStatus === reviewFilter);
  }, [reviews, reviewFilter]);

  const recentAuditLogs = useMemo(
    () => safeArray<AuditLogEntry>(auditLogs).slice(0, 8),
    [auditLogs]
  );

  // Handlers
  const handleProviderStatus = async (provider: ProviderProfile, nextStatus: ProviderStatus) => {
    try {
      setBusyId(provider.uid);
      await adminUpdateProviderStatus(provider, nextStatus);
      onNotify(`${provider.businessName} updated to ${nextStatus}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update provider.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAssignProvider = async (req: EventRequest) => {
    const chosenUid = assignDrafts[req.id] || req.assignedProviderId;
    if (!chosenUid) {
      onNotify('Select an approved provider first.', 'error');
      return;
    }
    try {
      setBusyId(req.id);
      await adminAssignJobToProvider(req, chosenUid);
      const provName = providersByUid[chosenUid]?.businessName || 'Approved Provider';
      onNotify(`Assigned ${req.trackerCode} to ${provName}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to assign job.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleShareContact = async (req: EventRequest) => {
    const nextShare = !req.contactSharedWithProvider;
    try {
      setBusyId(req.id);
      await adminSetContactSharing(req, nextShare, privateContacts[req.id]);
      onNotify(
        nextShare
          ? `Customer contact shared with assigned provider for ${req.trackerCode}.`
          : `Customer contact revoked for ${req.trackerCode}.`,
        'info'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update contact sharing.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitQuote = async (req: EventRequest) => {
    const quoteAmount = Number(quoteDrafts[req.id] || req.quoteAmount || '0');
    if (!Number.isFinite(quoteAmount) || quoteAmount < 50000) {
      onNotify('Enter a quote of at least UGX 50,000.', 'error');
      return;
    }
    try {
      setBusyId(req.id);
      await adminSubmitProposalForRequest(req, {
        quoteAmount: Math.round(quoteAmount),
        proposalNote: noteDrafts[req.id]?.trim() || undefined,
      });
      onNotify(`Quote (${formatUGX(quoteAmount)}) issued for ${req.trackerCode}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to issue quote.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRecordDeposit = async (req: EventRequest) => {
    const method = depositMethodDrafts[req.id] || 'MTN MoMo';
    const accountRef = (depositRefDrafts[req.id] || '').trim();
    const digitsOnly = accountRef.replace(/\D/g, '');
    if (digitsOnly.length >= 13 || /\b(cvv|cvc|exp)\b/i.test(accountRef)) {
      onNotify(
        'Enter only the last 4 digits or a payment processor token — never a full card number, expiry, or CVV.',
        'error'
      );
      return;
    }
    if (!/^[A-Za-z0-9_-]{4,32}$/.test(accountRef) && digitsOnly.length < 4) {
      onNotify('Enter at least 4 digits or a valid processor token (e.g. 4242 or FLW_9482).', 'error');
      return;
    }
    try {
      setBusyId(req.id);
      await adminRecordEscrowDeposit(req, { method, accountRef });
      setDepositRefDrafts((prev) => ({ ...prev, [req.id]: '' }));
      onNotify(
        `Recorded 50% Escrow Deposit (${formatUGX(req.depositAmount)}) for ${req.trackerCode}.`,
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to record escrow deposit.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAdvanceStatus = async (req: EventRequest, nextStatus: 'IN_PROGRESS' | 'COMPLETED') => {
    try {
      setBusyId(req.id);
      await adminUpdateRequestStatus(req, nextStatus);
      onNotify(`Request ${req.trackerCode} updated to ${nextStatus}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleReleasePayout = async (payment: EscrowPayment) => {
    try {
      setBusyId(payment.id);
      await adminReleaseEscrowPayout(payment);
      const linkedReq = requestsById[payment.requestId];
      const provName =
        (linkedReq?.assignedProviderId &&
          providersByUid[linkedReq.assignedProviderId]?.businessName) ||
        'Provider';
      const netPayout = Math.max(0, payment.amount - payment.commission);
      onNotify(
        `Released ${formatUGX(netPayout)} to ${provName} (${formatUGX(
          payment.commission
        )} 10% commission retained).`,
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to release payout.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDisputeOrRefund = async (
    payment: EscrowPayment,
    resolution: 'disputed' | 'refunded'
  ) => {
    try {
      setBusyId(payment.id);
      await adminDisputeOrRefundEscrow(payment, resolution);
      onNotify(`Escrow ${payment.id} marked as ${resolution}.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update escrow record.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateReview = async (
    review: VerifiedReview,
    status: ReviewModerationStatus
  ) => {
    try {
      setBusyId(review.id);
      await adminModerateReview(review.id, status);
      onNotify(
        status === 'approved'
          ? 'Review approved and published to the home page.'
          : status === 'rejected'
            ? 'Review marked as rejected.'
            : `Review ${review.id} set to ${status}.`,
        'info'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to moderate review.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReview = async (review: VerifiedReview) => {
    try {
      setBusyId(review.id);
      await adminDeleteReview(review);
      onNotify('Review deleted permanently.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete review.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePortfolioVerified = async (
    portfolio: ProviderPortfolio,
    verified: boolean
  ) => {
    try {
      setBusyId(portfolio.uid);
      await adminSetPortfolioVerified(portfolio, verified);
      onNotify(
        verified
          ? `${portfolio.businessName} portfolio marked Verified.`
          : `${portfolio.businessName} portfolio verification revoked.`,
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update verification.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSyncGrant = async (req: EventRequest) => {
    try {
      setBusyId(req.id);
      await adminSyncPortfolioGrant(req);
      onNotify(`Synced assigned portfolio view access for ${req.trackerCode}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to sync portfolio access.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setIsUploadingGallery(true);
      setGalleryUploadProgress(0);
      await adminUploadCatalogPhoto(galleryCatalog, file, galleryCaption, (percent) =>
        setGalleryUploadProgress(percent)
      );
      setGalleryCaption('');
      onNotify(`Added past-function photo to ${getCatalogName(galleryCatalog)}.`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to upload catalog gallery photo.',
        'error'
      );
    } finally {
      setIsUploadingGallery(false);
      setGalleryUploadProgress(0);
    }
  };

  const handleReplaceGalleryPhoto = async (
    photo: CatalogGalleryPhoto,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setBusyId(photo.id);
      setReplaceUploadProgress(0);
      await adminReplaceCatalogPhoto(
        photo,
        file,
        galleryCaption.trim() ? galleryCaption : undefined,
        (percent) => setReplaceUploadProgress(percent)
      );
      if (galleryCaption.trim()) setGalleryCaption('');
      onNotify(`Replaced photo in ${getCatalogName(photo.catalog)}.`, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to replace catalog photo.',
        'error'
      );
    } finally {
      setBusyId(null);
      setReplaceUploadProgress(0);
    }
  };

  const handleDeleteGalleryPhoto = async (photo: CatalogGalleryPhoto) => {
    try {
      setBusyId(photo.id);
      await adminDeleteCatalogPhoto(photo);
      onNotify(`Removed photo from ${getCatalogName(photo.catalog)}.`, 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete photo.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const navItems: {
    id: AdminSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    badgeLabel?: string;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    {
      id: 'providers',
      label: 'Providers',
      icon: Users,
      badge: providerCounts.pending,
      badgeLabel: 'pending providers',
    },
    {
      id: 'requests',
      label: 'Requests & Assignment',
      icon: ClipboardList,
      badge: requestCounts.awaitingAssignment,
      badgeLabel: 'awaiting assignment',
    },
    {
      id: 'escrow',
      label: 'Escrow & Payments',
      icon: Wallet,
      badge: escrowCounts.held,
      badgeLabel: 'deposits held',
    },
    {
      id: 'reviews',
      label: 'Reviews',
      icon: Star,
      badge: reviewCounts.pending,
      badgeLabel: 'pending reviews',
    },
    { id: 'gallery', label: 'Catalog Photos', icon: Images },
    { id: 'audit', label: 'Audit Log', icon: ScrollText },
  ];

  const currentMeta = SECTION_META[activeSection];

  const renderSidebarBody = (isMobileDrawer = false) => (
    <div className="h-full flex flex-col bg-[var(--theme-nav-bg)] text-white select-none">
      {/* Top Identity Block */}
      <div className="px-4 pt-5 pb-4 border-b border-white/10 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <BrandLogo variant="dark" size="sm" />
          {isMobileDrawer && (
            <button
              type="button"
              aria-label="Close admin menu"
              onClick={() => setDrawerOpen(false)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-white/85 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="rounded-xl bg-[#0D0D0D] border border-[#C5A04A]/25 px-3.5 py-3 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C5A04A]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C5A04A] shrink-0" aria-hidden="true" />
            <span>Admin</span>
          </div>
          <p
            className="text-xs font-medium text-white/95 truncate"
            title={adminEmail || 'Administrator'}
          >
            {adminEmail || 'Administrator'}
          </p>
        </div>
      </div>

      {/* Menu Links (Items 1-7) */}
      <nav
        aria-label="Admin Portal Menu"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
      >
        {navItems.map((item) => {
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
                  aria-label={`${badgeCount} ${item.badgeLabel || 'needing attention'}`}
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

      {/* Bottom Theme Toggle & Sign out (Item 8) */}
      <div className="p-3 border-t border-white/10 space-y-2">
        <ThemeToggleButton variant="sidebar" />
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            onSignOut();
          }}
          className="w-full min-h-[48px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-sm font-semibold text-white/90 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-[#C5A04A] shrink-0" aria-hidden="true" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--theme-bg)] text-[var(--theme-ink)]">
      {/* Desktop Sticky Luxury Black Sidebar */}
      <aside className="hidden lg:block lg:w-[272px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-[#C5A04A]/25">
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile / Small Screen Top Bar with Left Hamburger Button */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-[var(--theme-nav-bg)] text-white border-b border-white/10 px-3 flex items-center justify-between gap-2 shadow-sm">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            aria-label="Open admin menu"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 active:bg-white/15 text-white cursor-pointer shrink-0 transition-colors"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#C5A04A] leading-none">
              BETH PLANS UG · Admin
            </p>
            <p className="text-sm font-bold text-white truncate mt-0.5">{currentMeta.title}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(providerCounts.pending > 0 ||
            requestCounts.awaitingAssignment > 0 ||
            reviewCounts.pending > 0) && (
            <span className="font-mono-tabular text-[11px] font-bold bg-[#C5A04A] text-[#171717] px-2.5 py-1 rounded-full shrink-0">
              {providerCounts.pending + requestCounts.awaitingAssignment + reviewCounts.pending} open
            </span>
          )}
          <ThemeToggleButton variant="topbar" />
        </div>
      </header>

      {/* Mobile Slide-In Drawer */}
      <div
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-200 ${
          drawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!drawerOpen}
      >
        <div
          className="absolute inset-0 bg-[#171717]/70 backdrop-blur-[1px]"
          onClick={() => setDrawerOpen(false)}
        />
        <aside
          aria-label="Mobile Admin Navigation Drawer"
          className={`relative z-10 h-full w-[280px] max-w-[85vw] shadow-2xl transform transition-transform duration-200 ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderSidebarBody(true)}
        </aside>
      </div>

      {/* Main Content Area on Right */}
      <div className="flex-1 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[var(--theme-border)]">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--theme-accent-text)]">
                BETH PLANS UG Admin Console
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--theme-primary)]">
                {currentMeta.title}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--theme-ink-muted)] max-w-2xl">
                {currentMeta.subtitle}
              </p>
            </div>
            <p className="text-xs text-[var(--theme-ink-muted)] shrink-0">
              Platform Fee:{' '}
              <span className="font-mono-tabular font-bold text-[var(--theme-primary)]">10%</span>{' '}
              on payouts
            </p>
          </div>

          {/* 1. DASHBOARD */}
          {activeSection === 'dashboard' && (
            <div className="space-y-6">
              <section
                aria-label="Admin Summary Metrics"
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
              >
                <button
                  type="button"
                  onClick={() => selectSection('requests')}
                  className="text-left bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] rounded-2xl p-5 shadow-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                      Open Requests
                    </p>
                    <ClipboardList
                      className="w-4 h-4 text-[var(--theme-accent)]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--theme-primary)] mt-2">
                    {summary.openRequestsCount}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    <span className="font-mono-tabular font-semibold text-[var(--theme-accent-text)]">
                      {requestCounts.awaitingAssignment}
                    </span>{' '}
                    awaiting assignment
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => selectSection('escrow')}
                  className="text-left bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] rounded-2xl p-5 shadow-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                      Money Held in Escrow
                    </p>
                    <Wallet className="w-4 h-4 text-[var(--theme-accent)]" aria-hidden="true" />
                  </div>
                  <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--theme-accent-text)] mt-2">
                    {formatUGX(summary.escrowHeldTotal)}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    <span className="font-mono-tabular font-semibold">
                      {summary.activeEscrowCount}
                    </span>{' '}
                    active commitment deposit(s)
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => selectSection('escrow')}
                  className="text-left bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] rounded-2xl p-5 shadow-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                      Commission Earned
                    </p>
                    <ShieldCheck
                      className="w-4 h-4 text-[var(--theme-accent)]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--theme-primary)] mt-2">
                    {formatUGX(summary.commissionEarnedTotal)}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    Net released:{' '}
                    <span className="font-mono-tabular font-semibold">
                      {formatUGX(summary.releasedPayoutTotal)}
                    </span>
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProviderFilter('pending');
                    selectSection('providers');
                  }}
                  className="text-left bg-[var(--theme-card)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] rounded-2xl p-5 shadow-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                      Providers Waiting for Approval
                    </p>
                    <Users className="w-4 h-4 text-[var(--theme-accent)]" aria-hidden="true" />
                  </div>
                  <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[var(--theme-accent-text)] mt-2">
                    {summary.pendingProvidersCount}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    <span className="font-mono-tabular font-semibold text-[var(--theme-primary)]">
                      {summary.approvedProvidersCount}
                    </span>{' '}
                    approved active
                  </p>
                </button>
              </section>

              {/* Recent Activity */}
              <section className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[var(--theme-primary)]">
                      Recent Activity
                    </h2>
                    <p className="text-xs text-[var(--theme-ink-muted)] mt-0.5">
                      Latest marketplace updates and admin actions
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectSection('audit')}
                    className="min-h-[40px] border border-[var(--theme-border)] bg-[var(--theme-bg)] hover:bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition-colors"
                  >
                    View full Audit Log
                  </button>
                </div>

                {recentAuditLogs.length === 0 ? (
                  <div className="p-10 text-center space-y-1.5">
                    <p className="text-sm font-bold text-[var(--theme-primary)]">
                      No recent activity yet
                    </p>
                    <p className="text-xs text-[var(--theme-ink-muted)]">
                      Registrations, provider approvals, job assignments, and payouts will appear
                      here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--theme-border)]">
                    {recentAuditLogs.map((log) => {
                      const actor = usersByUid[log.who];
                      return (
                        <div
                          key={log.id}
                          className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[var(--theme-card-subtle)]/30 transition-colors"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono-tabular font-bold text-[var(--theme-accent-text)]">
                                {log.action}
                              </span>
                              <span aria-hidden="true" className="text-[var(--theme-ink-muted)]">
                                ·
                              </span>
                              <span className="font-semibold text-[var(--theme-primary)] truncate">
                                {actor ? `${actor.name} (${actor.email})` : log.who}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--theme-ink-muted)] leading-relaxed">
                              {log.details}
                            </p>
                          </div>
                          <span className="font-mono-tabular text-[11px] text-[var(--theme-ink-muted)] shrink-0">
                            {new Date(log.when).toLocaleString()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 2. PROVIDERS */}
          {activeSection === 'providers' && (
            <div className="space-y-5">
              {/* Status & Location Filter Bar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {([
                    { id: 'all', label: `All (${providerCounts.all})` },
                    { id: 'pending', label: `Pending (${providerCounts.pending})` },
                    { id: 'approved', label: `Approved (${providerCounts.approved})` },
                    { id: 'suspended', label: `Suspended (${providerCounts.suspended})` },
                  ] as { id: ProviderFilter; label: string }[]).map((filterItem) => (
                    <button
                      key={filterItem.id}
                      type="button"
                      onClick={() => setProviderFilter(filterItem.id)}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        providerFilter === filterItem.id
                          ? 'bg-[var(--theme-accent-btn)] text-white border-[var(--theme-accent-btn)] shadow-sm'
                          : 'bg-[var(--theme-card)] text-[var(--theme-primary)] border-[var(--theme-border)] hover:bg-[var(--theme-card-subtle)]'
                      }`}
                    >
                      {filterItem.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter providers by Uganda region"
                    value={providerRegionFilter}
                    onChange={(e) => {
                      const nextReg = e.target.value as 'all' | UgandaRegion;
                      setProviderRegionFilter(nextReg);
                      setProviderDistrictFilter('all');
                    }}
                    className="min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-3 py-2 text-xs font-semibold text-[var(--theme-ink)]"
                  >
                    <option value="all">All Regions</option>
                    {UGANDA_REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r} Region
                      </option>
                    ))}
                  </select>

                  {providerRegionFilter !== 'all' && (
                    <select
                      aria-label="Filter providers by district served"
                      value={providerDistrictFilter}
                      onChange={(e) =>
                        setProviderDistrictFilter(e.target.value as 'all' | District)
                      }
                      className="min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-3 py-2 text-xs font-semibold text-[var(--theme-ink)]"
                    >
                      <option value="all">All {providerRegionFilter} Districts</option>
                      {getDistrictsForRegion(providerRegionFilter).map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <section className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--theme-primary)]">
                    Registered Providers &amp; Private Contacts (Admin Only)
                  </h2>
                  <span className="text-xs text-[var(--theme-ink-muted)]">
                    Only approved providers can access assigned jobs
                  </span>
                </div>

                {filteredProviders.length === 0 ? (
                  <div className="p-10 text-center space-y-1.5">
                    <p className="text-sm font-bold text-[var(--theme-primary)]">
                      {providerFilter === 'all'
                        ? 'No providers registered yet'
                        : `No ${providerFilter} providers found`}
                    </p>
                    <p className="text-xs text-[var(--theme-ink-muted)]">
                      {providerFilter === 'pending'
                        ? 'All provider applications have already been reviewed.'
                        : 'Provider accounts will appear here once businesses sign up.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--theme-border)]">
                    {filteredProviders.map((p) => {
                      const isBusy = busyId === p.uid;
                      const priv = providerPrivateByUid[p.uid];
                      const userRec = usersByUid[p.uid];
                      const completedCount = completedJobsByProvider[p.uid] || 0;
                      const pf = portfoliosByUid[p.uid];
                      const isPortfolioExpanded = expandedPortfolioUid === p.uid;

                      return (
                        <div key={p.uid} className="p-5 space-y-4">
                          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                            <div className="space-y-1.5 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base font-extrabold text-[var(--theme-primary)]">
                                  {p.businessName}
                                </h3>
                                <ProviderStatusLabel status={p.status} />
                                {pf && (
                                  <span
                                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                                      pf.verified
                                        ? 'bg-[var(--theme-accent-tint)] text-[var(--theme-accent-text)] border-[var(--theme-accent-border)]'
                                        : 'bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] border-[var(--theme-border)]'
                                    }`}
                                  >
                                    {pf.verified ? 'Portfolio Verified' : 'Portfolio Unverified'}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-ink-muted)]">
                                <span className="font-semibold text-[var(--theme-accent-text)]">
                                  {getCatalogName(p.catalog)}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {p.district} ({getRegionForDistrict(p.district)})
                                  {pf && safeArray(pf.districtsServed).length > 0
                                    ? ` · Serves ${safeArray(pf.districtsServed).length} district${safeArray(pf.districtsServed).length === 1 ? '' : 's'}`
                                    : ''}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular">
                                  {completedCount} completed job{completedCount === 1 ? '' : 's'}
                                </span>
                                {p.approvedAt && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-mono-tabular">
                                      Approved {new Date(p.approvedAt).toLocaleDateString()}
                                    </span>
                                  </>
                                )}
                              </div>

                              {/* Private Contact Box (Admin Only) */}
                              <div className="mt-2 rounded-xl bg-[var(--theme-bg)] border border-[var(--theme-border)] px-3.5 py-2.5 text-xs space-y-1">
                                <p className="font-bold text-[var(--theme-primary)]">
                                  Private Contact Details (Admin Only)
                                </p>
                                <p className="text-[var(--theme-ink)]">
                                  {priv?.contacts.contactName || userRec?.name || 'Contact'} ·{' '}
                                  <span className="font-mono-tabular font-semibold">
                                    {priv?.contacts.phone || userRec?.phone}
                                  </span>
                                  {priv?.contacts.altPhone ? ` / ${priv.contacts.altPhone}` : ''}
                                  {(priv?.contacts.email || userRec?.email)
                                    ? ` · ${priv?.contacts.email || userRec?.email}`
                                    : ''}
                                </p>
                                {(p.description || priv?.contacts.bio) && (
                                  <p className="text-[11px] text-[var(--theme-ink-muted)]">
                                    {p.yearsExperience || priv?.contacts.experienceYears || 1} yrs
                                    exp — {p.description || priv?.contacts.bio}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Actions */}
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {p.status !== 'approved' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleProviderStatus(p, 'approved')}
                                  className="min-h-[44px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer transition-colors"
                                >
                                  {isBusy ? 'Updating...' : 'Approve'}
                                </button>
                              )}
                              {p.status !== 'suspended' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleProviderStatus(p, 'suspended')}
                                  className="min-h-[44px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] disabled:opacity-60 text-[var(--theme-ink)] text-xs font-bold px-4 py-2 rounded-xl cursor-pointer transition-colors"
                                >
                                  Suspend
                                </button>
                              )}
                              {pf && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedPortfolioUid(isPortfolioExpanded ? null : p.uid)
                                  }
                                  className="min-h-[44px] border border-[var(--theme-border)] bg-[var(--theme-bg)] hover:bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] text-xs font-semibold px-3.5 py-2 rounded-xl cursor-pointer transition-colors"
                                >
                                  {isPortfolioExpanded ? 'Hide Portfolio' : 'Inspect Portfolio'}
                                </button>
                              )}
                              {pf &&
                                (pf.verified ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleTogglePortfolioVerified(pf, false)}
                                    className="min-h-[44px] border border-[var(--theme-accent-border)] bg-[var(--theme-accent-tint)] hover:bg-[var(--theme-accent)]/20 disabled:opacity-50 text-[var(--theme-accent-text)] text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition-colors"
                                  >
                                    Revoke Verified
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleTogglePortfolioVerified(pf, true)}
                                    className="min-h-[44px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-50 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition-colors"
                                  >
                                    Verify Portfolio
                                  </button>
                                ))}
                            </div>
                          </div>

                          {pf && isPortfolioExpanded && (
                            <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] p-4">
                              <PortfolioShowcaseCard
                                portfolio={pf}
                                reviews={reviews}
                                showAdminVerifyControls
                                isVerifyBusy={isBusy}
                                onToggleVerified={(next) => handleTogglePortfolioVerified(pf, next)}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Orphan portfolios safety section (only renders if a portfolio has no matching provider profile) */}
              {orphanPortfolios.length > 0 && providerFilter === 'all' && (
                <section className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-5 space-y-4 shadow-sm">
                  <h3 className="text-sm font-bold text-[var(--theme-primary)]">
                    Additional Provider Portfolios ({orphanPortfolios.length})
                  </h3>
                  <div className="space-y-4">
                    {orphanPortfolios.map((pf) => (
                      <PortfolioShowcaseCard
                        key={pf.uid}
                        portfolio={pf}
                        reviews={reviews}
                        showAdminVerifyControls
                        isVerifyBusy={busyId === pf.uid}
                        onToggleVerified={(next) => handleTogglePortfolioVerified(pf, next)}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* 3. REQUESTS & ASSIGNMENT */}
          {activeSection === 'requests' && (
            <div className="space-y-5">
              {/* Status & Location Filter Bar */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {([
                    { id: 'all', label: `All (${requestCounts.all})` },
                    { id: 'REQUESTED', label: `Awaiting Assignment (${requestCounts.REQUESTED})` },
                    { id: 'ASSIGNED', label: `Assigned (${requestCounts.ASSIGNED})` },
                    { id: 'PROPOSED', label: `Quoted (${requestCounts.PROPOSED})` },
                    { id: 'DEPOSIT_PAID', label: `Deposit Paid (${requestCounts.DEPOSIT_PAID})` },
                    { id: 'IN_PROGRESS', label: `In Progress (${requestCounts.IN_PROGRESS})` },
                    { id: 'COMPLETED', label: `Completed (${requestCounts.COMPLETED})` },
                    { id: 'DISPUTED', label: `Disputed (${requestCounts.DISPUTED})` },
                  ] as { id: RequestFilter; label: string }[]).map((filterItem) => (
                    <button
                      key={filterItem.id}
                      type="button"
                      onClick={() => setRequestFilter(filterItem.id)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        requestFilter === filterItem.id
                          ? 'bg-[var(--theme-accent-btn)] text-white border-[var(--theme-accent-btn)] shadow-sm'
                          : 'bg-[var(--theme-card)] text-[var(--theme-primary)] border-[var(--theme-border)] hover:bg-[var(--theme-card-subtle)]'
                      }`}
                    >
                      {filterItem.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter requests by Uganda region"
                    value={requestRegionFilter}
                    onChange={(e) => {
                      const nextReg = e.target.value as 'all' | UgandaRegion;
                      setRequestRegionFilter(nextReg);
                      setRequestDistrictFilter('all');
                    }}
                    className="min-h-[42px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-3 py-2 text-xs font-semibold text-[var(--theme-ink)]"
                  >
                    <option value="all">All Uganda Regions</option>
                    {UGANDA_REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r} Region
                      </option>
                    ))}
                  </select>

                  {requestRegionFilter !== 'all' && (
                    <select
                      aria-label="Filter requests by district"
                      value={requestDistrictFilter}
                      onChange={(e) =>
                        setRequestDistrictFilter(e.target.value as 'all' | District)
                      }
                      className="min-h-[42px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-3 py-2 text-xs font-semibold text-[var(--theme-ink)]"
                    >
                      <option value="all">All {requestRegionFilter} Districts</option>
                      {getDistrictsForRegion(requestRegionFilter).map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <section className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--theme-primary)]">
                    Customer Requests &amp; Job Assignment
                  </h2>
                  <span className="text-xs text-[var(--theme-ink-muted)]">
                    Assign an approved provider and manage contact sharing, quotes, and escrow
                  </span>
                </div>

                {filteredRequests.length === 0 ? (
                  <div className="p-10 text-center space-y-1.5">
                    <p className="text-sm font-bold text-[var(--theme-primary)]">
                      {requestFilter === 'all'
                        ? 'No customer event briefs yet'
                        : 'No requests match this status filter'}
                    </p>
                    <p className="text-xs text-[var(--theme-ink-muted)]">
                      New custom service requests submitted by customers will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--theme-border)]">
                    {filteredRequests.map((req) => {
                      const isBusy = busyId === req.id;
                      const priv = privateContacts[req.id];
                      const customerUser = usersByUid[req.customerId];
                      const assignedProvider = req.assignedProviderId
                        ? providersByUid[req.assignedProviderId]
                        : undefined;
                      const selectedProvUid = assignDrafts[req.id] ?? req.assignedProviderId ?? '';

                      return (
                        <div key={req.id} className="p-5 sm:p-6 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-ink-muted)]">
                              <span className="font-mono-tabular font-bold text-[var(--theme-accent-text)]">
                                {req.trackerCode}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-bold text-[var(--theme-primary)]">
                                {getCatalogName(req.catalog)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {req.eventType} ({req.guestCount} guests)
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {req.district} · {req.date}
                              </span>
                            </div>
                            <JobStatusLabel status={req.status} />
                          </div>

                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                            <div className="lg:col-span-6 space-y-2 text-xs">
                              <p className="text-[var(--theme-ink)] leading-relaxed">{req.brief}</p>
                              <p className="text-[var(--theme-ink-muted)]">
                                Landmark:{' '}
                                <span className="text-[var(--theme-ink)] font-medium">
                                  {req.landmark}
                                </span>
                              </p>
                              <p className="text-[var(--theme-ink-muted)]">
                                Host:{' '}
                                <span className="font-semibold text-[var(--theme-primary)]">
                                  {priv?.hostName || customerUser?.name || 'Customer'}
                                </span>
                                {priv ? (
                                  <>
                                    {' '}
                                    ·{' '}
                                    <span className="font-mono-tabular font-semibold">
                                      {priv.hostPhone}
                                    </span>
                                  </>
                                ) : null}
                                {customerUser?.email ? ` · ${customerUser.email}` : ''}
                              </p>
                              {req.quoteAmount > 0 && (
                                <p className="text-[var(--theme-ink)]">
                                  Quote:{' '}
                                  <span className="font-mono-tabular font-bold">
                                    {formatUGX(req.quoteAmount)}
                                  </span>{' '}
                                  (50% deposit:{' '}
                                  <span className="font-mono-tabular">
                                    {formatUGX(req.depositAmount)}
                                  </span>
                                  )
                                </p>
                              )}
                            </div>

                            <div className="lg:col-span-6 bg-[var(--theme-bg)] border border-[var(--theme-border)] rounded-xl p-4 space-y-3">
                              {(() => {
                                const districtMatched = approvedProviders
                                  .filter((prov) => providerServesDistrict(prov, req.district))
                                  .sort((a, b) => {
                                    const aCat = a.catalog === req.catalog ? 0 : 1;
                                    const bCat = b.catalog === req.catalog ? 0 : 1;
                                    return aCat - bCat;
                                  });
                                const exactCatalogMatches = districtMatched.filter(
                                  (prov) => prov.catalog === req.catalog
                                ).length;
                                const showAllUganda = Boolean(showAllDistrictsMap[req.id]);
                                const baseCandidates = showAllUganda
                                  ? [...approvedProviders].sort((a, b) => {
                                      const aServes = providerServesDistrict(a, req.district) ? 0 : 1;
                                      const bServes = providerServesDistrict(b, req.district) ? 0 : 1;
                                      if (aServes !== bServes) return aServes - bServes;
                                      const aCat = a.catalog === req.catalog ? 0 : 1;
                                      const bCat = b.catalog === req.catalog ? 0 : 1;
                                      return aCat - bCat;
                                    })
                                  : districtMatched;
                                const selectableProviders =
                                  assignedProvider &&
                                  !baseCandidates.some((p) => p.uid === assignedProvider.uid)
                                    ? [assignedProvider, ...baseCandidates]
                                    : baseCandidates;

                                return (
                                  <>
                                    <div className="flex flex-col sm:flex-row gap-2">
                                      <select
                                        aria-label={`Assign approved provider for ${req.trackerCode}`}
                                        value={selectedProvUid}
                                        onChange={(e) =>
                                          setAssignDrafts((prev) => ({
                                            ...prev,
                                            [req.id]: e.target.value,
                                          }))
                                        }
                                        className="flex-1 min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-2 text-xs font-medium text-[var(--theme-ink)]"
                                      >
                                        <option value="">
                                          {selectableProviders.length === 0
                                            ? `No approved providers serve ${req.district} yet`
                                            : `Select Approved Provider (${req.district})...`}
                                        </option>
                                        {selectableProviders.map((prov) => {
                                          const servesReqDist = providerServesDistrict(
                                            prov,
                                            req.district
                                          );
                                          return (
                                            <option key={prov.uid} value={prov.uid}>
                                              {prov.businessName} — {getCatalogName(prov.catalog)} (
                                              {servesReqDist ? `Serves ${req.district}` : prov.district})
                                            </option>
                                          );
                                        })}
                                      </select>
                                      <button
                                        type="button"
                                        disabled={isBusy || !selectedProvUid}
                                        onClick={() => handleAssignProvider(req)}
                                        className="min-h-[44px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl whitespace-nowrap cursor-pointer transition-colors"
                                      >
                                        {req.assignedProviderId ? 'Reassign' : 'Assign Job'}
                                      </button>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--theme-ink-muted)]">
                                      <span>
                                        Matching <strong className="text-[var(--theme-primary)]">{req.district}</strong>:{' '}
                                        <span className="font-mono-tabular font-semibold">
                                          {districtMatched.length}
                                        </span>{' '}
                                        serving district ·{' '}
                                        <span className="font-mono-tabular font-semibold">
                                          {exactCatalogMatches}
                                        </span>{' '}
                                        in {getCatalogName(req.catalog)}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setShowAllDistrictsMap((prev) => ({
                                            ...prev,
                                            [req.id]: !showAllUganda,
                                          }))
                                        }
                                        className="font-bold text-[var(--theme-accent-text)] hover:underline cursor-pointer"
                                      >
                                        {showAllUganda
                                          ? `Filter to ${req.district} only`
                                          : 'Show all Uganda providers'}
                                      </button>
                                    </div>
                                  </>
                                );
                              })()}

                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[var(--theme-ink-muted)]">
                                    Assigned:{' '}
                                    <strong className="text-[var(--theme-primary)]">
                                      {assignedProvider
                                        ? assignedProvider.businessName
                                        : 'Unassigned'}
                                    </strong>
                                  </span>
                                  {req.assignedProviderId && (
                                    <span
                                      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                                        req.providerStatus === 'declined'
                                          ? 'bg-[#FFF1F2] text-[#9F1239] border-[#9F1239]/25'
                                          : req.providerStatus === 'delivered'
                                            ? 'bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] border-[var(--theme-primary)]/25'
                                            : req.providerStatus === 'accepted'
                                              ? 'bg-[var(--theme-accent-tint)] text-[var(--theme-accent-text)] border-[var(--theme-accent-border)]'
                                              : 'bg-[var(--theme-surface)] text-[var(--theme-ink-muted)] border-[var(--theme-border)]'
                                      }`}
                                    >
                                      {req.providerStatus === 'delivered'
                                        ? 'Provider Marked Delivered'
                                        : req.providerStatus === 'accepted'
                                          ? 'Provider Accepted'
                                          : req.providerStatus === 'declined'
                                            ? 'Provider Declined'
                                            : 'Awaiting Provider Reply'}
                                    </span>
                                  )}
                                </div>

                                {req.assignedProviderId && (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleSyncGrant(req)}
                                      className="min-h-[40px] text-xs font-semibold px-3 py-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-primary)] hover:bg-[var(--theme-card-subtle)] cursor-pointer transition-colors"
                                    >
                                      Sync Portfolio Access
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleToggleShareContact(req)}
                                      className={`min-h-[40px] text-xs font-bold px-3 py-1.5 rounded-xl border cursor-pointer transition-colors ${
                                        req.contactSharedWithProvider
                                          ? 'border-[var(--theme-accent-border)] bg-[var(--theme-accent-tint)] text-[var(--theme-accent-text)] hover:bg-[var(--theme-accent)]/20'
                                          : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-ink)] hover:bg-[var(--theme-card-subtle)]'
                                      }`}
                                    >
                                      {req.contactSharedWithProvider
                                        ? 'Revoke Customer Phone Access'
                                        : 'Share Customer Phone with Provider'}
                                    </button>
                                  </div>
                                )}
                              </div>

                              {req.providerStatus === 'declined' && req.providerDeclineReason && (
                                <p className="text-xs text-[#9F1239] bg-[#FFF1F2] border border-[#9F1239]/25 rounded-lg px-3 py-2">
                                  Decline reason: {req.providerDeclineReason}
                                </p>
                              )}

                              {(req.status === 'ASSIGNED' || req.status === 'PROPOSED') && (
                                <div className="pt-2 border-t border-[var(--theme-border)] space-y-2">
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <input
                                      type="number"
                                      min={50000}
                                      step={50000}
                                      placeholder="Quote (UGX)"
                                      aria-label={`Quote amount for ${req.trackerCode}`}
                                      value={
                                        quoteDrafts[req.id] ??
                                        (req.quoteAmount > 0 ? String(req.quoteAmount) : '')
                                      }
                                      onChange={(e) =>
                                        setQuoteDrafts((prev) => ({
                                          ...prev,
                                          [req.id]: e.target.value,
                                        }))
                                      }
                                      className="min-h-[40px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-1.5 text-xs font-mono-tabular text-[var(--theme-ink)]"
                                    />
                                    <input
                                      type="text"
                                      placeholder="Quote note (optional)"
                                      aria-label={`Quote note for ${req.trackerCode}`}
                                      value={noteDrafts[req.id] ?? ''}
                                      onChange={(e) =>
                                        setNoteDrafts((prev) => ({
                                          ...prev,
                                          [req.id]: e.target.value,
                                        }))
                                      }
                                      className="min-h-[40px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-1.5 text-xs text-[var(--theme-ink)]"
                                    />
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleSubmitQuote(req)}
                                      className="min-h-[40px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-50 text-white text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer transition-colors"
                                    >
                                      {req.status === 'PROPOSED' ? 'Update Quote' : 'Issue Quote'}
                                    </button>
                                  </div>
                                </div>
                              )}

                              {req.status === 'PROPOSED' && (
                                <div className="pt-2 border-t border-[var(--theme-border)] grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  <select
                                    aria-label={`Deposit method for ${req.trackerCode}`}
                                    value={depositMethodDrafts[req.id] || 'MTN MoMo'}
                                    onChange={(e) =>
                                      setDepositMethodDrafts((prev) => ({
                                        ...prev,
                                        [req.id]: e.target.value as PaymentMethod,
                                      }))
                                    }
                                    className="min-h-[40px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-1.5 text-xs text-[var(--theme-ink)]"
                                  >
                                    {safeArray(PAYMENT_METHODS).map((m) => (
                                      <option key={m.id} value={m.id}>
                                        {m.id}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="text"
                                    placeholder="Last 4 digits or token"
                                    aria-label={`Deposit ref for ${req.trackerCode}`}
                                    value={depositRefDrafts[req.id] ?? ''}
                                    onChange={(e) =>
                                      setDepositRefDrafts((prev) => ({
                                        ...prev,
                                        [req.id]: e.target.value,
                                      }))
                                    }
                                    className="min-h-[40px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-1.5 text-xs font-mono-tabular text-[var(--theme-ink)]"
                                  />
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleRecordDeposit(req)}
                                    className="min-h-[40px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-50 text-white text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer transition-colors"
                                  >
                                    Record 50% Escrow
                                  </button>
                                </div>
                              )}

                              {req.status === 'DEPOSIT_PAID' && (
                                <div className="pt-2 border-t border-[var(--theme-border)] flex justify-end">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleAdvanceStatus(req, 'IN_PROGRESS')}
                                    className="min-h-[44px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer transition-colors"
                                  >
                                    Mark In Progress
                                  </button>
                                </div>
                              )}

                              {req.status === 'IN_PROGRESS' && (
                                <div className="pt-2 border-t border-[var(--theme-border)] flex justify-end">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleAdvanceStatus(req, 'COMPLETED')}
                                    className="min-h-[44px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer transition-colors"
                                  >
                                    Mark Delivery Completed
                                  </button>
                                </div>
                              )}

                              {req.status === 'COMPLETED' && (
                                <div className="pt-2 border-t border-[var(--theme-border)] text-[11px] text-[var(--theme-ink-muted)]">
                                  Booking completed — the customer can submit 1 photo review from{' '}
                                  <strong className="text-[var(--theme-primary)]">
                                    My Requests
                                  </strong>{' '}
                                  for admin moderation.
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 4. ESCROW & PAYMENTS */}
          {activeSection === 'escrow' && (
            <div className="space-y-5">
              {/* Escrow Financial Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-5 shadow-sm">
                  <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                    Deposits Held in Escrow
                  </p>
                  <p className="font-mono-tabular text-2xl font-bold text-[var(--theme-accent-text)] mt-1.5">
                    {formatUGX(summary.escrowHeldTotal)}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    <span className="font-mono-tabular font-semibold">{escrowCounts.held}</span>{' '}
                    deposit(s) awaiting payout
                  </p>
                </div>

                <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-5 shadow-sm">
                  <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                    Payouts to Release (Net 90%)
                  </p>
                  <p className="font-mono-tabular text-2xl font-bold text-[var(--theme-primary)] mt-1.5">
                    {formatUGX(escrowCounts.heldNetPayoutTotal)}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    Already released:{' '}
                    <span className="font-mono-tabular font-semibold">
                      {formatUGX(summary.releasedPayoutTotal)}
                    </span>
                  </p>
                </div>

                <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-5 shadow-sm">
                  <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                    Commission Earned (10%)
                  </p>
                  <p className="font-mono-tabular text-2xl font-bold text-[var(--theme-primary)] mt-1.5">
                    {formatUGX(summary.commissionEarnedTotal)}
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                    Retained automatically upon payout release
                  </p>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center gap-2">
                {([
                  { id: 'all', label: `All (${escrowCounts.all})` },
                  { id: 'held', label: `Held (${escrowCounts.held})` },
                  { id: 'released', label: `Released (${escrowCounts.released})` },
                  { id: 'disputed', label: `Disputed (${escrowCounts.disputed})` },
                  { id: 'refunded', label: `Refunded (${escrowCounts.refunded})` },
                ] as { id: EscrowFilter; label: string }[]).map((filterItem) => (
                  <button
                    key={filterItem.id}
                    type="button"
                    onClick={() => setEscrowFilter(filterItem.id)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      escrowFilter === filterItem.id
                        ? 'bg-[var(--theme-accent-btn)] text-white border-[var(--theme-accent-btn)] shadow-sm'
                        : 'bg-[var(--theme-card)] text-[var(--theme-primary)] border-[var(--theme-border)] hover:bg-[var(--theme-card-subtle)]'
                    }`}
                  >
                    {filterItem.label}
                  </button>
                ))}
              </div>

              <section className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--theme-primary)]">
                    In-App Escrow Ledger
                  </h2>
                  <span className="text-xs text-[var(--theme-ink-muted)]">
                    Payouts release to assigned providers minus 10% platform commission
                  </span>
                </div>

                {filteredPayments.length === 0 ? (
                  <div className="p-10 text-center space-y-1.5">
                    <p className="text-sm font-bold text-[var(--theme-primary)]">
                      {escrowFilter === 'all'
                        ? 'No escrow deposits recorded yet'
                        : `No ${escrowFilter} escrow records`}
                    </p>
                    <p className="text-xs text-[var(--theme-ink-muted)]">
                      Deposits recorded on quoted requests will appear here for release or review.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto bg-[var(--theme-surface)]">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[var(--theme-border)] bg-[var(--theme-card-subtle)]/65 text-xs font-semibold text-[var(--theme-primary)]">
                          <th className="py-3 px-5">Tracker / Host</th>
                          <th className="py-3 px-4">Assigned Provider</th>
                          <th className="py-3 px-4">Method</th>
                          <th className="py-3 px-4 text-right">Deposit</th>
                          <th className="py-3 px-4 text-right">Fee (10%)</th>
                          <th className="py-3 px-4 text-right">Net Payout</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--theme-border)]">
                        {filteredPayments.map((pay) => {
                          const isBusy = busyId === pay.id;
                          const linkedReq = requestsById[pay.requestId];
                          const hostName =
                            privateContacts[pay.requestId]?.hostName ||
                            usersByUid[pay.customerId]?.name ||
                            'Customer';
                          const provName =
                            (linkedReq?.assignedProviderId &&
                              providersByUid[linkedReq.assignedProviderId]?.businessName) ||
                            'Assigned Provider';
                          const netPayout = Math.max(0, pay.amount - pay.commission);

                          return (
                            <tr
                              key={pay.id}
                              className="hover:bg-[var(--theme-card-subtle)]/35 transition-colors"
                            >
                              <td className="py-3.5 px-5">
                                <p className="font-mono-tabular font-bold text-[var(--theme-accent-text)]">
                                  {linkedReq?.trackerCode || pay.requestId}
                                </p>
                                <p className="text-xs text-[var(--theme-ink-muted)]">
                                  {hostName} · {pay.id}
                                </p>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[var(--theme-ink)]">
                                <p className="font-semibold text-[var(--theme-primary)]">
                                  {provName}
                                </p>
                                <p className="text-[var(--theme-ink-muted)]">
                                  {getCatalogName(linkedReq?.catalog)}
                                </p>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-[var(--theme-ink)]">
                                <p>{pay.method}</p>
                                <p className="font-mono-tabular text-[var(--theme-ink-muted)]">
                                  {pay.accountRef}
                                </p>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-right font-mono-tabular font-semibold text-[var(--theme-ink)]">
                                {formatUGX(pay.amount)}
                              </td>
                              <td className="py-3.5 px-4 text-xs text-right font-mono-tabular text-[var(--theme-ink-muted)]">
                                {formatUGX(pay.commission)}
                              </td>
                              <td className="py-3.5 px-4 text-xs text-right font-mono-tabular font-bold text-[var(--theme-primary)]">
                                {formatUGX(netPayout)}
                              </td>
                              <td className="py-3.5 px-4">
                                <EscrowStatusLabel status={pay.status} />
                              </td>
                              <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                                {pay.status === 'held' ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleReleasePayout(pay)}
                                      className="min-h-[40px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer transition-colors"
                                    >
                                      Release Payout
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleDisputeOrRefund(pay, 'disputed')}
                                      className="min-h-[40px] border border-[var(--theme-accent-border)] bg-[var(--theme-accent-tint)] hover:bg-[var(--theme-accent)]/20 disabled:opacity-60 text-[var(--theme-accent-text)] text-xs font-semibold px-3 py-2 rounded-xl cursor-pointer transition-colors"
                                    >
                                      Dispute
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleDisputeOrRefund(pay, 'refunded')}
                                      className="min-h-[40px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card)] disabled:opacity-60 text-[var(--theme-ink)] text-xs font-semibold px-3 py-2 rounded-xl cursor-pointer transition-colors"
                                    >
                                      Refund
                                    </button>
                                  </>
                                ) : (
                                  <span className="text-xs text-[var(--theme-ink-muted)]">
                                    Settled
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 5. REVIEWS */}
          {activeSection === 'reviews' && (
            <div className="space-y-5">
              {/* Status Filter Bar */}
              <div className="flex flex-wrap items-center gap-2">
                {([
                  { id: 'all', label: `All (${reviewCounts.all})` },
                  { id: 'pending', label: `Pending (${reviewCounts.pending})` },
                  { id: 'approved', label: `Approved (${reviewCounts.approved})` },
                  { id: 'rejected', label: `Rejected (${reviewCounts.rejected})` },
                ] as { id: ReviewFilter; label: string }[]).map((filterItem) => (
                  <button
                    key={filterItem.id}
                    type="button"
                    onClick={() => setReviewFilter(filterItem.id)}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      reviewFilter === filterItem.id
                        ? 'bg-[var(--theme-accent-btn)] text-white border-[var(--theme-accent-btn)] shadow-sm'
                        : 'bg-[var(--theme-card)] text-[var(--theme-primary)] border-[var(--theme-border)] hover:bg-[var(--theme-card-subtle)]'
                    }`}
                  >
                    {filterItem.label}
                  </button>
                ))}
              </div>

              <section className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[var(--theme-primary)]">
                      Customer Photo Reviews &amp; Moderation
                    </h2>
                    <p className="text-xs text-[var(--theme-ink-muted)] mt-0.5">
                      New customer reviews start as pending. Only approved reviews appear on the
                      public home page.
                    </p>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[var(--theme-accent-text)]">
                    {reviewCounts.pending} pending · {reviewCounts.all} total
                  </span>
                </div>

                {filteredReviews.length === 0 ? (
                  <div className="p-10 text-center space-y-1.5">
                    <p className="text-sm font-bold text-[var(--theme-primary)]">No reviews yet</p>
                    <p className="text-xs text-[var(--theme-ink-muted)]">
                      {reviewFilter === 'all'
                        ? 'Customer reviews and event photos submitted from completed requests will appear here.'
                        : `No ${reviewFilter} reviews right now.`}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--theme-border)]">
                    {filteredReviews.map((r) => {
                      const isBusy = busyId === r.id;
                      const linkedReq = requestsById[r.requestId];
                      const photos = safeArray<string>(r.photos);

                      return (
                        <div
                          key={r.id}
                          className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                        >
                          <div className="space-y-2.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-ink-muted)]">
                              <span className="font-bold text-[var(--theme-primary)]">
                                {r.reviewerFirstName || 'Customer'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{getCatalogName(r.catalog)}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">
                                {linkedReq?.trackerCode || r.requestId}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono-tabular font-bold text-[var(--theme-accent-text)]">
                                <Star
                                  className="w-3.5 h-3.5 fill-[var(--theme-accent)] text-[var(--theme-accent)]"
                                  aria-hidden="true"
                                />
                                <span>{r.rating}/5</span>
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[11px] font-bold capitalize ${
                                  r.moderationStatus === 'approved'
                                    ? 'bg-[var(--theme-accent-tint)] text-[var(--theme-accent-text)] border-[var(--theme-accent-border)]'
                                    : r.moderationStatus === 'rejected'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800/70'
                                      : 'bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] border-[var(--theme-border)]'
                                }`}
                              >
                                {r.moderationStatus}
                              </span>
                            </div>

                            <p className="text-sm text-[var(--theme-ink)] leading-relaxed">
                              {r.comment}
                            </p>

                            {photos.length > 0 && (
                              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                {photos.map((photoUrl, idx) => (
                                  <button
                                    key={`${photoUrl}-${idx}`}
                                    type="button"
                                    onClick={() => setLightboxReviewPhoto(photoUrl)}
                                    className="w-24 h-20 rounded-xl overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-card-subtle)] cursor-pointer hover:ring-2 hover:ring-[var(--theme-accent)] transition-all"
                                  >
                                    <img
                                      src={photoUrl}
                                      alt={`Review photo ${idx + 1} for ${getCatalogName(
                                        r.catalog
                                      )}`}
                                      loading="lazy"
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {r.moderationStatus !== 'approved' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleModerateReview(r, 'approved')}
                                className="min-h-[44px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer transition-colors"
                              >
                                Approve
                              </button>
                            )}
                            {r.moderationStatus !== 'rejected' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleModerateReview(r, 'rejected')}
                                className="min-h-[44px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-ink)] hover:bg-[var(--theme-card-subtle)] disabled:opacity-60 text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer transition-colors"
                              >
                                Reject
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteReview(r)}
                              className="min-h-[44px] inline-flex items-center gap-1.5 border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200 dark:hover:bg-rose-950/70 disabled:opacity-60 text-xs font-semibold px-4 py-2 rounded-xl cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 6. CATALOG PHOTOS */}
          {activeSection === 'gallery' && (
            <div className="space-y-6">
              <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--theme-border)]">
                  <div>
                    <h2 className="text-base font-bold text-[var(--theme-primary)]">
                      Upload Home Page Catalog Photo
                    </h2>
                    <p className="text-xs text-[var(--theme-ink-muted)]">
                      Upload JPG, PNG, or WEBP photos (max 5 MB each). Live uploaded photos appear
                      ahead of the built-in showcase photos on the home page.
                    </p>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[var(--theme-primary)]">
                    {safeArray<CatalogGalleryPhoto>(catalogPhotos).length} live photo(s)
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  <div className="md:col-span-4">
                    <label
                      htmlFor="admin-gallery-catalog"
                      className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                    >
                      Target Event Catalog
                    </label>
                    <select
                      id="admin-gallery-catalog"
                      value={galleryCatalog}
                      onChange={(e) => setGalleryCatalog(e.target.value as CatalogId)}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                    >
                      {safeArray(CATALOGS).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-5">
                    <label
                      htmlFor="admin-gallery-caption"
                      className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
                    >
                      Photo Caption (Optional)
                    </label>
                    <input
                      id="admin-gallery-caption"
                      type="text"
                      maxLength={160}
                      value={galleryCaption}
                      onChange={(e) => setGalleryCaption(e.target.value)}
                      placeholder="e.g., Kwanjula marquee setup in Wakiso — 250 guests"
                      className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3.5 py-2 text-xs text-[var(--theme-ink)] placeholder:text-[var(--theme-ink-muted)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label
                      className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-colors shadow-sm ${
                        isUploadingGallery ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'
                      }`}
                    >
                      {isUploadingGallery ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {isUploadingGallery
                          ? galleryUploadProgress > 0
                            ? `Uploading... ${galleryUploadProgress}%`
                            : 'Uploading...'
                          : 'Upload Photo (5 MB max)'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={isUploadingGallery}
                        onChange={handleGalleryUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
                <h3 className="text-sm font-bold text-[var(--theme-primary)]">
                  {getCatalogName(galleryCatalog)} — Live Uploaded Photos
                </h3>
                {(() => {
                  const liveForCatalog = safeArray<CatalogGalleryPhoto>(catalogPhotos).filter(
                    (p) => p.catalog === galleryCatalog
                  );
                  const builtInSamples = safeArray(CATALOG_SAMPLE_GALLERIES[galleryCatalog]);

                  return (
                    <div className="space-y-6">
                      {liveForCatalog.length === 0 ? (
                        <p className="text-xs text-[var(--theme-ink-muted)] bg-[var(--theme-card-subtle)]/45 border border-[var(--theme-border)] rounded-xl p-4">
                          {builtInSamples.length > 0
                            ? `No custom photos uploaded for ${getCatalogName(
                                galleryCatalog
                              )} yet. Visitors currently see the built-in showcase photos below.`
                            : `No custom photos uploaded for ${getCatalogName(
                                galleryCatalog
                              )} yet. Upload a photo above to expand this catalog gallery.`}
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                          {liveForCatalog.map((photo) => {
                            const isBusy = busyId === photo.id;
                            return (
                              <div
                                key={photo.id}
                                className="border border-[var(--theme-border)] rounded-xl overflow-hidden bg-[var(--theme-bg)] flex flex-col justify-between"
                              >
                                <div className="aspect-[4/3] bg-[var(--theme-card-subtle)] overflow-hidden">
                                  <img
                                    src={photo.imageUrl}
                                    alt={photo.caption || getCatalogName(photo.catalog)}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="p-3.5 space-y-2.5">
                                  <p className="text-xs text-[var(--theme-ink)] line-clamp-2">
                                    {photo.caption || 'Past function showcase photo'}
                                  </p>
                                  <div className="grid grid-cols-2 gap-2">
                                    <label
                                      className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 border border-[var(--theme-border)] bg-[var(--theme-card)] hover:bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] text-xs font-bold px-3 py-2 rounded-xl ${
                                        isBusy ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'
                                      }`}
                                    >
                                      {isBusy ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                      ) : (
                                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                                      )}
                                      <span>
                                        {isBusy
                                          ? replaceUploadProgress > 0
                                            ? `Uploading... ${replaceUploadProgress}%`
                                            : 'Working...'
                                          : 'Replace'}
                                      </span>
                                      <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        disabled={isBusy}
                                        onChange={(e) => handleReplaceGalleryPhoto(photo, e)}
                                        className="sr-only"
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleDeleteGalleryPhoto(photo)}
                                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 border border-rose-200 bg-white hover:bg-rose-50 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200 dark:hover:bg-rose-950/70 disabled:opacity-50 text-rose-700 text-xs font-bold px-3 py-2 rounded-xl cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>{isBusy ? 'Removing...' : 'Remove'}</span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="pt-4 border-t border-[var(--theme-border)] space-y-3">
                        <p className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                          Built-In Home Showcase ({builtInSamples.length})
                          {liveForCatalog.length > 0 && builtInSamples.length > 0
                            ? ' — Live uploads appear first above'
                            : ''}
                        </p>
                        {builtInSamples.length === 0 ? (
                          <p className="text-xs text-[var(--theme-ink-muted)] bg-[var(--theme-card-subtle)]/45 border border-[var(--theme-border)] rounded-xl p-3.5">
                            No built-in photos assigned to {getCatalogName(galleryCatalog)}. Upload
                            photos above to display them in this catalog gallery.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {builtInSamples.map((sample) => (
                              <div
                                key={sample.id}
                                className="border border-[var(--theme-border)] rounded-xl overflow-hidden bg-[var(--theme-bg)]"
                              >
                                <div className="aspect-[4/3] bg-[var(--theme-card-subtle)] overflow-hidden">
                                  <img
                                    src={sample.imageUrl}
                                    alt={sample.alt || sample.caption}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <p className="p-2.5 text-[11px] text-[var(--theme-ink-muted)] line-clamp-2">
                                  {sample.caption}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* 7. AUDIT LOG */}
          {activeSection === 'audit' && (
            <section className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[var(--theme-primary)]">
                  System Audit Logs (Immutable, Admin Only)
                </h2>
                <span className="font-mono-tabular text-xs font-semibold text-[var(--theme-ink-muted)]">
                  {safeArray<AuditLogEntry>(auditLogs).length} event(s)
                </span>
              </div>

              {safeArray<AuditLogEntry>(auditLogs).length === 0 ? (
                <div className="p-10 text-center space-y-1.5">
                  <p className="text-sm font-bold text-[var(--theme-primary)]">
                    No audit log entries recorded yet
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)]">
                    Every state mutation records who, action, target, and server timestamp.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto bg-[var(--theme-surface)]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--theme-border)] bg-[var(--theme-card-subtle)]/65 font-semibold text-[var(--theme-primary)]">
                        <th className="py-3 px-5">When</th>
                        <th className="py-3 px-4">Action</th>
                        <th className="py-3 px-4">Who</th>
                        <th className="py-3 px-4">Target</th>
                        <th className="py-3 px-5">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--theme-border)]">
                      {safeArray<AuditLogEntry>(auditLogs).map((log) => {
                        const actor = usersByUid[log.who];
                        return (
                          <tr
                            key={log.id}
                            className="hover:bg-[var(--theme-card-subtle)]/35 transition-colors"
                          >
                            <td className="py-3 px-5 font-mono-tabular text-[var(--theme-ink-muted)] whitespace-nowrap">
                              {new Date(log.when).toLocaleString()}
                            </td>
                            <td className="py-3 px-4 font-mono-tabular font-bold text-[var(--theme-accent-text)]">
                              {log.action}
                            </td>
                            <td className="py-3 px-4 text-[var(--theme-ink)]">
                              {actor ? `${actor.name} (${actor.email})` : log.who}
                            </td>
                            <td className="py-3 px-4 font-mono-tabular text-[var(--theme-ink-muted)]">
                              {log.targetPath}
                            </td>
                            <td className="py-3 px-5 text-[var(--theme-ink-muted)]">
                              {log.details}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Lightbox for Review Photo Inspection */}
      {lightboxReviewPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Review photo viewer"
          className="fixed inset-0 z-50 bg-[#171717]/88 flex items-center justify-center p-4"
          onClick={() => setLightboxReviewPhoto(null)}
        >
          <button
            type="button"
            aria-label="Close review photo"
            onClick={() => setLightboxReviewPhoto(null)}
            className="absolute top-4 right-4 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <img
            src={lightboxReviewPhoto}
            alt="Full size customer review photo"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
