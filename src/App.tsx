import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onIdTokenChanged, type User } from 'firebase/auth';
import {
  ArrowRight,
  BriefcaseBusiness,
  ClipboardList,
  LogOut,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { CONCIERGE_EMAIL, CONTACT_NUMBERS } from './client/contactConfig';
import {
  computeMarketplaceSummary,
  signOutUser,
  subscribeAllPayments,
  subscribeAllPortfolios,
  subscribeAllProviderPrivate,
  subscribeAllProviders,
  subscribeAllRequests,
  subscribeAllReviews,
  subscribeAllUsers,
  subscribeApprovedReviews,
  subscribeAssignedPortfolio,
  subscribeAssignedRequests,
  subscribeAuditLogs,
  subscribeCatalogPhotos,
  subscribeCustomerPayments,
  subscribeCustomerRequests,
  subscribeCustomerReviews,
  subscribeOwnPortfolio,
  subscribePrivateContact,
  subscribeProviderPayouts,
  subscribeProviderProfile,
  subscribeSharedContact,
  subscribeUserAccount,
} from './client/firestoreService';
import { ThemeToggleButton } from './client/theme';
import { AboutView } from './components/AboutView';
import { AccessDeniedView } from './components/AccessDeniedView';
import { AdminView } from './components/AdminView';
import { BrandLogo } from './components/BrandLogo';
import { ContactView } from './components/ContactView';
import { CustomerProfileView } from './components/CustomerProfileView';
import { CustomerRequestFormView } from './components/CustomerRequestFormView';
import { CustomerRequestsView } from './components/CustomerRequestsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingWhatsAppButton } from './components/FloatingWhatsAppButton';
import { LoginView } from './components/LoginView';
import { PortalRouteGuard } from './components/PortalRouteGuard';
import { ProviderHubView } from './components/ProviderHubView';
import { SignUpView } from './components/SignUpView';
import { VerifyEmailView } from './components/VerifyEmailView';
import { VisitorHeroView } from './components/VisitorHeroView';
import { auth, isAdminUser } from './lib/firebase';
import {
  CATALOGS,
  safeArray,
  type AppRole,
  type AuditLogEntry,
  type CatalogGalleryPhoto,
  type CatalogId,
  type EscrowPayment,
  type EventRequest,
  type ProviderPayoutSummary,
  type ProviderPortfolio,
  type ProviderPrivateRecord,
  type ProviderProfile,
  type RequestPrivateContact,
  type RequestSharedContact,
  type UserAccount,
  type VerifiedReview,
} from './shared/types';

interface NavItem {
  path: string;
  label: string;
  mobileLabel?: string;
  icon: typeof BriefcaseBusiness;
}

interface ToastState {
  message: string;
  tone: 'success' | 'error' | 'info';
}

const PENDING_CATALOG_STORAGE_KEY = 'betheventsug_pending_catalog';

function isValidCatalogId(value: string | null | undefined): value is CatalogId {
  return Boolean(value && safeArray(CATALOGS).some((c) => c.id === value));
}

function readStoredPendingCatalog(): CatalogId | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_CATALOG_STORAGE_KEY);
    return isValidCatalogId(raw) ? raw : null;
  } catch {
    return null;
  }
}

function writeStoredPendingCatalog(catalogId: CatalogId | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (catalogId) {
      window.sessionStorage.setItem(PENDING_CATALOG_STORAGE_KEY, catalogId);
    } else {
      window.sessionStorage.removeItem(PENDING_CATALOG_STORAGE_KEY);
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}

function normalizePath(rawPath: string): string {
  const clean = (rawPath || '/').split('?')[0].split('#')[0].replace(/\/+$/, '');
  return clean === '' ? '/' : clean;
}

function getPortalPathForRole(role: AppRole): string {
  switch (role) {
    case 'customer':
      return '/customer';
    case 'provider':
      return '/provider';
    case 'admin':
      return '/admin';
    case 'onboarding':
      return '/signup';
    case 'visitor':
    default:
      return '/';
  }
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePath(typeof window !== 'undefined' ? window.location.pathname : '/')
  );

  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authRevision, setAuthRevision] = useState(0);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [resetEpoch, setResetEpoch] = useState(0);
  const [pendingCatalog, setPendingCatalog] = useState<CatalogId | null>(() =>
    readStoredPendingCatalog()
  );
  const [preselectedCatalog, setPreselectedCatalog] = useState<CatalogId | null>(null);
  const [newlySubmittedCodes, setNewlySubmittedCodes] = useState<string[]>([]);

  // Track fresh login transitions so direct cross-role URL entry triggers Access Denied instead of silent redirect
  const prevAuthUidRef = useRef<string | null | undefined>(undefined);
  const pendingLoginRedirectRef = useRef<boolean>(false);

  // Undefined = still loading from Firestore; null = confirmed missing
  const [userAccount, setUserAccount] = useState<UserAccount | null | undefined>(undefined);
  const [providerProfile, setProviderProfile] = useState<ProviderProfile | null | undefined>(
    undefined
  );

  // Role-scoped live collections
  const [allUsers, setAllUsers] = useState<UserAccount[]>([]);
  const [requests, setRequests] = useState<EventRequest[]>([]);
  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [providerPrivate, setProviderPrivate] = useState<ProviderPrivateRecord[]>([]);
  const [payments, setPayments] = useState<EscrowPayment[]>([]);
  const [providerPayouts, setProviderPayouts] = useState<ProviderPayoutSummary[]>([]);
  const [reviews, setReviews] = useState<VerifiedReview[]>([]);
  const [approvedReviews, setApprovedReviews] = useState<VerifiedReview[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [catalogPhotos, setCatalogPhotos] = useState<CatalogGalleryPhoto[]>([]);
  const [privateContacts, setPrivateContacts] = useState<Record<string, RequestPrivateContact>>({});
  const [sharedContacts, setSharedContacts] = useState<Record<string, RequestSharedContact>>({});
  const [ownPortfolio, setOwnPortfolio] = useState<ProviderPortfolio | null>(null);
  const [allPortfolios, setAllPortfolios] = useState<ProviderPortfolio[]>([]);
  const [assignedPortfolios, setAssignedPortfolios] = useState<
    Record<string, ProviderPortfolio | null>
  >({});

  const [toast, setToast] = useState<ToastState | null>(null);
  const [isHomeHeroScrolled, setIsHomeHeroScrolled] = useState(false);

  const showToast = useCallback(
    (message: string, tone: ToastState['tone'] = 'info') => {
      setToast({ message, tone });
    },
    []
  );

  const navigateTo = useCallback((path: string, replace = false) => {
    const target = normalizePath(path);
    if (typeof window !== 'undefined') {
      const browserPath = normalizePath(window.location.pathname);
      if (browserPath !== target) {
        if (replace) {
          window.history.replaceState({}, '', target);
        } else {
          window.history.pushState({}, '', target);
        }
      }
    }
    setCurrentPath(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Browser back/forward synchronization
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  // 1. Auth & ID-Token Listener (captures emailVerified transitions cleanly)
  useEffect(() => {
    const unsub = onIdTokenChanged(auth, (user) => {
      const prevUid = prevAuthUidRef.current;
      const nextUid = user?.uid ?? null;
      if (prevUid !== undefined && prevUid === null && nextUid !== null) {
        pendingLoginRedirectRef.current = true;
      }
      prevAuthUidRef.current = nextUid;

      setCurrentUser(user);
      setAuthRevision((r) => r + 1);
      setAuthReady(true);

      if (!user) {
        setUserAccount(null);
        setProviderProfile(null);
        setAllUsers([]);
        setRequests([]);
        setProviders([]);
        setProviderPrivate([]);
        setPayments([]);
        setProviderPayouts([]);
        setReviews([]);
        setAuditLogs([]);
        setPrivateContacts({});
        setSharedContacts({});
        setOwnPortfolio(null);
        setAllPortfolios([]);
        setAssignedPortfolios({});
        setPreselectedCatalog(null);
      } else if (user.emailVerified) {
        setUserAccount((prev) => (prev === undefined ? undefined : prev));
        setProviderProfile((prev) => (prev === undefined ? undefined : prev));
      } else {
        setUserAccount(null);
        setProviderProfile(null);
      }
    });
    return () => unsub();
  }, []);

  const isEmailVerified = Boolean(currentUser?.emailVerified);
  const isVerifiedSignedIn = Boolean(
    authReady && currentUser && isEmailVerified && !isSigningOut
  );
  const isAdmin = Boolean(isVerifiedSignedIn && isAdminUser(currentUser));

  // 2. Non-admin UserAccount & ProviderProfile Role Listeners (only once email is verified)
  useEffect(() => {
    if (!isVerifiedSignedIn || !currentUser || isAdmin) {
      return;
    }
    setUserAccount(undefined);
    setProviderProfile(undefined);
    const unsubUser = subscribeUserAccount(currentUser.uid, (account) => {
      setUserAccount(account);
    });
    const unsubProv = subscribeProviderProfile(currentUser.uid, (profile) => {
      setProviderProfile(profile);
    });
    return () => {
      unsubUser();
      unsubProv();
    };
  }, [isVerifiedSignedIn, currentUser, isAdmin, authRevision, resetEpoch]);

  // Resolve effective AppRole (never trusting client-supplied role/status writes)
  const appRole: AppRole | 'loading' = useMemo(() => {
    if (!authReady || isSigningOut) return currentUser ? 'loading' : 'visitor';
    if (!currentUser || !isEmailVerified) return 'visitor';
    if (isAdmin) return 'admin';
    if (userAccount === undefined || providerProfile === undefined) return 'loading';
    if (userAccount === null && providerProfile === null) return 'onboarding';
    if (providerProfile !== null || userAccount?.role === 'provider') return 'provider';
    return 'customer';
  }, [authReady, isSigningOut, currentUser, isEmailVerified, isAdmin, userAccount, providerProfile]);

  const portalPath = useMemo(
    () => (appRole === 'loading' ? '/' : getPortalPathForRole(appRole)),
    [appRole]
  );
  const isVisitorHome = appRole === 'visitor' && currentPath === '/';
  const isAdminWorkspace = appRole === 'admin' && currentPath === '/admin';
  const isProviderWorkspace = appRole === 'provider' && currentPath === '/provider';

  useEffect(() => {
    if (isAdminWorkspace || isProviderWorkspace || typeof window === 'undefined') {
      setIsHomeHeroScrolled(false);
      return;
    }
    const handleScroll = () => {
      setIsHomeHeroScrolled(window.scrollY > 40);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isAdminWorkspace, isProviderWorkspace]);

  // Redirect verified/authenticated users to their own portal after login or from auth/root routes
  useEffect(() => {
    if (appRole === 'loading') return;

    if (appRole === 'visitor') {
      pendingLoginRedirectRef.current = false;
      if (currentPath === '/onboarding') {
        navigateTo('/signup', true);
      }
      return;
    }

    if (appRole === 'provider' || appRole === 'admin') {
      if (pendingCatalog) {
        setPendingCatalog(null);
        writeStoredPendingCatalog(null);
      }
    }

    const resolveCustomerLanding = (): string => {
      const remembered = pendingCatalog || readStoredPendingCatalog();
      if (remembered) {
        setPreselectedCatalog(remembered);
        setPendingCatalog(null);
        writeStoredPendingCatalog(null);
        return '/customer/request';
      }
      return '/customer';
    };

    const ownPortal = getPortalPathForRole(appRole);
    if (pendingLoginRedirectRef.current) {
      pendingLoginRedirectRef.current = false;
      const target = appRole === 'customer' ? resolveCustomerLanding() : ownPortal;
      navigateTo(target, true);
      return;
    }

    const isAuthOrRootRoute =
      currentPath === '/' ||
      currentPath === '/login' ||
      currentPath === '/verify-email' ||
      currentPath === '/onboarding' ||
      (currentPath === '/signup' && appRole !== 'onboarding');

    if (isAuthOrRootRoute) {
      const target = appRole === 'customer' ? resolveCustomerLanding() : ownPortal;
      navigateTo(target, true);
    } else if (appRole === 'customer' && currentPath === '/customer') {
      // Also consume remembered catalog if customer landed on /customer right after email verification
      const remembered = pendingCatalog || readStoredPendingCatalog();
      if (remembered) {
        setPreselectedCatalog(remembered);
        setPendingCatalog(null);
        writeStoredPendingCatalog(null);
        navigateTo('/customer/request', true);
      }
    }
  }, [appRole, currentPath, pendingCatalog, navigateTo]);

  // 3B. Public Catalog Gallery & Approved Reviews Listeners (readable by everyone)
  useEffect(() => {
    const unsubPhotos = subscribeCatalogPhotos(setCatalogPhotos);
    const unsubReviews = subscribeApprovedReviews(setApprovedReviews);
    return () => {
      unsubPhotos();
      unsubReviews();
    };
  }, [resetEpoch]);

  // 4. Role-Scoped Data Listeners
  useEffect(() => {
    if (!currentUser || appRole === 'visitor' || appRole === 'onboarding' || appRole === 'loading') {
      return;
    }

    const unsubs: (() => void)[] = [];

    if (appRole === 'admin') {
      setOwnPortfolio(null);
      setProviderPayouts([]);
      setAssignedPortfolios({});
      unsubs.push(subscribeAllUsers(setAllUsers));
      unsubs.push(subscribeAllProviders(setProviders));
      unsubs.push(subscribeAllProviderPrivate(setProviderPrivate));
      unsubs.push(subscribeAllPortfolios(setAllPortfolios));
      unsubs.push(subscribeAllRequests(setRequests));
      unsubs.push(subscribeAllPayments(setPayments));
      unsubs.push(subscribeAllReviews(setReviews));
      unsubs.push(subscribeAuditLogs(setAuditLogs));
    } else if (appRole === 'customer') {
      setAllUsers([]);
      setProviders([]); // Customers never read providers or providerPrivate
      setProviderPrivate([]);
      setAllPortfolios([]);
      setOwnPortfolio(null);
      setProviderPayouts([]);
      setAuditLogs([]);
      unsubs.push(subscribeCustomerRequests(currentUser.uid, setRequests));
      unsubs.push(subscribeCustomerPayments(currentUser.uid, setPayments));
      unsubs.push(subscribeCustomerReviews(currentUser.uid, setReviews));
    } else if (appRole === 'provider') {
      setAllUsers([]);
      setProviders([]);
      setProviderPrivate([]);
      setAllPortfolios([]);
      setAssignedPortfolios({});
      setPayments([]);
      setReviews([]);
      setAuditLogs([]);
      if (providerProfile?.status === 'approved') {
        unsubs.push(subscribeAssignedRequests(currentUser.uid, setRequests));
        unsubs.push(subscribeOwnPortfolio(currentUser.uid, setOwnPortfolio));
        unsubs.push(subscribeProviderPayouts(currentUser.uid, setProviderPayouts));
      } else {
        setRequests([]);
        setOwnPortfolio(null);
        setProviderPayouts([]);
      }
    }

    return () => {
      for (const u of unsubs) u();
    };
  }, [appRole, currentUser, providerProfile?.status, resetEpoch]);

  // 4B. Customer Assigned Provider Portfolio Listeners (ONLY for providers assigned to customer requests)
  const assignedProviderIdsKey = useMemo(
    () =>
      Array.from(
        new Set(
          safeArray<EventRequest>(requests)
            .map((r) => r.assignedProviderId)
            .filter((id): id is string => typeof id === 'string' && id.length > 0)
        )
      )
        .sort()
        .join(','),
    [requests]
  );

  useEffect(() => {
    if (appRole !== 'customer' || !assignedProviderIdsKey) {
      setAssignedPortfolios({});
      return;
    }
    const providerIds = assignedProviderIdsKey.split(',').filter(Boolean);
    const activeSet = new Set(providerIds);
    setAssignedPortfolios((prev) => {
      const next: Record<string, ProviderPortfolio | null> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (activeSet.has(k)) next[k] = v;
      }
      return next;
    });

    const unsubs = providerIds.map((provId) =>
      subscribeAssignedPortfolio(provId, (portfolio) => {
        setAssignedPortfolios((prev) => ({
          ...prev,
          [provId]: portfolio,
        }));
      })
    );
    return () => {
      for (const u of unsubs) u();
    };
  }, [appRole, assignedProviderIdsKey, resetEpoch]);

  // 5. Admin Private Contact Listeners (per request)
  const requestIdsKey = useMemo(
    () =>
      safeArray<EventRequest>(requests)
        .map((r) => r.id)
        .join(','),
    [requests]
  );

  useEffect(() => {
    if (appRole !== 'admin' || !requestIdsKey) {
      setPrivateContacts({});
      return;
    }
    const ids = requestIdsKey.split(',').filter(Boolean);
    const unsubs = ids.map((reqId) =>
      subscribePrivateContact(reqId, (contact) => {
        setPrivateContacts((prev) => {
          if (!contact) {
            if (!(reqId in prev)) return prev;
            const copy = { ...prev };
            delete copy[reqId];
            return copy;
          }
          return { ...prev, [reqId]: contact };
        });
      })
    );
    return () => {
      for (const u of unsubs) u();
    };
  }, [appRole, requestIdsKey, resetEpoch]);

  // 6. Approved Provider Shared Contact Listeners (ONLY when Admin shared contact)
  const sharedRequestIdsKey = useMemo(
    () =>
      safeArray<EventRequest>(requests)
        .filter((r) => r.contactSharedWithProvider === true)
        .map((r) => r.id)
        .join(','),
    [requests]
  );

  useEffect(() => {
    if (
      appRole !== 'provider' ||
      providerProfile?.status !== 'approved' ||
      !sharedRequestIdsKey
    ) {
      setSharedContacts({});
      return;
    }
    const ids = sharedRequestIdsKey.split(',').filter(Boolean);
    const activeSet = new Set(ids);
    setSharedContacts((prev) => {
      const next: Record<string, RequestSharedContact> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (activeSet.has(k)) next[k] = v;
      }
      return next;
    });

    const unsubs = ids.map((reqId) =>
      subscribeSharedContact(reqId, (contact) => {
        setSharedContacts((prev) => {
          if (!contact) {
            if (!(reqId in prev)) return prev;
            const copy = { ...prev };
            delete copy[reqId];
            return copy;
          }
          return { ...prev, [reqId]: contact };
        });
      })
    );
    return () => {
      for (const u of unsubs) u();
    };
  }, [appRole, providerProfile?.status, sharedRequestIdsKey, resetEpoch]);

  const handleLogout = async () => {
    try {
      setIsSigningOut(true);
      pendingLoginRedirectRef.current = false;
      setPendingCatalog(null);
      writeStoredPendingCatalog(null);
      setPreselectedCatalog(null);
      await new Promise((resolve) => setTimeout(resolve, 40));
      await signOutUser();
      navigateTo('/', true);
      showToast('Signed out of BETH PLANS UG.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-out failed.', 'error');
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleResetView = useCallback(() => {
    setResetEpoch((n) => n + 1);
  }, []);

  const handleVisitorRequestCatalog = useCallback(
    (catalogId: CatalogId) => {
      setPendingCatalog(catalogId);
      writeStoredPendingCatalog(catalogId);
      navigateTo('/signup');
    },
    [navigateTo]
  );

  const handleClearPendingCatalog = useCallback(() => {
    setPendingCatalog(null);
    writeStoredPendingCatalog(null);
  }, []);

  const handleOpenFreshRequest = useCallback(() => {
    setPreselectedCatalog(null);
    navigateTo('/customer/request');
  }, [navigateTo]);

  const navItems = useMemo<NavItem[]>(() => {
    if (appRole === 'customer') {
      return [
        { path: '/customer', label: 'My Requests', icon: ClipboardList },
        { path: '/customer/profile', label: 'Profile', icon: UserRound },
      ];
    }
    if (appRole === 'admin') {
      return [{ path: '/admin', label: 'Admin Portal', icon: ShieldCheck }];
    }
    if (appRole === 'provider') {
      return [{ path: '/provider', label: 'Provider Portal', icon: BriefcaseBusiness }];
    }
    return [];
  }, [appRole]);

  const summary = useMemo(
    () => computeMarketplaceSummary(requests, providers, payments, reviews),
    [requests, providers, payments, reviews]
  );

  const isNavItemActive = useCallback(
    (itemPath: string) => {
      if (itemPath === '/customer') {
        return (
          currentPath === '/customer' ||
          currentPath === '/customer/requests' ||
          currentPath === '/customer/request'
        );
      }
      return currentPath === itemPath;
    },
    [currentPath]
  );

  const renderPortalContent = () => {
    if (appRole === 'loading') {
      return (
        <div className="py-16 text-center text-sm text-[var(--theme-ink-muted)]">
          Loading your BETH PLANS UG workspace...
        </div>
      );
    }

    switch (currentPath) {
      case '/':
        if (currentUser && !currentUser.emailVerified) {
          return (
            <VerifyEmailView
              user={currentUser}
              onVerified={() => {
                pendingLoginRedirectRef.current = true;
                setAuthRevision((r) => r + 1);
              }}
              onBackToLogin={() => navigateTo('/login', true)}
              onNotify={showToast}
            />
          );
        }
        if (appRole === 'visitor') {
          return (
            <VisitorHeroView
              catalogPhotos={safeArray(catalogPhotos)}
              approvedReviews={safeArray(approvedReviews)}
              onRequestCatalog={handleVisitorRequestCatalog}
            />
          );
        }
        return (
          <div className="py-16 text-center text-sm text-[var(--theme-ink-muted)]">
            Redirecting to your portal...
          </div>
        );

      case '/signup':
      case '/onboarding':
        if (appRole === 'onboarding' && currentUser) {
          return (
            <SignUpView
              googleUser={currentUser}
              selectedCatalog={pendingCatalog}
              onClearSelectedCatalog={handleClearPendingCatalog}
              onRegisteredEmailPassword={() => navigateTo('/verify-email', true)}
              onGoToLogin={() => navigateTo('/login')}
              onNotify={showToast}
            />
          );
        }
        if (appRole === 'visitor') {
          return (
            <SignUpView
              googleUser={null}
              selectedCatalog={pendingCatalog}
              onClearSelectedCatalog={handleClearPendingCatalog}
              onRegisteredEmailPassword={() => navigateTo('/verify-email', true)}
              onGoToLogin={() => navigateTo('/login')}
              onNotify={showToast}
            />
          );
        }
        return (
          <div className="py-16 text-center text-sm text-[var(--theme-ink-muted)]">
            Redirecting to your portal...
          </div>
        );

      case '/login':
        if (currentUser && !currentUser.emailVerified) {
          return (
            <VerifyEmailView
              user={currentUser}
              onVerified={() => {
                pendingLoginRedirectRef.current = true;
                setAuthRevision((r) => r + 1);
              }}
              onBackToLogin={() => navigateTo('/login', true)}
              onNotify={showToast}
            />
          );
        }
        if (appRole === 'visitor') {
          return (
            <LoginView
              onGoToSignUp={() => navigateTo('/signup')}
              onNeedsVerification={() => navigateTo('/verify-email', true)}
              onNeedsGoogleRegistration={() => navigateTo('/signup', true)}
              onAuthenticated={() => {
                pendingLoginRedirectRef.current = true;
                setAuthRevision((r) => r + 1);
              }}
              onNotify={showToast}
            />
          );
        }
        return (
          <div className="py-16 text-center text-sm text-[var(--theme-ink-muted)]">
            Redirecting to your portal...
          </div>
        );

      case '/verify-email':
        if (currentUser && !currentUser.emailVerified) {
          return (
            <VerifyEmailView
              user={currentUser}
              onVerified={() => {
                pendingLoginRedirectRef.current = true;
                setAuthRevision((r) => r + 1);
              }}
              onBackToLogin={() => navigateTo('/login', true)}
              onNotify={showToast}
            />
          );
        }
        return (
          <div className="py-16 text-center text-sm text-[var(--theme-ink-muted)]">
            {currentUser ? 'Email verified. Redirecting...' : 'Redirecting to Log in...'}
          </div>
        );

      case '/about':
        return (
          <AboutView
            isSignedIn={Boolean(currentUser && isEmailVerified)}
            onBackHome={() => navigateTo(portalPath)}
            onGoToContact={() => navigateTo('/contact')}
            onStartRequest={() => {
              if (appRole === 'customer') {
                navigateTo('/customer/request');
              } else if (currentUser && isEmailVerified) {
                navigateTo(portalPath);
              } else {
                navigateTo('/signup');
              }
            }}
          />
        );

      case '/contact':
        return (
          <ContactView
            isSignedIn={Boolean(currentUser && isEmailVerified)}
            onStartRequest={() => {
              if (appRole === 'customer') {
                navigateTo('/customer/request');
              } else if (currentUser && isEmailVerified) {
                navigateTo(portalPath);
              } else {
                navigateTo('/signup');
              }
            }}
            onGoToAbout={() => navigateTo('/about')}
            onNotify={showToast}
          />
        );

      case '/customer':
      case '/customer/requests':
        return (
          <PortalRouteGuard
            currentRole={appRole}
            allowedRoles={['customer']}
            requestedPath={currentPath}
            portalPath={portalPath}
            onGoToPortal={() => navigateTo(portalPath)}
            onLoginClick={!currentUser ? () => navigateTo('/login') : undefined}
            onSignUpClick={!currentUser ? () => navigateTo('/signup') : undefined}
          >
            {currentUser && (
              <CustomerRequestsView
                user={currentUser}
                userAccount={userAccount}
                requests={safeArray(requests)}
                payments={safeArray(payments)}
                assignedPortfolios={assignedPortfolios}
                reviews={safeArray(reviews)}
                approvedReviews={safeArray(approvedReviews)}
                newlySubmittedCodes={newlySubmittedCodes}
                onDismissConfirmationBanner={() => setNewlySubmittedCodes([])}
                onCreateNewRequest={handleOpenFreshRequest}
                onNotify={showToast}
              />
            )}
          </PortalRouteGuard>
        );

      case '/customer/request':
        return (
          <PortalRouteGuard
            currentRole={appRole}
            allowedRoles={['customer']}
            requestedPath={currentPath}
            portalPath={portalPath}
            onGoToPortal={() => navigateTo(portalPath)}
            onLoginClick={!currentUser ? () => navigateTo('/login') : undefined}
            onSignUpClick={!currentUser ? () => navigateTo('/signup') : undefined}
          >
            {currentUser && (
              <CustomerRequestFormView
                user={currentUser}
                userAccount={userAccount}
                preselectedCatalog={preselectedCatalog}
                onSubmitted={(trackerCodes) => {
                  setPreselectedCatalog(null);
                  setNewlySubmittedCodes(trackerCodes);
                  navigateTo('/customer');
                }}
                onBackToRequests={() => {
                  setPreselectedCatalog(null);
                  navigateTo('/customer');
                }}
                onNotify={showToast}
              />
            )}
          </PortalRouteGuard>
        );

      case '/customer/profile':
        return (
          <PortalRouteGuard
            currentRole={appRole}
            allowedRoles={['customer']}
            requestedPath={currentPath}
            portalPath={portalPath}
            onGoToPortal={() => navigateTo(portalPath)}
            onLoginClick={!currentUser ? () => navigateTo('/login') : undefined}
            onSignUpClick={!currentUser ? () => navigateTo('/signup') : undefined}
          >
            {currentUser && (
              <CustomerProfileView
                user={currentUser}
                userAccount={userAccount}
                onNotify={showToast}
              />
            )}
          </PortalRouteGuard>
        );

      case '/provider':
        return (
          <PortalRouteGuard
            currentRole={appRole}
            allowedRoles={['provider']}
            requestedPath={currentPath}
            portalPath={portalPath}
            onGoToPortal={() => navigateTo(portalPath)}
            onLoginClick={!currentUser ? () => navigateTo('/login') : undefined}
            onSignUpClick={!currentUser ? () => navigateTo('/signup') : undefined}
          >
            {!currentUser || providerProfile === undefined ? (
              <div className="min-h-screen flex items-center justify-center px-4 text-sm text-[var(--theme-ink-muted)]">
                Checking your provider approval status...
              </div>
            ) : (
              <ProviderHubView
                user={currentUser}
                userAccount={userAccount}
                providerProfile={providerProfile}
                assignedRequests={safeArray(requests)}
                sharedContacts={sharedContacts}
                ownPortfolio={ownPortfolio}
                payouts={safeArray(providerPayouts)}
                reviews={safeArray(approvedReviews)}
                onSignOut={handleLogout}
                onNotify={showToast}
              />
            )}
          </PortalRouteGuard>
        );

      case '/admin':
        return (
          <PortalRouteGuard
            currentRole={appRole}
            allowedRoles={['admin']}
            requestedPath={currentPath}
            portalPath={portalPath}
            onGoToPortal={() => navigateTo(portalPath)}
            onLoginClick={!currentUser ? () => navigateTo('/login') : undefined}
            onSignUpClick={!currentUser ? () => navigateTo('/signup') : undefined}
          >
            <AdminView
              adminEmail={currentUser?.email || ''}
              users={safeArray(allUsers)}
              requests={safeArray(requests)}
              privateContacts={privateContacts}
              providers={safeArray(providers)}
              providerPrivate={safeArray(providerPrivate)}
              portfolios={safeArray(allPortfolios)}
              catalogPhotos={safeArray(catalogPhotos)}
              payments={safeArray(payments)}
              reviews={safeArray(reviews)}
              auditLogs={safeArray(auditLogs)}
              summary={summary}
              onSignOut={handleLogout}
              onNotify={showToast}
            />
          </PortalRouteGuard>
        );

      default:
        return (
          <AccessDeniedView
            requestedPath={currentPath}
            currentRole={appRole}
            portalPath={portalPath}
            onGoToPortal={() => navigateTo(portalPath)}
            onLoginClick={!currentUser ? () => navigateTo('/login') : undefined}
            onSignUpClick={!currentUser ? () => navigateTo('/signup') : undefined}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--theme-bg)] text-[var(--theme-ink)]">
      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed ${
            isAdminWorkspace || isProviderWorkspace ? 'top-16 lg:top-4' : 'top-28'
          } right-4 left-4 sm:left-auto sm:w-96 z-[60]`}
        >
          <div
            className={`px-4 py-3 rounded-xl shadow-lg border flex items-start justify-between gap-3 text-xs font-semibold ${
              toast.tone === 'error'
                ? 'bg-[#881337] text-white border-[#9F1239]'
                : toast.tone === 'success'
                  ? 'bg-[#171717] text-[#F7F1E5] border-[#C5A04A]'
                  : 'bg-[var(--theme-surface)] text-[var(--theme-primary)] border-[#C5A04A]/50'
            }`}
          >
            <span className="leading-relaxed">{toast.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToast(null)}
              className={`shrink-0 p-0.5 cursor-pointer ${
                toast.tone === 'info'
                  ? 'text-[var(--theme-ink-muted)] hover:text-[var(--theme-primary)]'
                  : 'text-white/85 hover:text-white'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top Navigation Bar: Floating Glass Pill (hidden inside Admin & Provider sidebar workspaces) */}
      {!isAdminWorkspace && !isProviderWorkspace && (
        <header className="no-print fixed top-[20px] sm:top-[28px] inset-x-0 z-50 pointer-events-none">
          <div className="w-[calc(100%-24px)] sm:w-[calc(100%-32px)] max-w-[1280px] mx-auto pointer-events-auto">
            <div
              className={`floating-glass-pill flex items-center justify-between gap-2 sm:gap-3 ${
                isHomeHeroScrolled || !isVisitorHome ? 'is-scrolled' : ''
              }`}
            >
              {/* Left: Official Transparent BETH PLANS UG Logo */}
              <button
                type="button"
                onClick={() => navigateTo(portalPath)}
                aria-label="BETH PLANS UG"
                className="flex items-center shrink-0 whitespace-nowrap cursor-pointer text-left bg-transparent border-0 p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A04A] rounded-full"
              >
                <BrandLogo variant="header" mode="header" hideWordmarkOnMobile />
              </button>

              {/* Desktop Center Navigation */}
              <nav
                aria-label={
                  appRole === 'customer' ? 'Customer Navigation' : 'Primary Navigation'
                }
                className="hidden md:flex items-center gap-[4px]"
              >
                {currentUser && safeArray(navItems).length > 0 ? (
                  <>
                    {safeArray(navItems).map((item) => {
                      const active = isNavItemActive(item.path);
                      return (
                        <button
                          key={item.path}
                          type="button"
                          onClick={() => navigateTo(item.path)}
                          aria-current={active ? 'page' : undefined}
                          className={`header-nav-link whitespace-nowrap shrink-0 cursor-pointer ${
                            active ? 'is-active' : ''
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => navigateTo('/about')}
                      aria-current={currentPath === '/about' ? 'page' : undefined}
                      className={`header-nav-link whitespace-nowrap shrink-0 cursor-pointer ${
                        currentPath === '/about' ? 'is-active' : ''
                      }`}
                    >
                      About
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('/contact')}
                      aria-current={currentPath === '/contact' ? 'page' : undefined}
                      className={`header-nav-link whitespace-nowrap shrink-0 cursor-pointer ${
                        currentPath === '/contact' ? 'is-active' : ''
                      }`}
                    >
                      Contact
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => navigateTo('/')}
                      aria-current={currentPath === '/' ? 'page' : undefined}
                      className={`header-nav-link whitespace-nowrap shrink-0 cursor-pointer ${
                        currentPath === '/' ? 'is-active' : ''
                      }`}
                    >
                      Home
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('/about')}
                      aria-current={currentPath === '/about' ? 'page' : undefined}
                      className={`header-nav-link whitespace-nowrap shrink-0 cursor-pointer ${
                        currentPath === '/about' ? 'is-active' : ''
                      }`}
                    >
                      About
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('/contact')}
                      aria-current={currentPath === '/contact' ? 'page' : undefined}
                      className={`header-nav-link whitespace-nowrap shrink-0 cursor-pointer ${
                        currentPath === '/contact' ? 'is-active' : ''
                      }`}
                    >
                      Contact
                    </button>
                  </>
                )}
              </nav>

              {/* Right: Theme toggle + Log in + Gold Sign up for visitors; Sign out for authenticated users */}
              <div className="flex items-center gap-2 sm:gap-3 min-[460px]:gap-[14px] shrink-0">
                <ThemeToggleButton variant="pill" />
                {!currentUser ? (
                  <>
                    <button
                      type="button"
                      onClick={() => navigateTo('/login')}
                      className="text-[13px] min-[460px]:text-[15px] font-medium text-white hover:text-[#C5A04A] transition-colors whitespace-nowrap shrink-0 cursor-pointer px-1 py-2"
                    >
                      Log in
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('/signup')}
                      className="luxury-gold-btn inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
                    >
                      <span>Sign up</span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className={`${
                      appRole === 'customer' ? 'hidden md:inline-flex' : 'inline-flex'
                    } luxury-gold-btn items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-sm`}
                  >
                    <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main
        className={
          isVisitorHome || isAdminWorkspace || isProviderWorkspace
            ? 'flex-1 w-full'
            : `flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-28 sm:pt-32 pb-8 ${
                appRole === 'customer' ? 'pb-24 md:pb-8' : ''
              }`
        }
      >
        <ErrorBoundary onReset={handleResetView}>{renderPortalContent()}</ErrorBoundary>
      </main>

      {/* Customer Mobile Bottom Tab Bar (Exactly 3 items: My Requests, Profile, Sign out) */}
      {appRole === 'customer' && (
        <nav
          aria-label="Customer Mobile Navigation"
          className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--theme-surface)] border-t border-[var(--theme-border)] shadow-[0_-4px_16px_rgba(23,23,23,0.1)]"
        >
          <div className="grid grid-cols-3 h-16 max-w-lg mx-auto">
            {safeArray(navItems).map((item) => {
              const Icon = item.icon;
              const active = isNavItemActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigateTo(item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? 'text-[var(--theme-accent-text)] bg-[var(--theme-card-subtle)]'
                      : 'text-[var(--theme-ink-muted)] hover:text-[var(--theme-primary)]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${
                      active ? 'text-[#C5A04A]' : 'text-[var(--theme-ink-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-bold text-[var(--theme-ink-muted)] hover:text-[var(--theme-primary)] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </nav>
      )}

      {/* Luxury Black (#171717) Footer with Gold (#C5A04A) Accent (omitted inside Admin & Provider workspaces) */}
      {!isAdminWorkspace && !isProviderWorkspace && (
        <footer
          className={`no-print bg-[#171717] text-white/95 border-t border-[#C5A04A]/45 mt-12 ${
            appRole === 'customer' ? 'pb-16 md:pb-0' : ''
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs">
            <div className="space-y-3">
              <BrandLogo variant="dark" size="md" />
              <p className="text-[#F5E6E3]/90">
                Event &amp; Function Organizer · Across Uganda
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[#F5E6E3]/90">
                <a
                  href={`mailto:${CONCIERGE_EMAIL}`}
                  className="inline-flex items-center gap-1.5 hover:text-[#C5A04A] transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 text-[#C5A04A] shrink-0" aria-hidden="true" />
                  <span>{CONCIERGE_EMAIL}</span>
                </a>
                {CONTACT_NUMBERS.map((num) => (
                  <span key={`footer-${num.id}`} className="inline-flex items-center gap-2">
                    <a
                      href={num.telHref}
                      className="inline-flex items-center gap-1 hover:text-[#C5A04A] transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#C5A04A] shrink-0" aria-hidden="true" />
                      <span>{num.display}</span>
                    </a>
                    <a
                      href={num.waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Chat on WhatsApp ${num.display}`}
                      className="inline-flex items-center gap-1 text-[#C5A04A] hover:underline font-semibold"
                    >
                      <MessageCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>WhatsApp</span>
                    </a>
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-[#C5A04A]">
                © {new Date().getFullYear()} BETH PLANS UG. All rights reserved.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5 sm:gap-6 text-white/95 font-semibold">
              <button
                type="button"
                onClick={() => navigateTo(portalPath)}
                className="hover:text-[#C5A04A] transition-colors cursor-pointer"
              >
                {currentUser ? 'My Portal' : 'Home'}
              </button>
              <button
                type="button"
                onClick={() => navigateTo('/about')}
                className="hover:text-[#C5A04A] transition-colors cursor-pointer"
              >
                About
              </button>
              <button
                type="button"
                onClick={() => navigateTo('/contact')}
                className="hover:text-[#C5A04A] transition-colors cursor-pointer"
              >
                Contact
              </button>
              {safeArray(navItems).map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigateTo(item.path)}
                  className="hover:text-[#C5A04A] transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </footer>
      )}

      {/* Floating WhatsApp Concierge Selector (Bottom-right across all pages) */}
      <FloatingWhatsAppButton hasMobileBottomBar={appRole === 'customer'} />
    </div>
  );
}
