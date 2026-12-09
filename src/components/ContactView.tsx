import { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Copy,
  Mail,
  MapPin,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface ContactViewProps {
  isSignedIn: boolean;
  onStartRequest: () => void;
  onGoToAbout: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const CONCIERGE_EMAIL = 'elizabethmbazira129@gmail.com';

export function ContactView({
  isSignedIn,
  onStartRequest,
  onGoToAbout,
  onNotify,
}: ContactViewProps) {
  const [senderName, setSenderName] = useState('');
  const [eventDistrict, setEventDistrict] = useState('Kampala');
  const [inquiryMessage, setInquiryMessage] = useState('');

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONCIERGE_EMAIL);
      onNotify(`Copied ${CONCIERGE_EMAIL} to clipboard.`, 'success');
    } catch {
      onNotify(`Concierge email: ${CONCIERGE_EMAIL}`, 'info');
    }
  };

  const mailtoHref = `mailto:${CONCIERGE_EMAIL}?subject=${encodeURIComponent(
    `BETH PLANS UG Concierge Inquiry${senderName.trim() ? ` — ${senderName.trim()}` : ''}`
  )}&body=${encodeURIComponent(
    `Hello BETH PLANS UG Concierge,\n\nName: ${senderName.trim() || 'Guest'}\nDistrict: ${eventDistrict}\n\nInquiry:\n${
      inquiryMessage.trim() || 'I would like to inquire about planning an upcoming celebration.'
    }`
  )}`;

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-8">
      {/* Dark Luxury Header Banner with Official Logo */}
      <section className="bg-[#171717] text-white border border-[#C5A04A]/45 rounded-3xl p-6 sm:p-10 shadow-xl">
        <div className="flex flex-col md:flex-row items-center gap-6 sm:gap-10">
          <div className="shrink-0">
            <BrandLogo variant="dark" size="xl" />
          </div>

          <div className="space-y-3 text-center md:text-left">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C5A04A]">
              Event &amp; Function Organizer · Concierge Desk
            </p>
            <h1 className="font-serif-luxury text-2xl sm:text-4xl font-bold text-white leading-tight">
              Speak With BETH PLANS UG
            </h1>
            <div
              aria-hidden="true"
              className="w-16 h-[2px] bg-[#C5A04A] mx-auto md:mx-0"
            />
            <p className="text-sm text-[#F5E6E3]/90 leading-relaxed max-w-2xl">
              Have questions about a tailored event brief, provider vetting, or escrow settlement?
              Reach our coordination desk directly or submit your event request in minutes.
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Direct Channels */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-6 space-y-5 shadow-sm">
            <div className="space-y-1 border-b border-[var(--theme-border)] pb-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--theme-accent-text)]">
                Official Channels
              </p>
              <h2 className="text-lg font-extrabold text-[var(--theme-primary)]">
                BETH PLANS UG Desk
              </h2>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[var(--theme-bg)] border border-[#C5A04A]/50 text-[#C5A04A] flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-bold text-[var(--theme-ink-muted)]">Concierge Email</p>
                  <p className="text-sm font-bold text-[var(--theme-primary)] break-all">
                    {CONCIERGE_EMAIL}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={`mailto:${CONCIERGE_EMAIL}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--theme-accent-text)] hover:underline"
                    >
                      <span>Open email app</span>
                    </a>
                    <span aria-hidden="true" className="text-[var(--theme-border)]">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-ink-muted)] hover:text-[var(--theme-primary)] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy address</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[var(--theme-bg)] border border-[#C5A04A]/50 text-[#C5A04A] flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[var(--theme-ink-muted)]">Service Regions</p>
                  <p className="text-sm font-bold text-[var(--theme-primary)]">
                    Kampala · Entebbe · Wakiso · Jinja
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)]">
                    Supporting all districts across Uganda via curated bookings.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[var(--theme-bg)] border border-[#C5A04A]/50 text-[#C5A04A] flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[var(--theme-ink-muted)]">
                    Consultation Hours
                  </p>
                  <p className="text-sm font-bold text-[var(--theme-primary)]">
                    Mon – Sat · 8:00 AM – 7:00 PM EAT
                  </p>
                  <p className="text-xs text-[var(--theme-ink-muted)]">
                    Urgent weekend event-day support for active escrow bookings.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--theme-border)] flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onStartRequest}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] text-white text-sm font-bold px-5 py-3 transition-colors cursor-pointer"
              >
                <span>{isSignedIn ? 'Open My Requests' : 'Submit an Event Brief'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onGoToAbout}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] hover:bg-[var(--theme-card-subtle)] text-xs font-bold text-[var(--theme-primary)] px-4 py-2.5 transition-colors cursor-pointer"
              >
                <span>Learn About BETH PLANS UG</span>
              </button>
            </div>
          </div>
        </div>

        {/* Direct Email Message Composer */}
        <div className="lg:col-span-7 bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex items-start justify-between gap-3 border-b border-[var(--theme-border)] pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--theme-accent-text)]">
                Direct Concierge Note
              </p>
              <h2 className="text-xl font-extrabold text-[var(--theme-primary)] mt-0.5">
                Compose an Inquiry Email
              </h2>
            </div>
            <BrandLogo variant="light" size="sm" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="contact-name"
                className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
              >
                Your Name
              </label>
              <input
                id="contact-name"
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Full name"
                className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[#C5A04A]"
              />
            </div>

            <div>
              <label
                htmlFor="contact-district"
                className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
              >
                Event Location
              </label>
              <input
                id="contact-district"
                type="text"
                value={eventDistrict}
                onChange={(e) => setEventDistrict(e.target.value)}
                placeholder="Kampala, Entebbe, Wakiso..."
                className="w-full min-h-[44px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[#C5A04A]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="contact-message"
              className="block text-xs font-semibold text-[var(--theme-ink)] mb-1.5"
            >
              How can BETH PLANS UG assist you?
            </label>
            <textarea
              id="contact-message"
              rows={4}
              value={inquiryMessage}
              onChange={(e) => setInquiryMessage(e.target.value)}
              placeholder="Share your planned celebration date, venue area, guest count, or questions..."
              className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] focus:outline-none focus:ring-2 focus:ring-[#C5A04A]"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--theme-border)]">
            <div className="flex items-center gap-2 text-xs text-[var(--theme-ink-muted)]">
              <ShieldCheck className="w-4 h-4 text-[#C5A04A] shrink-0" aria-hidden="true" />
              <span>For tracked quotes &amp; escrow receipts, sign up and submit a brief.</span>
            </div>

            <a
              href={mailtoHref}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#C5A04A] hover:bg-[#D5B362] text-[#171717] text-sm font-bold px-6 py-3 shadow-sm transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>Email Concierge</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
