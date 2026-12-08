import { useState } from 'react';

export const BRAND_LOGO_TRANSPARENT_SRC = '/brand-logo-transparent.png';
export const BRAND_LOGO_ORIGINAL_SRC =
  '/assets/aistudio/WhatsApp_Image_2026-12-08_at_11.20.19_AM_25dac9db.jpeg';

interface BrandLogoProps {
  variant?: 'header' | 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  mode?: 'full' | 'header';
  hideWordmarkOnMobile?: boolean;
  subtitle?: string;
}

export function BrandLogo({
  variant = 'light',
  size = 'md',
  mode = 'full',
  hideWordmarkOnMobile = false,
  subtitle,
}: BrandLogoProps) {
  const [srcIndex, setSrcIndex] = useState<0 | 1 | 2>(0);

  const currentSrc =
    srcIndex === 0
      ? BRAND_LOGO_TRANSPARENT_SRC
      : srcIndex === 1
        ? BRAND_LOGO_ORIGINAL_SRC
        : null;

  const handleImgError = () => {
    setSrcIndex((prev) => (prev === 0 ? 1 : 2));
  };

  const isDarkSurface = variant === 'header' || variant === 'dark';

  // Compact header lockup preserves 100% of the transparent logo cleanly alongside legible header text
  if (mode === 'header' || variant === 'header') {
    return (
      <span className="inline-flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
        {currentSrc ? (
          <img
            src={currentSrc}
            alt="BETH EVENTS UG official gold crown and BE monogram logo"
            referrerPolicy="no-referrer"
            onError={handleImgError}
            className="h-11 sm:h-12 md:h-[54px] w-auto aspect-[657/647] object-contain shrink-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
          />
        ) : (
          <span
            aria-hidden="true"
            className="font-serif-luxury font-bold text-base text-[#C5A04A] px-2"
          >
            BE
          </span>
        )}
        <span
          className={`${
            hideWordmarkOnMobile ? 'hidden min-[460px]:inline-flex' : 'inline-flex'
          } flex-col min-w-0 leading-none`}
        >
          <span className="font-serif-luxury font-bold uppercase tracking-[0.06em] whitespace-nowrap text-[16px] min-[900px]:text-[20px] text-white">
            BETH EVENTS <span className="text-[#C5A04A]">UG</span>
          </span>
        </span>
      </span>
    );
  }

  const sizeClass =
    size === 'hero'
      ? 'h-24 sm:h-28 lg:h-32 w-auto'
      : size === 'xl'
        ? 'h-24 sm:h-28 w-auto'
        : size === 'lg'
          ? 'h-20 sm:h-24 w-auto'
          : size === 'sm'
            ? 'h-12 sm:h-14 w-auto'
            : 'h-16 sm:h-20 w-auto';

  return (
    <span className="inline-flex flex-col items-start gap-1.5 shrink-0 min-w-0">
      {currentSrc ? (
        <img
          src={currentSrc}
          alt="BETH EVENTS UG official logo with gold crown, BE monogram, and BETH EVENTS UG typography"
          referrerPolicy="no-referrer"
          onError={handleImgError}
          className={`${sizeClass} aspect-[657/647] object-contain shrink-0 ${
            isDarkSurface
              ? 'drop-shadow-[0_4px_14px_rgba(0,0,0,0.55)]'
              : 'drop-shadow-[0_2px_6px_rgba(23,23,23,0.08)]'
          }`}
        />
      ) : (
        <span
          className={`font-serif-luxury font-bold uppercase tracking-[0.06em] text-lg ${
            isDarkSurface ? 'text-[#C5A04A]' : 'text-[var(--theme-primary)]'
          }`}
        >
          BETH EVENTS UG
        </span>
      )}
      {subtitle && (
        <span
          className={`text-[10px] font-bold uppercase tracking-[0.16em] whitespace-nowrap ${
            isDarkSurface ? 'text-[#C5A04A]' : 'text-[var(--theme-accent-text)]'
          }`}
        >
          {subtitle}
        </span>
      )}
    </span>
  );
}
