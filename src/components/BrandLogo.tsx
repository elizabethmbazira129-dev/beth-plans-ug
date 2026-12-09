import { useState } from 'react';

export const BRAND_LOGO_OFFICIAL_SRC = '/brand-logo-transparent.png';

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
  const [imgFailed, setImgFailed] = useState(false);

  const isDarkSurface = variant === 'header' || variant === 'dark';

  // Header lockup: transparent logo with mix-blend-screen, drop-shadow for bright backgrounds,
  // and zero background color, border, padding, or isolation on the logo or containers.
  if (mode === 'header' || variant === 'header') {
    return (
      <span className="inline-flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0 bg-transparent border-0 p-0">
        {!imgFailed ? (
          <img
            src={BRAND_LOGO_OFFICIAL_SRC}
            alt="BETH PLANS UG — Event & Function Organizer official black-and-gold monogram logo"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-11 sm:h-12 md:h-[58px] w-auto aspect-[1280/853] object-contain shrink-0 bg-transparent border-0 p-0 mix-blend-screen [filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.5))]"
          />
        ) : (
          <span
            aria-hidden="true"
            className="font-serif-luxury font-bold text-base text-[#C5A04A]"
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
            BETH PLANS <span className="text-[#C5A04A]">UG</span>
          </span>
          <span className="hidden lg:block text-[10px] tracking-[0.16em] text-[#F5E6E3]/90 font-medium mt-0.5 whitespace-nowrap">
            Event &amp; Function Organizer
          </span>
        </span>
      </span>
    );
  }

  const sizeClass =
    size === 'hero'
      ? 'h-28 sm:h-36 lg:h-44 w-auto'
      : size === 'xl'
        ? 'h-24 sm:h-28 w-auto'
        : size === 'lg'
          ? 'h-20 sm:h-24 w-auto'
          : size === 'sm'
            ? 'h-12 sm:h-14 w-auto'
            : 'h-16 sm:h-20 w-auto';

  // Hero and dark surfaces: transparent PNG + mix-blend-screen + soft drop-shadow,
  // with zero background color, border, padding, or isolation.
  if (isDarkSurface || size === 'hero') {
    return (
      <span className="inline-flex flex-col items-start gap-1.5 shrink-0 min-w-0 bg-transparent border-0 p-0">
        {!imgFailed ? (
          <img
            src={BRAND_LOGO_OFFICIAL_SRC}
            alt="BETH PLANS UG — Event & Function Organizer official black-and-gold BE monogram logo"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`${sizeClass} aspect-[1280/853] object-contain shrink-0 bg-transparent border-0 p-0 mix-blend-screen [filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.5))]`}
          />
        ) : (
          <span className="inline-flex flex-col">
            <span className="font-serif-luxury font-bold uppercase tracking-[0.06em] text-lg text-[#C5A04A]">
              BETH PLANS UG
            </span>
            <span className="text-[11px] italic text-[#F5E6E3]">
              Event &amp; Function Organizer
            </span>
          </span>
        )}
        {subtitle && (
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] whitespace-nowrap text-[#C5A04A]">
            {subtitle}
          </span>
        )}
      </span>
    );
  }

  // Light cards: transparent PNG directly with soft shadow for crisp readability on light & dark cards.
  return (
    <span className="inline-flex flex-col items-start gap-1.5 shrink-0 min-w-0 bg-transparent border-0 p-0">
      {!imgFailed ? (
        <img
          src={BRAND_LOGO_OFFICIAL_SRC}
          alt="BETH PLANS UG — Event & Function Organizer official black-and-gold BE monogram logo"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${sizeClass} aspect-[1280/853] object-contain shrink-0 bg-transparent border-0 p-0 [filter:drop-shadow(0_1px_3px_rgba(23,23,23,0.45))] dark:mix-blend-screen dark:[filter:drop-shadow(0_2px_8px_rgba(0,0,0,0.5))]`}
        />
      ) : (
        <span className="inline-flex flex-col">
          <span className="font-serif-luxury font-bold uppercase tracking-[0.06em] text-lg text-[var(--theme-primary)]">
            BETH PLANS UG
          </span>
          <span className="text-[11px] italic text-[var(--theme-accent-text)]">
            Event &amp; Function Organizer
          </span>
        </span>
      )}
      {subtitle && (
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] whitespace-nowrap text-[var(--theme-accent-text)]">
          {subtitle}
        </span>
      )}
    </span>
  );
}
