import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileBadge2,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import {
  DISTRICTS,
  formatUGX,
  getCatalogName,
  safeArray,
  type ProviderPortfolio,
  type VerifiedReview,
} from '../shared/types';
import { CatalogIcon } from './CatalogIcon';

interface PortfolioShowcaseCardProps {
  portfolio: ProviderPortfolio;
  reviews?: VerifiedReview[];
  showAdminVerifyControls?: boolean;
  isVerifyBusy?: boolean;
  onToggleVerified?: (verified: boolean) => void;
}

export function PortfolioShowcaseCard({
  portfolio,
  reviews = [],
  showAdminVerifyControls = false,
  isVerifyBusy = false,
  onToggleVerified,
}: PortfolioShowcaseCardProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const [failedPhotos, setFailedPhotos] = useState<Record<number, boolean>>({});
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const photos = safeArray<string>(portfolio.workPhotos);
  const districts = safeArray(portfolio.districtsServed);
  const packages = safeArray(portfolio.samplePackages);

  const providerReviews = safeArray<VerifiedReview>(reviews).filter(
    (r) => r.providerId === portfolio.uid && r.moderationStatus === 'approved'
  );

  const avgRating =
    providerReviews.length > 0
      ? (
          providerReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) /
          providerReviews.length
        ).toFixed(1)
      : null;

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null || photos.length === 0 ? null : (prev + 1) % photos.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null || photos.length === 0
            ? null
            : (prev - 1 + photos.length) % photos.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, photos.length]);

  const priceRangeText =
    portfolio.maxPriceUgx > portfolio.startingPriceUgx
      ? `From ${formatUGX(portfolio.startingPriceUgx)} – ${formatUGX(portfolio.maxPriceUgx)}`
      : `From ${formatUGX(portfolio.startingPriceUgx)}`;

  return (
    <article className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 space-y-8 shadow-sm">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5 pb-6 border-b border-[var(--theme-border)]">
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] overflow-hidden shrink-0 flex items-center justify-center">
            {portfolio.logoUrl && !logoFailed ? (
              <img
                src={portfolio.logoUrl}
                alt={`${portfolio.businessName} logo`}
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <CatalogIcon
                catalogId={portfolio.catalog}
                className="w-7 h-7 text-[var(--theme-accent)]"
              />
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--theme-ink-muted)]">
              <span className="font-semibold text-[var(--theme-accent-text)]">
                {getCatalogName(portfolio.catalog)}
              </span>
              <span aria-hidden="true">·</span>
              <span title={districts.join(', ')}>
                {districts.length >= DISTRICTS.length
                  ? `All Uganda (${DISTRICTS.length} districts)`
                  : districts.length > 5
                    ? `${districts.slice(0, 4).join(', ')} +${districts.length - 4} more (${districts.length} districts)`
                    : districts.join(' / ')}
              </span>
              {portfolio.verified ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--theme-primary)]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--theme-accent)]" aria-hidden="true" />
                    <span>Admin Verified Portfolio</span>
                  </span>
                </>
              ) : (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--theme-accent-text)] font-medium">
                    Awaiting Admin Verification
                  </span>
                </>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--theme-primary)]">
              {portfolio.businessName}
            </h2>

            <p className="inline-flex items-center gap-1.5 text-xs text-[var(--theme-ink-muted)]">
              <FileBadge2
                className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0"
                aria-hidden="true"
              />
              <span>
                {portfolio.licensingBody} · Reg/Licence{' '}
                <span className="font-mono-tabular font-semibold text-[var(--theme-ink)]">
                  {portfolio.registrationNumber}
                </span>
              </span>
            </p>
          </div>
        </div>

        {showAdminVerifyControls && onToggleVerified && (
          <div className="flex items-center gap-2 shrink-0">
            {portfolio.verified ? (
              <button
                type="button"
                disabled={isVerifyBusy}
                onClick={() => onToggleVerified(false)}
                className="border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] disabled:opacity-50 text-[var(--theme-ink)] text-xs font-semibold px-3.5 py-2 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isVerifyBusy ? 'Updating...' : 'Revoke Verification'}
              </button>
            ) : (
              <button
                type="button"
                disabled={isVerifyBusy}
                onClick={() => onToggleVerified(true)}
                className="bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isVerifyBusy ? 'Verifying...' : 'Mark Verified'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tabular Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-6 border-b border-[var(--theme-border)]">
        <div>
          <p className="text-xs text-[var(--theme-ink-muted)]">Years of Experience</p>
          <p className="font-mono-tabular text-lg font-bold text-[var(--theme-primary)] mt-0.5">
            {portfolio.yearsExperience} {portfolio.yearsExperience === 1 ? 'year' : 'years'}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--theme-ink-muted)]">Events Completed</p>
          <p className="font-mono-tabular text-lg font-bold text-[var(--theme-primary)] mt-0.5">
            {portfolio.eventsCompleted}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--theme-ink-muted)]">Starting Range</p>
          <p className="font-mono-tabular text-sm sm:text-base font-bold text-[var(--theme-accent-text)] mt-1">
            {priceRangeText}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--theme-ink-muted)]">Platform Rating</p>
          <p className="font-mono-tabular text-lg font-bold text-[var(--theme-primary)] mt-0.5">
            {avgRating ? `${avgRating} / 5.0 (${providerReviews.length})` : 'No reviews yet'}
          </p>
        </div>
      </div>

      {/* About / Bio */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-[var(--theme-primary)]">About &amp; Service Standards</h3>
        <p className="text-sm text-[var(--theme-ink)] leading-relaxed max-w-3xl whitespace-pre-line">
          {portfolio.bio}
        </p>
        <p className="text-[11px] text-[var(--theme-ink-muted)]">
          All booking communication and payments remain protected inside BETH PLANS UG without exposing
          personal phone, email, or WhatsApp details.
        </p>
      </div>

      {/* Sample Packages */}
      {packages.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-[var(--theme-border)]">
          <h3 className="text-sm font-bold text-[var(--theme-primary)]">
            Sample Packages ({packages.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {packages.map((pkg, idx) => (
              <div
                key={`${pkg.name}-${idx}`}
                className="bg-[var(--theme-card-subtle)]/40 border border-[var(--theme-border)] rounded-xl p-4 flex flex-col justify-between gap-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <h4 className="text-sm font-bold text-[var(--theme-primary)]">{pkg.name}</h4>
                  <span className="font-mono-tabular text-xs font-bold text-[var(--theme-accent-text)] whitespace-nowrap shrink-0">
                    From {formatUGX(pkg.startingUgx)}
                  </span>
                </div>
                <p className="text-xs text-[var(--theme-ink-muted)] leading-relaxed">
                  {pkg.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Past Work Gallery (5-10 Photos) */}
      <div className="space-y-3 pt-4 border-t border-[var(--theme-border)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--theme-primary)]">
            Past Work Showcase (<span className="font-mono-tabular">{photos.length}</span> photos)
          </h3>
          <span className="text-xs text-[var(--theme-ink-muted)]">
            Click any photo to inspect full size
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {photos.map((url, idx) => (
            <button
              key={`${url}-${idx}`}
              type="button"
              onClick={() => setLightboxIndex(idx)}
              className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-card-subtle)] text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
            >
              {!failedPhotos[idx] ? (
                <img
                  src={url}
                  alt={`${portfolio.businessName} past event showcase ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedPhotos((prev) => ({ ...prev, [idx]: true }))
                  }
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center text-[var(--theme-ink-muted)] bg-[var(--theme-card-subtle)]">
                  <CatalogIcon catalogId={portfolio.catalog} className="w-5 h-5 mb-1 text-[var(--theme-accent)]" />
                  <span className="text-[11px] font-medium">Work Photo {idx + 1}</span>
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Platform-Verified Completed-Booking Reviews */}
      <div className="space-y-3 pt-4 border-t border-[var(--theme-border)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--theme-primary)]">
            Completed Booking Reviews ({providerReviews.length})
          </h3>
          <span className="text-xs text-[var(--theme-ink-muted)]">
            Added exclusively by BETH PLANS UG after completed bookings
          </span>
        </div>

        {providerReviews.length === 0 ? (
          <p className="text-xs text-[var(--theme-ink-muted)] bg-[var(--theme-bg)] border border-[var(--theme-border)] rounded-xl px-4 py-3">
            No completed-booking reviews recorded for this provider yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {providerReviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-[var(--theme-card-subtle)]/40 border border-[var(--theme-border)] rounded-xl p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-mono-tabular font-bold text-[var(--theme-accent-text)]">
                    <Star
                      className="w-3.5 h-3.5 fill-[var(--theme-accent)] text-[var(--theme-accent)]"
                      aria-hidden="true"
                    />
                    <span>{rev.rating}.0 / 5</span>
                  </span>
                  <span className="font-mono-tabular text-[var(--theme-ink-muted)]">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-[var(--theme-ink)] leading-relaxed">“{rev.comment}”</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxIndex !== null && photos[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Past work gallery viewer"
          className="fixed inset-0 z-50 bg-[#171717]/88 flex flex-col items-center justify-center p-4 sm:p-8"
        >
          <div className="w-full max-w-5xl flex items-center justify-between text-white pb-4">
            <p className="text-xs sm:text-sm font-semibold">
              {portfolio.businessName} · Photo{' '}
              <span className="font-mono-tabular">
                {lightboxIndex + 1} / {photos.length}
              </span>
            </p>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close gallery viewer"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative w-full max-w-5xl flex-1 flex items-center justify-center min-h-0">
            <img
              src={photos[lightboxIndex]}
              alt={`${portfolio.businessName} work showcase ${lightboxIndex + 1}`}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] max-w-full rounded-xl object-contain"
            />
          </div>

          {photos.length > 1 && (
            <div className="flex items-center gap-4 pt-4">
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((lightboxIndex - 1 + photos.length) % photos.length)
                }
                className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % photos.length)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
