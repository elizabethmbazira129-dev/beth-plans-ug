import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowLeft, Check, Plus } from 'lucide-react';
import {
  submitCustomerEventRequest,
  validateNoPortfolioContactLeak,
  type CreateRequestPayload,
} from '../client/firestoreService';
import {
  CATALOGS,
  DISTRICTS,
  FUNCTION_TYPES,
  getCatalogName,
  safeArray,
  type CatalogId,
  type District,
  type FunctionType,
  type UserAccount,
} from '../shared/types';
import { BrandLogo } from './BrandLogo';
import { CatalogIcon } from './CatalogIcon';

interface CustomerRequestFormViewProps {
  user: User;
  userAccount: UserAccount | null | undefined;
  preselectedCatalog: CatalogId | null;
  onSubmitted: (trackerCodes: string[]) => void;
  onBackToRequests: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function CustomerRequestFormView({
  user,
  userAccount,
  preselectedCatalog,
  onSubmitted,
  onBackToRequests,
  onNotify,
}: CustomerRequestFormViewProps) {
  const todayStr = useMemo(
    () => new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().split('T')[0],
    []
  );

  const [eventType, setEventType] = useState<FunctionType>('Graduation');
  const [date, setDate] = useState<string>(todayStr);
  const [guestCount, setGuestCount] = useState<string>('150');
  const [district, setDistrict] = useState<District>(userAccount?.district || 'Kampala');
  const [landmark, setLandmark] = useState<string>('');
  const [hostName, setHostName] = useState<string>(
    userAccount?.name || user.displayName || ''
  );
  const [hostPhone, setHostPhone] = useState<string>(userAccount?.phone || '');
  const [selectedCatalogs, setSelectedCatalogs] = useState<Set<CatalogId>>(
    () => new Set([preselectedCatalog || 'food'])
  );
  const [briefs, setBriefs] = useState<Partial<Record<CatalogId, string>>>({});
  const [formError, setFormError] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Sync preselected catalog when navigated from a catalog card
  useEffect(() => {
    if (preselectedCatalog) {
      setSelectedCatalogs(new Set([preselectedCatalog]));
    }
  }, [preselectedCatalog]);

  // Autofill host name / phone / district once userAccount resolves if inputs are untouched
  useEffect(() => {
    if (userAccount?.name && !hostName) setHostName(userAccount.name);
    if (userAccount?.phone && !hostPhone) setHostPhone(userAccount.phone);
    if (userAccount?.district) setDistrict(userAccount.district);
  }, [userAccount, hostName, hostPhone]);

  const toggleCatalog = (id: CatalogId) => {
    setSelectedCatalogs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSubmitBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmedHost = hostName.trim();
    const trimmedPhone = hostPhone.trim();
    const trimmedLandmark = landmark.trim();
    const parsedGuests = Number(guestCount);

    if (selectedCatalogs.size === 0) {
      setFormError('Select at least one service catalog below.');
      return;
    }
    if (!Number.isFinite(parsedGuests) || parsedGuests < 1 || parsedGuests > 10000) {
      setFormError('Guest count must be between 1 and 10,000.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < todayStr) {
      setFormError('Please pick a valid event date (today or later).');
      return;
    }
    if (trimmedLandmark.length < 3) {
      setFormError('Please provide venue directions or a nearby landmark.');
      return;
    }
    try {
      validateNoPortfolioContactLeak(trimmedLandmark, 'Venue landmark');
      for (const catId of selectedCatalogs) {
        const b = briefs[catId]?.trim();
        if (b) {
          validateNoPortfolioContactLeak(b, `${getCatalogName(catId)} details`);
        }
      }
    } catch (leakErr) {
      setFormError(leakErr instanceof Error ? leakErr.message : 'Remove contact info from brief.');
      return;
    }
    if (trimmedHost.length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (trimmedPhone.replace(/\D/g, '').length < 7) {
      setFormError('Please enter a valid Ugandan phone number.');
      return;
    }

    const payload: CreateRequestPayload = {
      hostName: trimmedHost,
      hostPhone: trimmedPhone,
      eventType,
      date,
      guestCount: Math.round(parsedGuests),
      district,
      landmark: trimmedLandmark,
      catalogBriefs: Array.from(selectedCatalogs).map((catalog) => ({
        catalog,
        brief: briefs[catalog]?.trim() || undefined,
      })),
    };

    try {
      setIsSubmitting(true);
      const res = await submitCustomerEventRequest(user, payload);
      setBriefs({});
      setLandmark('');
      onNotify(
        `Request submitted. Tracker code${res.trackerCodes.length > 1 ? 's' : ''}: ${res.trackerCodes.join(', ')}.`,
        'success'
      );
      onSubmitted(res.trackerCodes);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit request.';
      setFormError(msg);
      onNotify(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header with Back Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackToRequests}
            className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-bold text-[var(--theme-primary)] hover:text-[var(--theme-accent-text)] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to My Requests</span>
          </button>
          <div className="pt-1 pb-2">
            <BrandLogo variant="light" size="sm" subtitle="Custom Event Booking" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--theme-primary)]">
            Request a Service
          </h1>
          <p className="text-xs sm:text-sm text-[var(--theme-ink-muted)]">
            {preselectedCatalog
              ? `Pre-selected ${getCatalogName(preselectedCatalog)}. Add more catalogs or fill in your event details below.`
              : 'Pick your catalog, guest count, date, district, venue landmark, and details.'}
          </p>
        </div>

        <p className="font-mono-tabular text-xs font-semibold text-[var(--theme-accent-text)] shrink-0">
          {selectedCatalogs.size} / 9 selected
        </p>
      </div>

      <form
        onSubmit={handleSubmitBrief}
        className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-5 sm:p-8 space-y-8 shadow-sm"
        noValidate
      >
        {/* 1. Catalog Selection & Brief Details */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--theme-primary)]">
              1. Service Catalog &amp; Custom Details *
            </h2>
            <span className="text-xs text-[var(--theme-ink-muted)]">Tap to toggle catalogs</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {safeArray(CATALOGS).map((cat) => {
              const isSelected = selectedCatalogs.has(cat.id);
              return (
                <div
                  key={cat.id}
                  className={`rounded-xl border transition-colors ${
                    isSelected
                      ? 'border-[var(--theme-accent)] bg-[var(--theme-surface)] shadow-sm ring-1 ring-[var(--theme-accent)]/25'
                      : 'border-[var(--theme-border)] bg-[var(--theme-bg)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleCatalog(cat.id)}
                    aria-pressed={isSelected}
                    className="w-full min-h-[56px] p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-bold text-[var(--theme-primary)]">
                        <CatalogIcon
                          catalogId={cat.id}
                          className={`w-4 h-4 shrink-0 ${
                            isSelected
                              ? 'text-[var(--theme-accent)]'
                              : 'text-[var(--theme-ink-muted)]'
                          }`}
                        />
                        <span className="truncate">{cat.name}</span>
                      </div>
                      <p className="text-[11px] text-[var(--theme-ink-muted)] truncate mt-0.5">
                        {cat.customerSpec}
                      </p>
                    </div>
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[var(--theme-accent-btn)] text-white'
                          : 'bg-[var(--theme-surface)] border border-[var(--theme-border)] text-[var(--theme-ink-muted)]'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {isSelected && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-[var(--theme-border)]">
                      <label
                        htmlFor={`req-brief-${cat.id}`}
                        className="block text-[11px] font-semibold text-[var(--theme-ink)] mb-1.5"
                      >
                        {cat.name} Details
                      </label>
                      <textarea
                        id={`req-brief-${cat.id}`}
                        rows={3}
                        value={briefs[cat.id] || ''}
                        onChange={(e) =>
                          setBriefs((prev) => ({ ...prev, [cat.id]: e.target.value }))
                        }
                        placeholder={cat.placeholder}
                        className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2.5 text-sm sm:text-xs text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Event & Venue Information */}
        <div className="space-y-4 pt-6 border-t border-[var(--theme-border)]">
          <h2 className="text-base font-bold text-[var(--theme-primary)]">
            2. Event &amp; Venue Information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="req-event-type"
                className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
              >
                Function Type *
              </label>
              <select
                id="req-event-type"
                value={eventType}
                onChange={(e) => setEventType(e.target.value as FunctionType)}
                className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] px-3.5 py-2.5 text-sm bg-[var(--theme-surface)] text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
              >
                {safeArray(FUNCTION_TYPES).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="req-guest-count"
                className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
              >
                Guest Count *
              </label>
              <input
                id="req-guest-count"
                type="number"
                min={1}
                max={10000}
                value={guestCount}
                onChange={(e) => setGuestCount(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] px-3.5 py-2.5 text-sm bg-[var(--theme-surface)] text-[var(--theme-ink)] font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="req-date"
                className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
              >
                Event Date *
              </label>
              <input
                id="req-date"
                type="date"
                min={todayStr}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] px-3.5 py-2.5 text-sm bg-[var(--theme-surface)] text-[var(--theme-ink)] font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="req-district"
                className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
              >
                District *
              </label>
              <select
                id="req-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value as District)}
                className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] px-3.5 py-2.5 text-sm bg-[var(--theme-surface)] text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
              >
                {safeArray(DISTRICTS).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="req-landmark"
                className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
              >
                Venue Landmark / Directions *
              </label>
              <input
                id="req-landmark"
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="e.g., Near Kololo Airstrip main gate, Kampala"
                required
                className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] px-3.5 py-2.5 text-sm bg-[var(--theme-surface)] text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="req-host-name"
                className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
              >
                Host Name *
              </label>
              <input
                id="req-host-name"
                type="text"
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                placeholder="Your full name"
                required
                className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] px-3.5 py-2.5 text-sm bg-[var(--theme-surface)] text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="req-host-phone"
                className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
              >
                Private Phone (Admin Only) *
              </label>
              <input
                id="req-host-phone"
                type="tel"
                value={hostPhone}
                onChange={(e) => setHostPhone(e.target.value)}
                placeholder="+256 7XX XXX XXX"
                required
                className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] px-3.5 py-2.5 text-sm bg-[var(--theme-surface)] text-[var(--theme-ink)] font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
              />
            </div>
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
          >
            {formError}
          </div>
        )}

        <div className="pt-4 border-t border-[var(--theme-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-[var(--theme-ink-muted)]">
            Your contact phone stays private unless Admin shares it for your confirmed provider.
          </p>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto min-h-[48px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-60 active:scale-[0.99] text-white font-bold text-sm px-7 py-3 rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSubmitting ? 'Submitting Request...' : 'Submit Service Request'}
          </button>
        </div>
      </form>
    </div>
  );
}
