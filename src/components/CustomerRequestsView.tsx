import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Download,
  Eye,
  FileText,
  Loader2,
  Lock,
  Plus,
  Printer,
  Smartphone,
  Star,
  X,
} from 'lucide-react';
import { CONCIERGE_EMAIL, CONTACT_NUMBERS } from '../client/contactConfig';
import {
  ALLOWED_PORTFOLIO_IMAGE_TYPES,
  MAX_PORTFOLIO_IMAGE_BYTES,
  customerSubmitCompletedReview,
  customerUpdateOwnBrief,
} from '../client/firestoreService';
import {
  PAYMENT_METHODS,
  formatUGX,
  getCatalogName,
  safeArray,
  type District,
  type EscrowPayment,
  type EventRequest,
  type PaymentMethod,
  type ProviderPortfolio,
  type UserAccount,
  type VerifiedReview,
} from '../shared/types';
import { BRAND_LOGO_OFFICIAL_SRC, BrandLogo } from './BrandLogo';
import { SingleLocationSelector } from './LocationSelector';
import { PortfolioShowcaseCard } from './PortfolioShowcaseCard';
import { EscrowStatusLabel, JobStatusLabel } from './StatusText';

interface CustomerRequestsViewProps {
  user: User;
  userAccount?: UserAccount | null;
  requests: EventRequest[];
  payments: EscrowPayment[];
  assignedPortfolios: Record<string, ProviderPortfolio | null>;
  reviews: VerifiedReview[];
  approvedReviews: VerifiedReview[];
  newlySubmittedCodes?: string[];
  onDismissConfirmationBanner?: () => void;
  onCreateNewRequest: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface PendingReviewPhoto {
  file: File;
  previewUrl: string;
}

const WORKFLOW_STEPS: { key: EventRequest['status']; label: string }[] = [
  { key: 'REQUESTED', label: '1. Requested' },
  { key: 'ASSIGNED', label: '2. Assigned' },
  { key: 'PROPOSED', label: '3. Quoted' },
  { key: 'DEPOSIT_PAID', label: '4. 50% Escrow' },
  { key: 'IN_PROGRESS', label: '5. In Prep' },
  { key: 'COMPLETED', label: '6. Completed' },
];

export function CustomerRequestsView({
  user,
  userAccount,
  requests,
  payments,
  assignedPortfolios,
  reviews,
  approvedReviews,
  newlySubmittedCodes = [],
  onDismissConfirmationBanner,
  onCreateNewRequest,
  onNotify,
}: CustomerRequestsViewProps) {
  const myRequests = safeArray<EventRequest>(requests);
  const myPayments = safeArray<EscrowPayment>(payments);
  const myReviews = safeArray<VerifiedReview>(reviews);

  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('MTN MoMo');
  const [editingReqId, setEditingReqId] = useState<string | null>(null);
  const [editBriefDraft, setEditBriefDraft] = useState<string>('');
  const [editGuestsDraft, setEditGuestsDraft] = useState<string>('100');
  const [editDistrictDraft, setEditDistrictDraft] = useState<District>('Kampala');
  const [editLandmarkDraft, setEditLandmarkDraft] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);
  const [inspectingProviderId, setInspectingProviderId] = useState<string | null>(null);
  const [confirmationReqId, setConfirmationReqId] = useState<string | null>(null);

  // Photo Review draft state (scoped by requestId)
  const [reviewRatingDrafts, setReviewRatingDrafts] = useState<Record<string, number>>({});
  const [reviewCommentDrafts, setReviewCommentDrafts] = useState<Record<string, string>>({});
  const [reviewPhotoDrafts, setReviewPhotoDrafts] = useState<
    Record<string, PendingReviewPhoto[]>
  >({});
  const [submittingReviewReqId, setSubmittingReviewReqId] = useState<string | null>(null);
  const [lightboxReviewPhoto, setLightboxReviewPhoto] = useState<string | null>(null);

  const paymentsByRequestId = useMemo(() => {
    const map: Record<string, EscrowPayment> = {};
    for (const p of myPayments) {
      if (p.requestId) map[p.requestId] = p;
    }
    return map;
  }, [myPayments]);

  const reviewsByRequestId = useMemo(() => {
    const map: Record<string, VerifiedReview> = {};
    for (const r of myReviews) {
      if (r.requestId) map[r.requestId] = r;
    }
    return map;
  }, [myReviews]);

  // On desktop, automatically select first request if none chosen; on mobile user taps to open detail
  const selectedRequest = useMemo(() => {
    if (selectedReqId) {
      const match = myRequests.find((r) => r.id === selectedReqId);
      if (match) return match;
    }
    return null;
  }, [myRequests, selectedReqId]);

  const activeDesktopRequest = selectedRequest || myRequests[0] || null;

  useEffect(() => {
    if (!inspectingProviderId && !lightboxReviewPhoto && !confirmationReqId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectingProviderId(null);
        setLightboxReviewPhoto(null);
        setConfirmationReqId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectingProviderId, lightboxReviewPhoto, confirmationReqId]);

  const confirmationReq = useMemo(
    () => (confirmationReqId ? myRequests.find((r) => r.id === confirmationReqId) || null : null),
    [confirmationReqId, myRequests]
  );

  const handleDownloadConfirmation = (req: EventRequest) => {
    const payment = paymentsByRequestId[req.id];
    const logoUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${BRAND_LOGO_OFFICIAL_SRC}`
        : BRAND_LOGO_OFFICIAL_SRC;
    const hostDisplay = escapeHtml(userAccount?.name || user.displayName || 'Valued Event Host');
    const docHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>BETH PLANS UG — Booking Confirmation ${escapeHtml(req.trackerCode)}</title>
  <style>
    body { font-family: Georgia, 'Times New Roman', serif; background: #F7F1E5; color: #171717; margin: 0; padding: 32px 16px; }
    .sheet { max-width: 720px; margin: 0 auto; background: #FFFFFF; border: 2px solid #C5A04A; border-radius: 16px; padding: 36px; }
    .header { display: flex; align-items: center; justify-content: space-between; background: #171717; color: #FFFFFF; border: 1px solid #C5A04A; border-radius: 12px; padding: 20px 24px; margin-bottom: 24px; gap: 16px; }
    .logo { height: 84px; width: auto; object-fit: contain; mix-blend-mode: screen; filter: drop-shadow(0 2px 8px rgba(0, 0, 0, 0.5)); background: transparent; border: 0; padding: 0; }
    .meta { text-align: right; font-family: Arial, sans-serif; font-size: 12px; color: #F5E6E3; }
    .title { font-size: 22px; text-transform: uppercase; letter-spacing: 0.08em; margin: 4px 0; color: #FFFFFF; }
    .subtitle { font-family: Arial, sans-serif; font-size: 11px; color: #C5A04A; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; font-family: Arial, sans-serif; font-size: 13px; margin: 20px 0; }
    .box { background: #F7F1E5; border: 1px solid #E5D9C3; border-radius: 10px; padding: 12px 14px; }
    .label { font-size: 11px; color: #7D5E16; font-weight: 700; text-transform: uppercase; margin-bottom: 4px; }
    .val { font-weight: 700; color: #171717; }
    .brief { background: #F5E6E3; border: 1px solid #E5D9C3; border-radius: 10px; padding: 14px; font-family: Arial, sans-serif; font-size: 13px; line-height: 1.55; }
    .footer { margin-top: 28px; border-top: 1px solid #E5D9C3; padding-top: 14px; font-family: Arial, sans-serif; font-size: 11px; color: #524B3E; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <img src="${escapeHtml(logoUrl)}" alt="BETH PLANS UG — Event & Function Organizer" class="logo" />
      <div class="meta">
        <div class="subtitle">Official Booking Confirmation</div>
        <h1 class="title">${escapeHtml(req.trackerCode)}</h1>
        <div>Issued: ${escapeHtml(new Date().toLocaleDateString())}</div>
      </div>
    </div>
    <div class="grid">
      <div class="box"><div class="label">Client Host</div><div class="val">${hostDisplay}</div></div>
      <div class="box"><div class="label">Service Catalog</div><div class="val">${escapeHtml(getCatalogName(req.catalog))}</div></div>
      <div class="box"><div class="label">Function &amp; Guests</div><div class="val">${escapeHtml(req.eventType)} · ${escapeHtml(String(req.guestCount))} guests</div></div>
      <div class="box"><div class="label">Event Date &amp; District</div><div class="val">${escapeHtml(req.date)} · ${escapeHtml(req.district)}</div></div>
      <div class="box"><div class="label">Venue Landmark</div><div class="val">${escapeHtml(req.landmark)}</div></div>
      <div class="box"><div class="label">Booking Status</div><div class="val">${escapeHtml(req.status)}</div></div>
      ${req.quoteAmount > 0 ? `<div class="box"><div class="label">Tailored Quote</div><div class="val">${escapeHtml(formatUGX(req.quoteAmount))}</div></div>` : ''}
      ${req.depositAmount > 0 ? `<div class="box"><div class="label">50% Escrow Deposit</div><div class="val">${escapeHtml(formatUGX(req.depositAmount))}</div></div>` : ''}
      ${payment ? `<div class="box"><div class="label">Escrow Receipt</div><div class="val">${escapeHtml(payment.id)} · ${escapeHtml(payment.method)} (${escapeHtml(payment.status)})</div></div>` : ''}
    </div>
    <div class="brief"><div class="label">Event Brief</div>${escapeHtml(req.brief)}</div>
    <div class="footer">
      <span>BETH PLANS UG · Event &amp; Function Organizer · Across Uganda</span>
      <span>${escapeHtml(CONCIERGE_EMAIL)} · ${escapeHtml(CONTACT_NUMBERS.map((n) => n.display).join(' / '))}</span>
    </div>
  </div>
</body>
</html>`;
    const blob = new Blob([docHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `BETH_PLANS_UG_Confirmation_${req.trackerCode}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(`Downloaded booking confirmation for ${req.trackerCode}.`, 'success');
  };

  const startEditBrief = (req: EventRequest) => {
    setEditingReqId(req.id);
    setEditBriefDraft(req.brief);
    setEditGuestsDraft(String(req.guestCount));
    setEditDistrictDraft(req.district);
    setEditLandmarkDraft(req.landmark);
  };

  const handleSaveBriefEdit = async (req: EventRequest) => {
    const parsedGuests = Number(editGuestsDraft);
    try {
      setIsSavingEdit(true);
      await customerUpdateOwnBrief(req, {
        brief: editBriefDraft,
        guestCount: parsedGuests,
        date: req.date,
        district: editDistrictDraft,
        landmark: editLandmarkDraft,
      });
      setEditingReqId(null);
      onNotify(`Updated brief details for ${req.trackerCode}.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update brief.', 'error');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleSelectReviewPhotos = (reqId: string, e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (picked.length === 0) return;

    const current = reviewPhotoDrafts[reqId] || [];
    const remainingSlots = Math.max(0, 3 - current.length);
    if (remainingSlots === 0) {
      onNotify('You can attach up to 3 photos per review.', 'info');
      return;
    }

    const nextItems: PendingReviewPhoto[] = [...current];
    for (const file of picked.slice(0, remainingSlots)) {
      if (
        !ALLOWED_PORTFOLIO_IMAGE_TYPES.includes(
          file.type as (typeof ALLOWED_PORTFOLIO_IMAGE_TYPES)[number]
        )
      ) {
        onNotify('Only JPG, PNG, or WEBP photos are allowed.', 'error');
        continue;
      }
      if (file.size <= 0 || file.size > MAX_PORTFOLIO_IMAGE_BYTES) {
        onNotify(`${file.name} exceeds the 5 MB photo limit.`, 'error');
        continue;
      }
      nextItems.push({
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (picked.length > remainingSlots) {
      onNotify('Maximum 3 photos per review — extra photos were skipped.', 'info');
    }

    setReviewPhotoDrafts((prev) => ({
      ...prev,
      [reqId]: nextItems,
    }));
  };

  const handleRemoveReviewPhoto = (reqId: string, index: number) => {
    setReviewPhotoDrafts((prev) => {
      const current = prev[reqId] || [];
      const removed = current[index];
      if (removed) {
        URL.revokeObjectURL(removed.previewUrl);
      }
      return {
        ...prev,
        [reqId]: current.filter((_, i) => i !== index),
      };
    });
  };

  const handleSubmitReview = async (req: EventRequest) => {
    const rating = reviewRatingDrafts[req.id] ?? 5;
    const comment = (reviewCommentDrafts[req.id] || '').trim();
    const pendingPhotos = reviewPhotoDrafts[req.id] || [];

    if (comment.length < 10) {
      onNotify('Please write at least 10 characters in your review.', 'error');
      return;
    }

    try {
      setSubmittingReviewReqId(req.id);
      await customerSubmitCompletedReview(user, userAccount, req, {
        rating,
        comment,
        files: pendingPhotos.map((p) => p.file),
      });
      for (const p of pendingPhotos) {
        URL.revokeObjectURL(p.previewUrl);
      }
      setReviewCommentDrafts((prev) => {
        const copy = { ...prev };
        delete copy[req.id];
        return copy;
      });
      setReviewRatingDrafts((prev) => {
        const copy = { ...prev };
        delete copy[req.id];
        return copy;
      });
      setReviewPhotoDrafts((prev) => {
        const copy = { ...prev };
        delete copy[req.id];
        return copy;
      });
      onNotify(
        `Thank you! Your review for ${req.trackerCode} was submitted and is pending admin approval.`,
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to submit review.', 'error');
    } finally {
      setSubmittingReviewReqId(null);
    }
  };

  const activePaymentSpec =
    safeArray(PAYMENT_METHODS).find((m) => m.id === paymentMethod) || PAYMENT_METHODS[0];
  const inspectingPortfolio = inspectingProviderId
    ? assignedPortfolios[inspectingProviderId] || null
    : null;

  const renderDetailPanel = (req: EventRequest) => {
    const payment = paymentsByRequestId[req.id];
    const existingReview = reviewsByRequestId[req.id];
    const draftRating = reviewRatingDrafts[req.id] ?? 5;
    const draftComment = reviewCommentDrafts[req.id] ?? '';
    const draftPhotos = reviewPhotoDrafts[req.id] || [];
    const isSubmittingReview = submittingReviewReqId === req.id;

    const assignedPortfolio = req.assignedProviderId
      ? assignedPortfolios[req.assignedProviderId] || null
      : null;
    const currentStepIdx = Math.max(
      0,
      WORKFLOW_STEPS.findIndex((s) => s.key === req.status)
    );

    return (
      <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
        {/* Mobile Back to List */}
        <button
          type="button"
          onClick={() => setSelectedReqId(null)}
          className="lg:hidden min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-[var(--theme-primary)] hover:text-[var(--theme-accent-text)] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to My Requests</span>
        </button>

        {/* Top Summary */}
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--theme-border)]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-ink-muted)]">
              <span className="font-mono-tabular font-bold text-[var(--theme-accent-text)]">
                {req.trackerCode}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{req.date}</span>
              <span aria-hidden="true">·</span>
              <span>{req.district}</span>
            </div>
            <h2 className="text-xl font-extrabold text-[var(--theme-primary)]">
              {getCatalogName(req.catalog)}
            </h2>
            <p className="text-xs text-[var(--theme-ink-muted)]">
              {req.eventType} · <span className="font-mono-tabular">{req.guestCount}</span> guests ·
              Landmark: {req.landmark}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <JobStatusLabel status={req.status} />
            <button
              type="button"
              onClick={() => setConfirmationReqId(req.id)}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-[#C5A04A] bg-[var(--theme-bg)] hover:bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] text-xs font-bold px-3 py-1.5 transition-colors cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[var(--theme-accent-text)]" aria-hidden="true" />
              <span>Booking Confirmation</span>
            </button>
          </div>
        </div>

        {/* 6-Step Progress */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 bg-[var(--theme-card-subtle)]/45 p-3 rounded-xl border border-[var(--theme-border)] text-[11px]">
          {safeArray(WORKFLOW_STEPS).map((step, idx) => {
            const reached = idx <= currentStepIdx;
            return (
              <div
                key={step.key}
                className={`truncate font-semibold ${
                  reached ? 'text-[var(--theme-primary)]' : 'text-[var(--theme-ink-muted)]/55'
                }`}
              >
                {step.label}
              </div>
            );
          })}
        </div>

        {/* Brief Details + Edit */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--theme-ink-muted)]">
              Custom Event Brief
            </h3>
            {req.status === 'REQUESTED' && editingReqId !== req.id && (
              <button
                type="button"
                onClick={() => startEditBrief(req)}
                className="min-h-[44px] px-2 text-xs font-bold text-[var(--theme-accent-text)] hover:text-[var(--theme-primary)] hover:underline cursor-pointer"
              >
                Edit Brief
              </button>
            )}
          </div>

          {editingReqId === req.id ? (
            <div className="bg-[var(--theme-bg)] border border-[var(--theme-border)] rounded-xl p-4 space-y-3">
              <textarea
                rows={3}
                value={editBriefDraft}
                onChange={(e) => setEditBriefDraft(e.target.value)}
                aria-label={`Edit brief for ${req.trackerCode}`}
                className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-2 text-sm sm:text-xs text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={editGuestsDraft}
                  onChange={(e) => setEditGuestsDraft(e.target.value)}
                  aria-label={`Edit guest count for ${req.trackerCode}`}
                  className="min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-2 text-sm sm:text-xs font-mono-tabular text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
                <input
                  type="text"
                  value={editLandmarkDraft}
                  onChange={(e) => setEditLandmarkDraft(e.target.value)}
                  aria-label={`Edit landmark for ${req.trackerCode}`}
                  className="min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-2 text-sm sm:text-xs text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
              </div>
              <SingleLocationSelector
                value={editDistrictDraft}
                onChange={setEditDistrictDraft}
                idPrefix={`edit-req-${req.id}`}
                regionLabel="Event Region"
                districtLabel="Event District"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingReqId(null)}
                  className="min-h-[44px] px-4 text-xs font-semibold text-[var(--theme-ink-muted)] hover:text-[var(--theme-ink)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSavingEdit}
                  onClick={() => handleSaveBriefEdit(req)}
                  className="min-h-[44px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] text-white text-xs font-bold px-4 rounded-xl cursor-pointer"
                >
                  {isSavingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[var(--theme-ink)] leading-relaxed bg-[var(--theme-bg)] border border-[var(--theme-border)] rounded-xl p-4">
              {req.brief}
            </p>
          )}
        </div>

        {/* Assigned Provider Card (Portfolio only, zero contact leak) */}
        {req.assignedProviderId && (
          <div className="bg-[var(--theme-card-subtle)]/55 border border-[var(--theme-border)] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[var(--theme-primary)]">
                {assignedPortfolio ? assignedPortfolio.businessName : 'Approved Provider Assigned'}
              </p>
              <p className="text-[11px] text-[var(--theme-ink-muted)]">
                {assignedPortfolio
                  ? assignedPortfolio.verified
                    ? 'Admin Verified Portfolio · Contact protected inside BETH PLANS UG'
                    : 'Assigned provider portfolio available'
                  : 'Provider profile appears once published by your assigned provider'}
              </p>
            </div>
            {assignedPortfolio && (
              <button
                type="button"
                onClick={() => setInspectingProviderId(req.assignedProviderId)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] border border-[var(--theme-border)] text-[var(--theme-primary)] text-xs font-bold px-4 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Eye className="w-4 h-4 text-[var(--theme-accent)]" aria-hidden="true" />
                <span>View Portfolio</span>
              </button>
            )}
          </div>
        )}

        {/* Proposal Quote & Escrow Status */}
        {req.proposalNote && (
          <div className="text-xs text-[var(--theme-ink)] bg-[var(--theme-bg)] border border-[var(--theme-border)] rounded-xl p-3.5">
            <span className="font-bold text-[var(--theme-primary)]">Quote Note: </span>
            {req.proposalNote}
          </div>
        )}

        {req.quoteAmount > 0 && (
          <div className="bg-[var(--theme-card-subtle)]/35 border border-[var(--theme-border)] rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[var(--theme-ink-muted)]">Tailored Quote</p>
                <p className="font-mono-tabular text-base font-extrabold text-[var(--theme-primary)]">
                  {formatUGX(req.quoteAmount)}
                </p>
              </div>
              <div>
                <p className="text-[var(--theme-ink-muted)]">50% Escrow Deposit</p>
                <p className="font-mono-tabular text-base font-extrabold text-[var(--theme-accent-text)]">
                  {formatUGX(req.depositAmount)}
                </p>
              </div>
            </div>

            {req.status === 'PROPOSED' && (
              <div className="pt-3 border-t border-[var(--theme-border)] space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--theme-primary)]">
                  <Lock className="w-3.5 h-3.5 text-[var(--theme-accent)]" aria-hidden="true" />
                  <span>Escrow Settlement Channels (Admin-Verified Treasury)</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {safeArray(PAYMENT_METHODS).map((m) => {
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`min-h-[48px] p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--theme-accent)] bg-[var(--theme-card-subtle)]/60 ring-1 ring-[var(--theme-accent)]/30'
                            : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)]/40'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--theme-ink)]">
                          {m.id.includes('MoMo') || m.id.includes('Airtel') ? (
                            <Smartphone
                              className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]"
                              aria-hidden="true"
                            />
                          ) : (
                            <CreditCard
                              className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">{m.id}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[var(--theme-ink-muted)] leading-relaxed">
                  Quote tracker <strong className="font-mono-tabular">{req.trackerCode}</strong> via{' '}
                  <strong>{activePaymentSpec.id}</strong> ({activePaymentSpec.subtitle}). Admin
                  verifies and records your 50% deposit ({formatUGX(req.depositAmount)}) into
                  BETH PLANS UG Escrow.
                </p>
              </div>
            )}
          </div>
        )}

        {payment && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-[var(--theme-accent-tint)] px-4 py-3 rounded-xl border border-[#C5A04A]">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={BRAND_LOGO_OFFICIAL_SRC}
                alt="BETH PLANS UG official seal"
                className="w-10 h-7 object-contain bg-transparent border-0 p-0 [filter:drop-shadow(0_1px_2px_rgba(23,23,23,0.45))] dark:mix-blend-screen dark:[filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.5))] shrink-0"
              />
              <span className="text-[var(--theme-ink)]">
                BETH PLANS UG Escrow Receipt{' '}
                <span className="font-mono-tabular font-bold">{payment.id}</span> ·{' '}
                {payment.method} ({payment.accountRef}) ·{' '}
                <span className="font-mono-tabular font-bold">{formatUGX(payment.amount)}</span>
              </span>
            </div>
            <EscrowStatusLabel status={payment.status} />
          </div>
        )}

        {/* Photo Review Section (Completed Requests Only — 1 review per completed request) */}
        {req.status === 'COMPLETED' && (
          <div className="pt-4 border-t border-[var(--theme-border)] space-y-3">
            {existingReview ? (
              <div className="bg-[var(--theme-bg)] border border-[var(--theme-border)] rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[var(--theme-accent-text)]">
                      Your Event Review
                    </p>
                    <p className="text-sm font-extrabold text-[var(--theme-primary)]">
                      {getCatalogName(existingReview.catalog)}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${
                      existingReview.moderationStatus === 'approved'
                        ? 'bg-[var(--theme-accent-tint)] text-[var(--theme-accent-text)] border-[var(--theme-accent-border)]'
                        : existingReview.moderationStatus === 'rejected'
                          ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800/70'
                          : 'bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] border-[var(--theme-border)]'
                    }`}
                  >
                    {existingReview.moderationStatus === 'approved'
                      ? 'Approved & Public'
                      : existingReview.moderationStatus === 'rejected'
                        ? 'Not Approved'
                        : 'Pending Admin Approval'}
                  </span>
                </div>

                <div className="flex items-center gap-1" aria-label={`${existingReview.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((starNum) => (
                    <Star
                      key={starNum}
                      className={`w-4 h-4 ${
                        starNum <= existingReview.rating
                          ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                          : 'text-[var(--theme-border)]'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                  <span className="ml-1.5 text-xs font-mono-tabular font-bold text-[var(--theme-primary)]">
                    {existingReview.rating}/5
                  </span>
                </div>

                <p className="text-sm text-[var(--theme-ink)] leading-relaxed">
                  “{existingReview.comment}”
                </p>

                {safeArray<string>(existingReview.photos).length > 0 && (
                  <div className="grid grid-cols-3 gap-2.5 pt-1">
                    {safeArray<string>(existingReview.photos).map((photoUrl, idx) => (
                      <button
                        key={`${photoUrl}-${idx}`}
                        type="button"
                        onClick={() => setLightboxReviewPhoto(photoUrl)}
                        className="aspect-[4/3] rounded-xl overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-card-subtle)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
                      >
                        <img
                          src={photoUrl}
                          alt={`Your review photo ${idx + 1} for ${getCatalogName(existingReview.catalog)}`}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-[var(--theme-bg)] border border-[var(--theme-border)] rounded-2xl p-4 sm:p-5 space-y-4">
                <div>
                  <p className="text-xs font-bold text-[var(--theme-accent-text)]">
                    Share Your Experience
                  </p>
                  <h3 className="text-base font-extrabold text-[var(--theme-primary)]">
                    Leave a Photo Review
                  </h3>
                  <p className="text-xs text-[var(--theme-ink-muted)] mt-0.5">
                    Rate this completed service and add up to 3 photos. Reviews appear publicly once
                    approved by an admin.
                  </p>
                </div>

                {/* Star Rating Selector */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-[var(--theme-primary)]">
                    Star Rating
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((starNum) => {
                      const active = starNum <= draftRating;
                      return (
                        <button
                          key={starNum}
                          type="button"
                          onClick={() =>
                            setReviewRatingDrafts((prev) => ({ ...prev, [req.id]: starNum }))
                          }
                          aria-label={`Rate ${starNum} out of 5 stars`}
                          className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-tint)]'
                              : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)]'
                          }`}
                        >
                          <Star
                            className={`w-5 h-5 ${
                              active
                                ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                                : 'text-[var(--theme-ink-muted)]/50'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                    <span className="ml-2 text-xs font-mono-tabular font-bold text-[var(--theme-primary)]">
                      {draftRating} / 5
                    </span>
                  </div>
                </div>

                {/* Comment Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor={`review-comment-${req.id}`}
                      className="font-bold text-[var(--theme-primary)]"
                    >
                      Your Review Comment
                    </label>
                    <span className="font-mono-tabular text-[var(--theme-ink-muted)]">
                      {draftComment.trim().length}/600
                    </span>
                  </div>
                  <textarea
                    id={`review-comment-${req.id}`}
                    rows={3}
                    maxLength={600}
                    value={draftComment}
                    onChange={(e) =>
                      setReviewCommentDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                    }
                    placeholder="Share what stood out about the setup, punctuality, and service..."
                    className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm sm:text-xs text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
                  />
                </div>

                {/* Up to 3 Photos Upload (Compressed on upload) */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--theme-primary)]">
                      Event Photos ({draftPhotos.length}/3 optional)
                    </span>
                    <span className="text-[11px] text-[var(--theme-ink-muted)]">
                      JPG, PNG or WEBP · max 5 MB each · auto-compressed
                    </span>
                  </div>

                  {draftPhotos.length > 0 && (
                    <div className="grid grid-cols-3 gap-2.5">
                      {draftPhotos.map((item, idx) => (
                        <div
                          key={`${item.previewUrl}-${idx}`}
                          className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-card-subtle)]"
                        >
                          <img
                            src={item.previewUrl}
                            alt={`Selected review photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveReviewPhoto(req.id, idx)}
                            aria-label={`Remove photo ${idx + 1}`}
                            className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#171717]/85 hover:bg-[#171717] text-white flex items-center justify-center shadow cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {draftPhotos.length < 3 && (
                    <label className="min-h-[48px] inline-flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 rounded-xl border border-dashed border-[var(--theme-primary)]/35 bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] text-xs font-bold text-[var(--theme-primary)] cursor-pointer transition-colors">
                      <Camera className="w-4 h-4 text-[var(--theme-accent)]" aria-hidden="true" />
                      <span>
                        {draftPhotos.length === 0
                          ? 'Add event photos (up to 3)'
                          : `Add photo (${3 - draftPhotos.length} remaining)`}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        disabled={isSubmittingReview}
                        onChange={(e) => handleSelectReviewPhotos(req.id, e)}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    disabled={isSubmittingReview}
                    onClick={() => handleSubmitReview(req)}
                    className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 text-white text-sm sm:text-xs font-bold px-6 py-3 rounded-xl shadow-sm transition-all cursor-pointer"
                  >
                    {isSubmittingReview && (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>
                      {isSubmittingReview ? 'Uploading & Submitting...' : 'Submit Review'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <BrandLogo variant="light" size="sm" subtitle="Event Bookings & Escrow" />
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--theme-primary)]">
              My Requests
            </h1>
            <p className="text-xs sm:text-sm text-[var(--theme-ink-muted)] mt-0.5">
              Track your service briefs, tracker codes, quotes, and escrow deposits
            </p>
          </div>
        </div>

        {myRequests.length > 0 && (
          <button
            type="button"
            onClick={onCreateNewRequest}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] active:scale-[0.99] text-white text-sm font-bold px-5 py-3 rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Make a new request</span>
          </button>
        )}
      </div>

      {/* Fresh Booking Confirmation Banner with Official BETH PLANS UG Logo */}
      {newlySubmittedCodes.length > 0 && (
        <section
          aria-label="Booking Confirmation"
          className="bg-[#171717] text-white border border-[#C5A04A] rounded-2xl p-5 sm:p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4 min-w-0">
            <BrandLogo variant="dark" size="md" />
            <div className="min-w-0 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#C5A04A]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Official Booking Confirmation</span>
              </div>
              <p className="text-sm sm:text-base font-bold text-white">
                Service Request Confirmed · Tracker{' '}
                <span className="font-mono-tabular text-[#C5A04A]">
                  {newlySubmittedCodes.join(', ')}
                </span>
              </p>
              <p className="text-xs text-white/80">
                Your event brief has been logged in BETH PLANS UG. Open or download your official
                confirmation document anytime.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {(() => {
              const matched = myRequests.find((r) => newlySubmittedCodes.includes(r.trackerCode));
              return matched ? (
                <button
                  type="button"
                  onClick={() => setConfirmationReqId(matched.id)}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#C5A04A] hover:bg-[#D5B362] text-[#171717] text-xs font-bold px-4 py-2.5 cursor-pointer"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  <span>View Confirmation</span>
                </button>
              ) : null;
            })()}
            {onDismissConfirmationBanner && (
              <button
                type="button"
                aria-label="Dismiss booking confirmation banner"
                onClick={onDismissConfirmationBanner}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-white/20 hover:bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </section>
      )}

      {myRequests.length === 0 ? (
        <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-8 sm:p-12 text-center space-y-4 shadow-sm">
          <p className="text-lg font-extrabold text-[var(--theme-primary)]">You have no requests yet</p>
          <p className="text-xs sm:text-sm text-[var(--theme-ink-muted)] max-w-md mx-auto">
            Submit a custom service brief to generate your unique tracker code and receive a
            tailored quote from a vetted BETH PLANS UG provider.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onCreateNewRequest}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] active:scale-[0.99] text-white text-sm font-bold px-6 py-3 rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Make a request</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Request List (Hidden on mobile when a request is selected into Detail View) */}
          <div
            className={`lg:col-span-5 bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl overflow-hidden shadow-sm ${
              selectedRequest ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="px-5 py-3.5 border-b border-[var(--theme-border)] flex items-center justify-between text-xs">
              <span className="font-bold text-[var(--theme-primary)]">Your Briefs</span>
              <span className="font-mono-tabular text-[var(--theme-ink-muted)]">
                {myRequests.length} total
              </span>
            </div>

            <div className="divide-y divide-[var(--theme-border)]">
              {myRequests.map((req) => {
                const isSelected = activeDesktopRequest?.id === req.id;
                const reqReview = reviewsByRequestId[req.id];
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => setSelectedReqId(req.id)}
                    className={`w-full min-h-[72px] p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--theme-card-subtle)]'
                        : 'bg-[var(--theme-surface)]/65 hover:bg-[var(--theme-card-subtle)]/60'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-tabular font-bold text-[var(--theme-accent-text)]">
                          {req.trackerCode}
                        </span>
                        <span aria-hidden="true" className="text-[var(--theme-border)]">
                          ·
                        </span>
                        <span className="font-mono-tabular text-[var(--theme-ink-muted)]">
                          {req.date}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[var(--theme-primary)] truncate">
                        {getCatalogName(req.catalog)}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <JobStatusLabel status={req.status} />
                        {req.status === 'COMPLETED' && !reqReview && (
                          <span className="text-[11px] font-bold text-[var(--theme-accent-text)]">
                            · Ready for review
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight
                      className="w-5 h-5 text-[var(--theme-primary)]/60 shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detail View (Desktop always shows activeDesktopRequest; Mobile shows when tapped) */}
          <div className="lg:col-span-7">
            {selectedRequest ? (
              renderDetailPanel(selectedRequest)
            ) : activeDesktopRequest ? (
              <div className="hidden lg:block">{renderDetailPanel(activeDesktopRequest)}</div>
            ) : null}
          </div>
        </div>
      )}

      {/* Assigned Provider Portfolio Modal */}
      {inspectingProviderId && inspectingPortfolio && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Assigned Provider Portfolio"
          className="fixed inset-0 z-50 bg-[#171717]/70 backdrop-blur-sm flex items-center justify-center p-4 no-print"
          onClick={() => setInspectingProviderId(null)}
        >
          <div
            className="bg-[var(--theme-bg)] rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl border border-[var(--theme-border)] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[var(--theme-accent-text)]">
                  Assigned Provider Portfolio
                </p>
                <p className="text-xs text-[var(--theme-ink-muted)]">
                  Direct phone, email, and WhatsApp remain protected inside BETH PLANS UG
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingProviderId(null)}
                aria-label="Close portfolio modal"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] text-[var(--theme-ink)] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <PortfolioShowcaseCard portfolio={inspectingPortfolio} reviews={approvedReviews} />
          </div>
        </div>
      )}

      {/* Official Booking Confirmation & Escrow Receipt Document Modal */}
      {confirmationReq && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-confirmation-doc-title"
          className="fixed inset-0 z-50 bg-[#171717]/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setConfirmationReqId(null)}
        >
          <div
            className="bg-white border-2 border-[#C5A04A] rounded-2xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-6 text-[#171717]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Branded Document Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl bg-[#171717] text-white border border-[#C5A04A]">
              <BrandLogo variant="dark" size="lg" />
              <div className="sm:text-right space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C5A04A]">
                  Official Booking Confirmation
                </p>
                <h2
                  id="booking-confirmation-doc-title"
                  className="font-mono-tabular text-xl font-extrabold text-white"
                >
                  {confirmationReq.trackerCode}
                </h2>
                <p className="text-xs text-[#F5E6E3]/90">
                  Issued {new Date().toLocaleDateString()} · Client:{' '}
                  {userAccount?.name || user.displayName || 'Event Host'}
                </p>
              </div>
            </div>

            {/* Confirmation Summary Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-[#F7F1E5] border border-[#E5D9C3] rounded-xl p-3.5">
                <p className="text-[11px] font-bold uppercase text-[#7D5E16]">Service Catalog</p>
                <p className="font-bold text-sm text-[#171717] mt-0.5">
                  {getCatalogName(confirmationReq.catalog)}
                </p>
              </div>
              <div className="bg-[#F7F1E5] border border-[#E5D9C3] rounded-xl p-3.5">
                <p className="text-[11px] font-bold uppercase text-[#7D5E16]">Function &amp; Guests</p>
                <p className="font-bold text-sm text-[#171717] mt-0.5">
                  {confirmationReq.eventType} · {confirmationReq.guestCount} guests
                </p>
              </div>
              <div className="bg-[#F7F1E5] border border-[#E5D9C3] rounded-xl p-3.5">
                <p className="text-[11px] font-bold uppercase text-[#7D5E16]">Event Date &amp; District</p>
                <p className="font-bold text-sm font-mono-tabular text-[#171717] mt-0.5">
                  {confirmationReq.date} · {confirmationReq.district}
                </p>
              </div>
              <div className="bg-[#F7F1E5] border border-[#E5D9C3] rounded-xl p-3.5">
                <p className="text-[11px] font-bold uppercase text-[#7D5E16]">Venue Landmark</p>
                <p className="font-bold text-sm text-[#171717] mt-0.5">
                  {confirmationReq.landmark}
                </p>
              </div>
              {confirmationReq.quoteAmount > 0 && (
                <>
                  <div className="bg-[#F7F1E5] border border-[#E5D9C3] rounded-xl p-3.5">
                    <p className="text-[11px] font-bold uppercase text-[#7D5E16]">Tailored Quote</p>
                    <p className="font-bold text-sm font-mono-tabular text-[#171717] mt-0.5">
                      {formatUGX(confirmationReq.quoteAmount)}
                    </p>
                  </div>
                  <div className="bg-[#F7F1E5] border border-[#E5D9C3] rounded-xl p-3.5">
                    <p className="text-[11px] font-bold uppercase text-[#7D5E16]">
                      50% Escrow Deposit
                    </p>
                    <p className="font-bold text-sm font-mono-tabular text-[#171717] mt-0.5">
                      {formatUGX(confirmationReq.depositAmount)}
                    </p>
                  </div>
                </>
              )}
            </div>

            {paymentsByRequestId[confirmationReq.id] && (
              <div className="bg-[#F7F1E5] border border-[#C5A04A] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="text-[11px] font-bold uppercase text-[#7D5E16]">
                    Verified Escrow Receipt
                  </p>
                  <p className="font-mono-tabular font-bold text-[#171717] mt-0.5">
                    {paymentsByRequestId[confirmationReq.id].id} ·{' '}
                    {paymentsByRequestId[confirmationReq.id].method} ·{' '}
                    {formatUGX(paymentsByRequestId[confirmationReq.id].amount)}
                  </p>
                </div>
                <EscrowStatusLabel status={paymentsByRequestId[confirmationReq.id].status} />
              </div>
            )}

            <div className="border border-[#E5D9C3] rounded-xl p-4 space-y-1 text-xs">
              <p className="font-bold uppercase text-[#7D5E16]">Custom Event Brief</p>
              <p className="text-[#171717] leading-relaxed">{confirmationReq.brief}</p>
            </div>

            <div className="pt-3 border-t border-[#E5D9C3] flex flex-wrap items-center justify-between gap-3 no-print">
              <span className="text-[11px] text-[#524B3E]">
                BETH PLANS UG · {CONCIERGE_EMAIL} · {CONTACT_NUMBERS.map((n) => n.display).join(' / ')}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-[#171717] bg-white hover:bg-[#F7F1E5] text-[#171717] text-xs font-bold px-4 py-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadConfirmation(confirmationReq)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#C5A04A] hover:bg-[#D5B362] text-[#171717] text-xs font-bold px-4 py-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Download Document</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmationReqId(null)}
                  aria-label="Close booking confirmation"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#E5D9C3] hover:bg-[#F7F1E5] text-[#171717] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Review Photo Lightbox */}
      {lightboxReviewPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Review photo viewer"
          className="fixed inset-0 z-50 bg-[#171717]/88 flex items-center justify-center p-4 no-print"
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
            alt="Full size review photo"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
