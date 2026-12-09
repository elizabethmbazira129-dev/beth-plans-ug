import {
  ArrowRight,
  Award,
  CheckCircle2,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CATALOGS, safeArray } from '../shared/types';
import { BrandLogo } from './BrandLogo';
import { CatalogIcon } from './CatalogIcon';

interface AboutViewProps {
  isSignedIn: boolean;
  onBackHome: () => void;
  onGoToContact: () => void;
  onStartRequest: () => void;
}

export function AboutView({
  isSignedIn,
  onBackHome,
  onGoToContact,
  onStartRequest,
}: AboutViewProps) {
  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-8">
      {/* Editorial Hero Card */}
      <section className="bg-[#171717] text-white border border-[#C5A04A]/45 rounded-3xl p-6 sm:p-10 shadow-xl relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_top_right,rgba(197,160,74,0.18),transparent_55%)]"
        />
        <div className="relative flex flex-col md:flex-row items-start md:items-center gap-6 sm:gap-10">
          <div className="shrink-0 mx-auto md:mx-0 bg-transparent border-0 p-0">
            <BrandLogo variant="dark" size="xl" />
          </div>

          <div className="space-y-3 text-center md:text-left">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C5A04A]">
              About BETH PLANS UG · Event &amp; Function Organizer
            </p>
            <h1 className="font-serif-luxury text-2xl sm:text-4xl font-bold text-white leading-tight">
              Crafting Memorable Ugandan Celebrations With Protected Elegance.
            </h1>
            <div
              aria-hidden="true"
              className="w-16 h-[2px] bg-[#C5A04A] mx-auto md:mx-0"
            />
            <p className="text-sm text-[#F5E6E3]/90 leading-relaxed max-w-2xl">
              BETH PLANS UG is a premier event and function organizer marketplace built for hosts
              planning weddings, kwanjula introductions, graduations, private parties, and
              executive corporate gatherings across Kampala, Entebbe, Wakiso, and Jinja.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
              <button
                type="button"
                onClick={onStartRequest}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[#C5A04A] hover:bg-[#D5B362] text-[#171717] text-xs sm:text-sm font-bold px-6 py-2.5 transition-colors cursor-pointer"
              >
                <span>{isSignedIn ? 'Open My Portal' : 'Plan an Event'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onGoToContact}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-[#C5A04A]/65 hover:bg-white/10 text-white text-xs sm:text-sm font-semibold px-5 py-2.5 transition-colors cursor-pointer"
              >
                <span>Contact Concierge</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section aria-labelledby="about-pillars-heading" className="space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--theme-accent-text)]">
            The BETH PLANS UG Standard
          </p>
          <h2
            id="about-pillars-heading"
            className="text-xl sm:text-2xl font-extrabold text-[var(--theme-primary)]"
          >
            Why Event Hosts &amp; Professionals Trust Us
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          <article className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-5 sm:p-6 space-y-2.5 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-[var(--theme-bg)] border border-[#C5A04A]/50 text-[#C5A04A] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="text-base font-extrabold text-[var(--theme-primary)]">
              Vetted Service Providers
            </h3>
            <p className="text-xs sm:text-sm text-[var(--theme-ink-muted)] leading-relaxed">
              Every caterer, decorator, venue manager, MC, and photographer is reviewed and
              approved by BETH PLANS UG Admin before receiving client briefs.
            </p>
          </article>

          <article className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-5 sm:p-6 space-y-2.5 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-[var(--theme-bg)] border border-[#C5A04A]/50 text-[#C5A04A] flex items-center justify-center">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="text-base font-extrabold text-[var(--theme-primary)]">
              50% Escrow Deposit Safety
            </h3>
            <p className="text-xs sm:text-sm text-[var(--theme-ink-muted)] leading-relaxed">
              Booking deposits paid via MTN MoMo, Airtel Money, Card, or Bank are safeguarded in
              ledger escrow and released to providers only after verified venue delivery.
            </p>
          </article>

          <article className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-5 sm:p-6 space-y-2.5 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-[var(--theme-bg)] border border-[#C5A04A]/50 text-[#C5A04A] flex items-center justify-center">
              <Award className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="text-base font-extrabold text-[var(--theme-primary)]">
              Privacy-First Coordination
            </h3>
            <p className="text-xs sm:text-sm text-[var(--theme-ink-muted)] leading-relaxed">
              Personal phone numbers and direct emails remain shielded within BETH PLANS UG until a
              confirmed booking authorizes contact release.
            </p>
          </article>
        </div>
      </section>

      {/* 9 Curated Catalogs */}
      <section className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[var(--theme-border)] pb-4">
          <div>
            <p className="text-xs font-bold text-[var(--theme-accent-text)]">Full-Service Coverage</p>
            <h2 className="text-lg sm:text-xl font-extrabold text-[var(--theme-primary)] mt-0.5">
              9 Curated Event Catalogs
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-ink-muted)]">
            <MapPin className="w-4 h-4 text-[#C5A04A]" aria-hidden="true" />
            <span>Kampala · Entebbe · Wakiso · Jinja &amp; Nationwide</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {safeArray(CATALOGS).map((cat) => (
            <div
              key={cat.id}
              className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)]/55 p-4 space-y-1.5"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--theme-primary)]">
                <CatalogIcon catalogId={cat.id} className="w-4 h-4 text-[#C5A04A] shrink-0" />
                <span>{cat.name}</span>
              </div>
              <p className="text-xs text-[var(--theme-ink-muted)] leading-relaxed">
                {cat.customerSpec}
              </p>
            </div>
          ))}
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--theme-border)]">
          <div className="inline-flex items-center gap-2 text-xs text-[var(--theme-ink-muted)]">
            <CheckCircle2 className="w-4 h-4 text-[#C5A04A] shrink-0" aria-hidden="true" />
            <span>Verified customer reviews &amp; official booking confirmations on every order.</span>
          </div>
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[44px] inline-flex items-center gap-2 text-xs font-bold text-[var(--theme-primary)] hover:text-[var(--theme-accent-text)] cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#C5A04A]" aria-hidden="true" />
            <span>{isSignedIn ? 'Return to My Portal' : 'Browse Catalog Galleries'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
