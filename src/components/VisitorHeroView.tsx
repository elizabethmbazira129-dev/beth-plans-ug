import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Images,
  Star,
  X,
} from 'lucide-react';
import {
  CATALOG_IMAGES,
  CATALOG_SAMPLE_GALLERIES,
  HERO_CELEBRATION_IMAGE,
  HERO_CELEBRATION_MOBILE_WEBP,
  HERO_CELEBRATION_WEBP,
} from '../client/media';
import {
  CATALOGS,
  getCatalogName,
  safeArray,
  type CatalogDefinition,
  type CatalogGalleryPhoto,
  type CatalogId,
  type VerifiedReview,
} from '../shared/types';
import { BrandLogo } from './BrandLogo';
import { CatalogIcon } from './CatalogIcon';

interface VisitorHeroViewProps {
  catalogPhotos: CatalogGalleryPhoto[];
  approvedReviews: VerifiedReview[];
  onRequestCatalog: (catalogId: CatalogId) => void;
}

interface MergedGalleryItem {
  id: string;
  imageUrl: string;
  caption: string;
  alt: string;
}

export function VisitorHeroView({
  catalogPhotos,
  approvedReviews,
  onRequestCatalog,
}: VisitorHeroViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [activeCatalog, setActiveCatalog] = useState<CatalogDefinition | null>(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [cardPreviewIndex, setCardPreviewIndex] = useState<Partial<Record<CatalogId, number>>>({});
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [lightboxReviewPhoto, setLightboxReviewPhoto] = useState<string | null>(null);

  const photosByCatalog = useMemo(() => {
    const map: Record<CatalogId, MergedGalleryItem[]> = {
      food: [],
      bakery: [],
      decor: [],
      drinks: [],
      venues: [],
      music: [],
      planners: [],
      photo: [],
      rentals: [],
    };

    const catalogNames = new Map<CatalogId, string>(
      safeArray(CATALOGS).map((c) => [c.id, c.name])
    );

    for (const uploaded of safeArray<CatalogGalleryPhoto>(catalogPhotos)) {
      if (uploaded?.catalog && map[uploaded.catalog] && uploaded.imageUrl) {
        const catLabel = catalogNames.get(uploaded.catalog) || 'Event Service';
        const caption = uploaded.caption || 'Past event service showcase';
        map[uploaded.catalog].push({
          id: uploaded.id,
          imageUrl: uploaded.imageUrl,
          caption,
          alt: uploaded.caption ? `${catLabel}: ${uploaded.caption}` : `${catLabel} showcase photo`,
        });
      }
    }

    for (const cat of safeArray(CATALOGS)) {
      const uploadedCount = map[cat.id].length;
      const samples = safeArray(CATALOG_SAMPLE_GALLERIES[cat.id]);
      for (const sample of samples) {
        if (uploadedCount === 0 || map[cat.id].length < 4) {
          map[cat.id].push({
            id: sample.id,
            imageUrl: sample.imageUrl,
            caption: sample.caption,
            alt: sample.alt || `${cat.name}: ${sample.caption}`,
          });
        }
      }
    }

    return map;
  }, [catalogPhotos]);

  const publicReviews = useMemo(
    () =>
      safeArray<VerifiedReview>(approvedReviews).filter(
        (r) => r.moderationStatus === 'approved'
      ),
    [approvedReviews]
  );

  const reviewsByCatalog = useMemo(() => {
    const map: Record<CatalogId, VerifiedReview[]> = {
      food: [],
      bakery: [],
      decor: [],
      drinks: [],
      venues: [],
      music: [],
      planners: [],
      photo: [],
      rentals: [],
    };
    for (const rev of publicReviews) {
      if (rev?.catalog && map[rev.catalog]) {
        map[rev.catalog].push(rev);
      }
    }
    return map;
  }, [publicReviews]);

  useEffect(() => {
    if (!activeCatalog && !lightboxReviewPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveCatalog(null);
        setLightboxReviewPhoto(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCatalog, lightboxReviewPhoto]);

  const openCatalogGallery = (cat: CatalogDefinition, initialIdx = 0) => {
    setActiveCatalog(cat);
    setActiveSlideIndex(initialIdx);
  };

  const activeGallery = activeCatalog ? safeArray(photosByCatalog[activeCatalog.id]) : [];
  const boundedModalIndex =
    activeGallery.length > 0 ? Math.min(activeSlideIndex, activeGallery.length - 1) : 0;
  const currentModalPhoto = activeGallery[boundedModalIndex] || null;

  const scrollToCatalogs = () => {
    const el = document.getElementById('public-catalogs-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="w-full">
      {/* Full-Bleed Luxury Hero (100vh full screen, floating transparent header above) */}
      <section
        aria-label="Welcome to BETH PLANS UG"
        className="relative w-full hero-viewport-height overflow-hidden flex items-center bg-[#171717]"
      >
        {!heroImgFailed ? (
          <picture className="absolute inset-0 w-full h-full block">
            <source
              media="(max-width: 767px)"
              srcSet={HERO_CELEBRATION_MOBILE_WEBP}
              type="image/webp"
            />
            <source srcSet={HERO_CELEBRATION_WEBP} type="image/webp" />
            <img
              src={HERO_CELEBRATION_IMAGE}
              alt="Outdoor Ugandan garden wedding and Kwanjula celebration with white dome tents"
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover object-center"
            />
          </picture>
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 w-full h-full bg-gradient-to-br from-[#171717] via-[#262016] to-[#4A3818]"
          />
        )}

        {/* Dark luxury black overlay gradient fading from left & bottom to transparent on right */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[linear-gradient(90deg,rgba(23,23,23,0.92)_0%,rgba(23,23,23,0.74)_46%,rgba(23,23,23,0.28)_74%,rgba(23,23,23,0.06)_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[linear-gradient(0deg,rgba(23,23,23,0.88)_0%,rgba(23,23,23,0.34)_38%,rgba(23,23,23,0.12)_72%,rgba(23,23,23,0.62)_100%)]"
        />

        {/* Vertically Centered, Left-Aligned Editorial Typography + Official Logo (no z-index isolation so mix-blend-screen blends with hero) */}
        <div className="relative max-w-7xl w-full mx-auto px-5 sm:px-8 lg:px-10 pt-22 sm:pt-28 pb-6 flex flex-col items-start text-left">
          <div className="mb-3 sm:mb-4 bg-transparent border-0 p-0">
            <BrandLogo variant="dark" size="hero" />
          </div>

          <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.22em] text-[#C5A04A]">
            EVENT &amp; FUNCTION ORGANIZER · KAMPALA · ENTEBBE · WAKISO · JINJA
          </p>

          <h1 className="font-serif-luxury uppercase font-bold text-white text-[30px] sm:text-5xl lg:text-[60px] leading-[1.06] tracking-[0.025em] text-balance max-w-2xl mt-2 sm:mt-3">
            WE TURN MOMENTS INTO MAGIC.
          </h1>

          <div
            aria-hidden="true"
            className="w-16 h-[2px] bg-[#C5A04A] my-3.5 sm:my-5"
          />

          <p className="text-sm sm:text-base lg:text-lg text-[#F5E6E3]/95 font-normal leading-relaxed max-w-xl">
            Weddings, kwanjula, graduations and corporate events, all from one custom request.
          </p>

          <div className="mt-5 sm:mt-7">
            <button
              type="button"
              onClick={scrollToCatalogs}
              className="min-h-[48px] inline-flex items-center gap-3 border border-[#C5A04A] bg-[#171717]/60 hover:bg-[#C5A04A] hover:text-[#171717] active:scale-[0.99] text-white text-xs sm:text-sm font-bold uppercase tracking-[0.16em] px-6 sm:px-7 py-3.5 rounded-full transition-all whitespace-nowrap cursor-pointer"
            >
              <span>EXPLORE OUR CATALOGS</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Catalogs & Reviews start directly below the hero */}
      <div
        id="public-catalogs-section"
        className="scroll-mt-20 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 pb-8 space-y-10"
      >
        {/* All 9 Catalogs with Past-Function Photo Galleries */}
        <section aria-labelledby="public-catalogs-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[var(--theme-accent-text)]">
              9 Event &amp; Function Catalogs
            </p>
            <h2
              id="public-catalogs-heading"
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--theme-primary)] mt-0.5"
            >
              Browse past functions &amp; request a service
            </h2>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-[var(--theme-ink-muted)]">
            9 catalogs available
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {safeArray(CATALOGS).map((cat) => {
            const items = safeArray(photosByCatalog[cat.id]);
            const selectedIdx = Math.min(cardPreviewIndex[cat.id] || 0, Math.max(items.length - 1, 0));
            const activeItem = items[selectedIdx];
            const displayUrl = activeItem?.imageUrl || CATALOG_IMAGES[cat.id];
            const displayAlt = activeItem?.alt || `${cat.name}: ${cat.customerSpec}`;
            const imgFailed = Boolean(displayUrl && failedUrls[displayUrl]);

            return (
              <article
                key={cat.id}
                className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md hover:border-[var(--theme-accent)]/60 transition-all"
              >
                <div>
                  {/* Main Past-Function Photo (tap to expand full gallery) */}
                  <div className="aspect-[4/3] w-full bg-[var(--theme-card-subtle)] relative overflow-hidden group">
                    <button
                      type="button"
                      onClick={() => openCatalogGallery(cat, selectedIdx)}
                      aria-label={`Open ${cat.name} past functions photo gallery`}
                      className="w-full h-full block text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                    >
                      {displayUrl && !imgFailed ? (
                        <img
                          src={displayUrl}
                          alt={displayAlt}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedUrls((prev) => ({ ...prev, [displayUrl]: true }))
                          }
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-[var(--theme-card-subtle)] text-[var(--theme-primary)] p-4">
                          <CatalogIcon
                            catalogId={cat.id}
                            className="w-8 h-8 mb-2 text-[var(--theme-accent)]"
                          />
                          <span className="text-xs font-semibold">{cat.name}</span>
                        </div>
                      )}
                      <div className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 bg-[var(--theme-surface)]/95 backdrop-blur-sm border border-[var(--theme-border)] rounded-lg px-2.5 py-1 shadow-sm text-[11px] font-bold text-[var(--theme-primary)]">
                        <Images className="w-3.5 h-3.5 text-[var(--theme-accent)]" aria-hidden="true" />
                        <span className="font-mono-tabular">
                          {items.length} photo{items.length === 1 ? '' : 's'} · View gallery
                        </span>
                      </div>
                    </button>
                  </div>

                  {/* Inline Thumbnail Strip for Quick Past-Function Browsing */}
                  {items.length > 1 && (
                    <div className="px-4 pt-3 flex items-center gap-2 overflow-x-auto">
                      {items.slice(0, 4).map((item, idx) => {
                        const isCurrent = idx === selectedIdx;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              setCardPreviewIndex((prev) => ({ ...prev, [cat.id]: idx }))
                            }
                            aria-label={`Preview ${cat.name} photo ${idx + 1}`}
                            className={`w-14 h-11 rounded-lg overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                              isCurrent
                                ? 'border-[var(--theme-accent)] ring-2 ring-[var(--theme-accent)]/35'
                                : 'border-[var(--theme-border)] opacity-75 hover:opacity-100'
                            }`}
                          >
                            {!failedUrls[item.imageUrl] ? (
                              <img
                                src={item.imageUrl}
                                alt={item.alt}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedUrls((prev) => ({ ...prev, [item.imageUrl]: true }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-[var(--theme-card-subtle)] flex items-center justify-center">
                                <CatalogIcon
                                  catalogId={cat.id}
                                  className="w-4 h-4 text-[var(--theme-accent)]"
                                />
                              </div>
                            )}
                          </button>
                        );
                      })}
                      {items.length > 4 && (
                        <button
                          type="button"
                          onClick={() => openCatalogGallery(cat, 0)}
                          className="min-w-[44px] h-11 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] text-[11px] font-bold text-[var(--theme-primary)] px-2 shrink-0 cursor-pointer"
                        >
                          +{items.length - 4}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Catalog Name & Spec */}
                  <div className="p-4 sm:p-5 space-y-2">
                    <div className="flex items-center gap-2">
                      <CatalogIcon
                        catalogId={cat.id}
                        className="w-4 h-4 text-[var(--theme-accent)] shrink-0"
                      />
                      <h3 className="text-lg font-extrabold text-[var(--theme-primary)]">{cat.name}</h3>
                    </div>
                    <p className="text-xs text-[var(--theme-ink-muted)] leading-relaxed">
                      {cat.customerSpec}
                    </p>
                    {activeItem?.caption && (
                      <p className="text-[11px] text-[var(--theme-ink-muted)] line-clamp-2 pt-0.5">
                        Featured: {activeItem.caption}
                      </p>
                    )}

                    {/* Compact Catalog Review Strip */}
                    {(() => {
                      const catReviews = safeArray<VerifiedReview>(reviewsByCatalog[cat.id]);
                      const latestReview = catReviews[0];
                      const avg =
                        catReviews.length > 0
                          ? (
                              catReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) /
                              catReviews.length
                            ).toFixed(1)
                          : null;
                      const latestPhoto = safeArray<string>(latestReview?.photos)[0];

                      return (
                        <div className="mt-2 rounded-xl bg-[var(--theme-card-subtle)]/55 border border-[var(--theme-border)] px-3 py-2 flex items-center gap-2.5">
                          {latestReview ? (
                            <>
                              {latestPhoto && !failedUrls[latestPhoto] && (
                                <img
                                  src={latestPhoto}
                                  alt={`${cat.name} event review`}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedUrls((prev) => ({ ...prev, [latestPhoto]: true }))
                                  }
                                  className="w-10 h-10 rounded-lg object-cover border border-[var(--theme-border)] shrink-0"
                                />
                              )}
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--theme-primary)]">
                                  <Star
                                    className="w-3.5 h-3.5 fill-[var(--theme-accent)] text-[var(--theme-accent)] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="font-mono-tabular">{avg}</span>
                                  <span className="text-[var(--theme-ink-muted)] font-normal">
                                    ({catReviews.length} review{catReviews.length === 1 ? '' : 's'})
                                  </span>
                                  <span aria-hidden="true" className="text-[var(--theme-ink-muted)]">
                                    ·
                                  </span>
                                  <span className="truncate text-[var(--theme-accent-text)]">
                                    {latestReview.reviewerFirstName}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[var(--theme-ink-muted)] truncate">
                                  “{latestReview.comment}”
                                </p>
                              </div>
                            </>
                          ) : (
                            <div className="flex items-center gap-1.5 text-[11px] text-[var(--theme-ink-muted)]">
                              <Star
                                className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0"
                                aria-hidden="true"
                              />
                              <span>No reviews yet</span>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-1">
                  <button
                    type="button"
                    onClick={() => onRequestCatalog(cat.id)}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] active:scale-[0.99] text-white text-sm font-bold px-5 py-3 rounded-xl shadow-sm transition-all whitespace-nowrap cursor-pointer"
                  >
                    <span>Request this service</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Real events, real reviews (Approved Reviews Only; Zero PII / Provider Names) */}
      <section aria-labelledby="public-reviews-heading" className="space-y-5 pt-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[var(--theme-accent-text)]">
              Verified Completed Celebrations
            </p>
            <h2
              id="public-reviews-heading"
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--theme-primary)] mt-0.5"
            >
              Real events, real reviews
            </h2>
          </div>
          {publicReviews.length > 0 && (
            <span className="font-mono-tabular text-xs font-semibold text-[var(--theme-ink-muted)]">
              {publicReviews.length} approved review{publicReviews.length === 1 ? '' : 's'}
            </span>
          )}
        </div>

        {publicReviews.length === 0 ? (
          <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-8 text-center space-y-1.5 shadow-sm">
            <div className="flex items-center justify-center gap-1 text-[var(--theme-accent)] pb-1">
              <Star className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-base font-extrabold text-[var(--theme-primary)]">No reviews yet</p>
            <p className="text-xs sm:text-sm text-[var(--theme-ink-muted)] max-w-md mx-auto">
              Approved customer reviews and event photos will appear here after completed bookings.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {publicReviews.map((rev) => {
              const revPhotos = safeArray<string>(rev.photos).filter(
                (url) => !failedUrls[url]
              );
              const primaryPhoto = revPhotos[0];
              const extraPhotos = revPhotos.slice(1, 3);
              const catalogLabel = getCatalogName(rev.catalog);

              return (
                <article
                  key={rev.id}
                  className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl overflow-hidden flex flex-col justify-between shadow-sm"
                >
                  <div>
                    {primaryPhoto && (
                      <div className="bg-[var(--theme-card-subtle)]">
                        <button
                          type="button"
                          onClick={() => setLightboxReviewPhoto(primaryPhoto)}
                          aria-label={`View ${catalogLabel} review photo by ${rev.reviewerFirstName}`}
                          className="aspect-[4/3] w-full block overflow-hidden cursor-pointer group"
                        >
                          <img
                            src={primaryPhoto}
                            alt={`${catalogLabel} celebration shared by ${rev.reviewerFirstName}`}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedUrls((prev) => ({ ...prev, [primaryPhoto]: true }))
                            }
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                          />
                        </button>
                        {extraPhotos.length > 0 && (
                          <div className="px-4 pt-2.5 flex items-center gap-2">
                            {extraPhotos.map((extraUrl, idx) => (
                              <button
                                key={`${extraUrl}-${idx}`}
                                type="button"
                                onClick={() => setLightboxReviewPhoto(extraUrl)}
                                aria-label={`View additional review photo ${idx + 2}`}
                                className="w-14 h-11 rounded-lg overflow-hidden border border-[var(--theme-border)] shrink-0 cursor-pointer"
                              >
                                <img
                                  src={extraUrl}
                                  alt={`${catalogLabel} photo ${idx + 2}`}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedUrls((prev) => ({ ...prev, [extraUrl]: true }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="p-4 sm:p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="flex items-center gap-0.5"
                          aria-label={`${rev.rating} out of 5 stars`}
                        >
                          {[1, 2, 3, 4, 5].map((starNum) => (
                            <Star
                              key={starNum}
                              className={`w-4 h-4 ${
                                starNum <= rev.rating
                                  ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                                  : 'text-[var(--theme-border)]'
                              }`}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-bold text-[var(--theme-accent-text)]">
                          {catalogLabel}
                        </span>
                      </div>

                      <p className="text-sm text-[var(--theme-ink)] leading-relaxed">
                        “{rev.comment}”
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 sm:px-5 sm:pb-5 pt-2 border-t border-[var(--theme-border)] flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--theme-primary)]">
                      {rev.reviewerFirstName || 'Customer'}
                    </span>
                    <span className="font-mono-tabular text-[var(--theme-ink-muted)]">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        </section>
      </div>

      {/* Past-Function Photo Gallery Lightbox / Bottom Sheet */}
      {activeCatalog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="public-gallery-title"
          className="fixed inset-0 z-50 bg-[#171717]/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setActiveCatalog(null)}
        >
          <div
            className="bg-[var(--theme-bg)] w-full sm:max-w-3xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[var(--theme-border)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Drag Indicator */}
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center">
              <div className="w-10 h-1.5 bg-[var(--theme-border)] rounded-full" />
            </div>

            {/* Header */}
            <div className="px-5 py-3.5 sm:px-6 sm:py-4 border-b border-[var(--theme-border)] bg-[var(--theme-card)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[var(--theme-accent-text)]">
                  Past Function Gallery
                </p>
                <h2
                  id="public-gallery-title"
                  className="text-lg sm:text-xl font-extrabold text-[var(--theme-primary)] truncate"
                >
                  {activeCatalog.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close gallery"
                onClick={() => setActiveCatalog(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] text-[var(--theme-ink)] shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Gallery Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[var(--theme-card)] border border-[var(--theme-border)]">
                {currentModalPhoto && !failedUrls[currentModalPhoto.imageUrl] ? (
                  <img
                    src={currentModalPhoto.imageUrl}
                    alt={currentModalPhoto.alt || activeCatalog.name}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedUrls((prev) => ({
                        ...prev,
                        [currentModalPhoto.imageUrl]: true,
                      }))
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-[var(--theme-ink-muted)] p-6 text-center">
                    <CatalogIcon
                      catalogId={activeCatalog.id}
                      className="w-10 h-10 mb-2 text-[var(--theme-accent)]"
                    />
                    <p className="text-sm font-bold text-[var(--theme-primary)]">
                      {activeCatalog.name}
                    </p>
                    <p className="text-xs text-[var(--theme-ink-muted)] mt-1">
                      {activeCatalog.customerSpec}
                    </p>
                  </div>
                )}

                {activeGallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous photo"
                      onClick={() =>
                        setActiveSlideIndex((prev) =>
                          prev <= 0 ? activeGallery.length - 1 : prev - 1
                        )
                      }
                      className="absolute left-3 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-[var(--theme-surface)]/95 hover:bg-[var(--theme-surface)] text-[var(--theme-primary)] shadow-md cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next photo"
                      onClick={() =>
                        setActiveSlideIndex((prev) =>
                          prev >= activeGallery.length - 1 ? 0 : prev + 1
                        )
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-[var(--theme-surface)]/95 hover:bg-[var(--theme-surface)] text-[var(--theme-primary)] shadow-md cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>

              {currentModalPhoto && (
                <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
                  <p className="text-[var(--theme-ink)] font-medium leading-relaxed flex-1">
                    {currentModalPhoto.caption}
                  </p>
                  <span className="font-mono-tabular text-[var(--theme-ink-muted)] shrink-0">
                    {boundedModalIndex + 1} / {activeGallery.length}
                  </span>
                </div>
              )}

              {activeGallery.length > 1 && (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                  {activeGallery.map((item, idx) => {
                    const isSelected = idx === boundedModalIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveSlideIndex(idx)}
                        aria-label={`View photo ${idx + 1}`}
                        className={`aspect-[4/3] min-h-[44px] rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[var(--theme-accent)] ring-2 ring-[var(--theme-accent)]/35'
                            : 'border-[var(--theme-border)] opacity-80 hover:opacity-100'
                        }`}
                      >
                        {!failedUrls[item.imageUrl] ? (
                          <img
                            src={item.imageUrl}
                            alt={item.alt}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedUrls((prev) => ({
                                ...prev,
                                [item.imageUrl]: true,
                              }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-[var(--theme-card)] flex items-center justify-center">
                            <CatalogIcon
                              catalogId={activeCatalog.id}
                              className="w-4 h-4 text-[var(--theme-accent)]"
                            />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-xl p-4 space-y-1 text-xs">
                <p className="font-bold text-[var(--theme-primary)]">
                  What you can include in your brief
                </p>
                <p className="text-[var(--theme-ink-muted)] leading-relaxed">
                  {activeCatalog.customerSpec}
                </p>
              </div>

              {/* Compact Catalog Reviews Strip inside Modal */}
              {(() => {
                const modalReviews = safeArray<VerifiedReview>(reviewsByCatalog[activeCatalog.id]);
                return (
                  <div className="bg-[var(--theme-card-subtle)]/55 border border-[var(--theme-border)] rounded-xl p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-[var(--theme-primary)]">
                        Customer Reviews ({modalReviews.length})
                      </p>
                    </div>
                    {modalReviews.length === 0 ? (
                      <p className="text-[var(--theme-ink-muted)]">No reviews yet</p>
                    ) : (
                      <div className="space-y-2">
                        {modalReviews.slice(0, 2).map((rev) => (
                          <div
                            key={rev.id}
                            className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-xl p-3 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 font-bold text-[var(--theme-primary)]">
                                <Star
                                  className="w-3.5 h-3.5 fill-[var(--theme-accent)] text-[var(--theme-accent)]"
                                  aria-hidden="true"
                                />
                                <span className="font-mono-tabular">{rev.rating}/5</span>
                                <span aria-hidden="true">·</span>
                                <span>{rev.reviewerFirstName || 'Customer'}</span>
                              </span>
                            </div>
                            <p className="text-[var(--theme-ink)] leading-relaxed">
                              “{rev.comment}”
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Bottom CTA */}
            <div className="px-5 py-4 sm:px-6 border-t border-[var(--theme-border)] bg-[var(--theme-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[var(--theme-ink-muted)]">
                Sign up to submit your custom service brief for {activeCatalog.name}.
              </p>
              <button
                type="button"
                onClick={() => {
                  const chosenId = activeCatalog.id;
                  setActiveCatalog(null);
                  onRequestCatalog(chosenId);
                }}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] active:scale-[0.99] text-white text-sm font-bold px-6 py-3 rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Request this service</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox for Public Review Photos */}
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
            alt="Full size customer event review photo"
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
}
