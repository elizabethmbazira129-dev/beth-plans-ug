import { ArrowLeft, ShieldX } from 'lucide-react';
import type { AppRole } from '../shared/types';
import { BrandLogo } from './BrandLogo';

interface AccessDeniedViewProps {
  requestedPath: string;
  currentRole: AppRole;
  portalPath: string;
  onGoToPortal: () => void;
  onLoginClick?: () => void;
  onSignUpClick?: () => void;
}

function describeRole(role: AppRole): string {
  switch (role) {
    case 'customer':
      return 'Customer (/customer)';
    case 'provider':
      return 'Service Provider (/provider)';
    case 'admin':
      return 'Admin (/admin)';
    case 'onboarding':
      return 'Account Registration (/signup)';
    case 'visitor':
    default:
      return 'Signed-out Visitor (/)';
  }
}

export function AccessDeniedView({
  requestedPath,
  currentRole,
  portalPath,
  onGoToPortal,
  onLoginClick,
  onSignUpClick,
}: AccessDeniedViewProps) {
  return (
    <div className="max-w-lg mx-auto py-12">
      <section
        role="alert"
        aria-labelledby="access-denied-heading"
        className="bg-[var(--theme-card)] border border-[var(--theme-border)] rounded-2xl p-8 space-y-5 shadow-sm"
      >
        <BrandLogo variant="light" size="sm" />
        <div className="flex items-center gap-3 text-[var(--theme-danger)] border-b border-[var(--theme-border)] pb-4">
          <ShieldX className="w-6 h-6 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-[11px] font-mono-tabular font-semibold uppercase tracking-wider text-[var(--theme-danger)]">
              403 · Role Route Guard
            </p>
            <h1
              id="access-denied-heading"
              className="text-2xl font-extrabold text-[var(--theme-primary)] mt-0.5"
            >
              Access denied
            </h1>
          </div>
        </div>

        <p className="text-sm text-[var(--theme-ink-muted)] leading-relaxed">
          You do not have permission to open{' '}
          <span className="font-mono-tabular font-semibold text-[var(--theme-ink)]">
            {requestedPath || '/'}
          </span>
          . Your current session role is{' '}
          <span className="font-semibold text-[var(--theme-ink)]">{describeRole(currentRole)}</span>.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoToPortal}
            className="min-h-[44px] inline-flex items-center gap-2 bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] text-white text-xs font-bold px-5 py-3 rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>
              {currentRole === 'visitor'
                ? 'Back to Home (/)'
                : `Go to My Portal (${portalPath})`}
            </span>
          </button>

          {currentRole === 'visitor' && onLoginClick && (
            <button
              type="button"
              onClick={onLoginClick}
              className="min-h-[44px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-card-subtle)] text-[var(--theme-ink)] text-xs font-bold px-4 py-3 rounded-xl transition-colors cursor-pointer"
            >
              Log in
            </button>
          )}

          {currentRole === 'visitor' && onSignUpClick && (
            <button
              type="button"
              onClick={onSignUpClick}
              className="min-h-[44px] bg-[var(--theme-accent-btn)] hover:bg-[var(--theme-accent-btn-hover)] text-white text-xs font-bold px-4 py-3 rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              Sign up
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
