import type { ReactNode } from 'react';
import { safeArray, type AppRole } from '../shared/types';
import { AccessDeniedView } from './AccessDeniedView';

interface PortalRouteGuardProps {
  currentRole: AppRole | 'loading';
  allowedRoles: AppRole[];
  requestedPath: string;
  portalPath: string;
  onGoToPortal: () => void;
  onLoginClick?: () => void;
  onSignUpClick?: () => void;
  children: ReactNode;
}

export function PortalRouteGuard({
  currentRole,
  allowedRoles,
  requestedPath,
  portalPath,
  onGoToPortal,
  onLoginClick,
  onSignUpClick,
  children,
}: PortalRouteGuardProps) {
  if (currentRole === 'loading') {
    return (
      <div className="py-16 text-center text-sm text-[var(--theme-ink-muted)]">
        Verifying your portal permissions...
      </div>
    );
  }

  if (!safeArray<AppRole>(allowedRoles).includes(currentRole)) {
    return (
      <AccessDeniedView
        requestedPath={requestedPath}
        currentRole={currentRole}
        portalPath={portalPath}
        onGoToPortal={onGoToPortal}
        onLoginClick={onLoginClick}
        onSignUpClick={onSignUpClick}
      />
    );
  }

  return <>{children}</>;
}
