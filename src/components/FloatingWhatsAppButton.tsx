import { useEffect, useRef, useState } from 'react';
import { ExternalLink, MessageCircle, Phone, X } from 'lucide-react';
import { CONTACT_NUMBERS } from '../client/contactConfig';

interface FloatingWhatsAppButtonProps {
  hasMobileBottomBar?: boolean;
}

export function FloatingWhatsAppButton({
  hasMobileBottomBar = false,
}: FloatingWhatsAppButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        e.target instanceof Node &&
        !containerRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [isOpen]);

  return (
    <div
      ref={containerRef}
      className={`no-print fixed right-4 sm:right-6 z-50 flex flex-col items-end gap-3 ${
        hasMobileBottomBar ? 'bottom-20 md:bottom-6' : 'bottom-5 sm:bottom-6'
      }`}
    >
      {isOpen && (
        <div
          role="dialog"
          aria-label="Chat on WhatsApp with BETH PLANS UG"
          className="w-72 sm:w-80 rounded-2xl bg-[#171717] text-white border border-[#C5A04A]/60 shadow-2xl overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[#C5A04A]/30 flex items-center justify-between gap-2 bg-[#171717]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#C5A04A]/15 border border-[#C5A04A]/50 text-[#C5A04A] flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C5A04A]">
                  BETH PLANS UG
                </p>
                <p className="text-xs font-extrabold text-white truncate">
                  Choose a WhatsApp line
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close WhatsApp options"
              className="w-7 h-7 rounded-lg text-white/75 hover:text-[#C5A04A] hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-3 space-y-2.5">
            {CONTACT_NUMBERS.map((num, idx) => (
              <div
                key={num.id}
                className="rounded-xl border border-[#C5A04A]/30 bg-white/5 px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#C5A04A]">
                    Line {idx + 1}
                  </p>
                  <p className="text-sm font-bold text-white tracking-wide">
                    {num.display}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={num.telHref}
                    aria-label={`Call ${num.display}`}
                    className="w-8 h-8 rounded-lg border border-[#C5A04A]/45 bg-[#171717] hover:bg-white/10 text-[#C5A04A] flex items-center justify-center transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                  <a
                    href={num.waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setIsOpen(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C5A04A] hover:bg-[#D5B362] text-[#171717] text-xs font-bold px-3 py-1.5 transition-colors whitespace-nowrap"
                  >
                    <span>Chat on WhatsApp</span>
                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close WhatsApp chat menu' : 'Chat on WhatsApp'}
        className="group inline-flex items-center gap-2.5 rounded-full bg-[#171717] hover:bg-[#232323] text-white border-2 border-[#C5A04A] px-4 py-3 shadow-[0_10px_28px_rgba(23,23,23,0.42)] transition-all hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A04A] cursor-pointer"
      >
        <span className="w-7 h-7 rounded-full bg-[#C5A04A] text-[#171717] flex items-center justify-center shrink-0">
          {isOpen ? (
            <X className="w-4 h-4" aria-hidden="true" />
          ) : (
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
          )}
        </span>
        <span className="text-xs sm:text-sm font-bold tracking-wide text-[#F7F1E5] group-hover:text-[#C5A04A] transition-colors whitespace-nowrap">
          WhatsApp
        </span>
      </button>
    </div>
  );
}
