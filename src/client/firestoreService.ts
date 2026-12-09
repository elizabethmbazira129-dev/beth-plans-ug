import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isAdminUser,
} from '../lib/firebase';
import {
  uploadImageToCloudinary,
  validateImageFileBeforeUpload,
  type CloudinaryUploadResult,
} from './cloudinary';
import {
  CATALOGS,
  DISTRICTS,
  FUNCTION_TYPES,
  PAYMENT_METHODS,
  PLATFORM_COMMISSION_RATE,
  getCatalogName,
  safeArray,
  type AuditAction,
  type AuditLogEntry,
  type CatalogGalleryPhoto,
  type CatalogId,
  type District,
  type EscrowPayment,
  type EscrowStatus,
  type EventRequest,
  type FunctionType,
  type MarketplaceSummary,
  type PaymentMethod,
  type PortfolioPackage,
  type ProviderJobStatus,
  type ProviderPayoutSummary,
  type ProviderPortfolio,
  type ProviderPrivateRecord,
  type ProviderProfile,
  type ProviderStatus,
  type RequestPrivateContact,
  type RequestSharedContact,
  type ReviewModerationStatus,
  type UserAccount,
  type UserStatus,
  type VerifiedReview,
} from '../shared/types';

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

function toNullableIsoString(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  return toIsoString(val);
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

function generateTrackerCode(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `TRK-${rand}`;
}

function sanitizeAccountRef(method: PaymentMethod, rawRef: string): string {
  const trimmed = (rawRef || '').trim();
  const digitsOnly = trimmed.replace(/\D/g, '');

  if (digitsOnly.length >= 13) {
    throw new Error(
      'Never enter a full card number. Provide only a payment processor token or the last 4 digits.'
    );
  }
  if (/(cvv|cvc|exp)/i.test(trimmed)) {
    throw new Error('Never enter card expiry or CVV details. Provide only a processor token or last 4 digits.');
  }

  // If already a safe alphanumeric/underscore/hyphen token without 5+ consecutive digits
  if (/^[A-Za-z0-9_-]{4,32}$/.test(trimmed) && !/^\d{5,}$/.test(trimmed)) {
    return trimmed;
  }

  // Fallback: take only last 4 digits and prefix cleanly with channel code
  if (digitsOnly.length >= 4) {
    const last4 = digitsOnly.slice(-4);
    const prefix =
      method === 'MTN MoMo'
        ? 'MOMO_'
        : method === 'Airtel Money'
          ? 'AIRTEL_'
          : method === 'Virtual Card'
            ? 'VCARD_'
            : 'CARD_';
    return `${prefix}${last4}`;
  }

  throw new Error('Enter a valid payment processor token or last 4 digits (4–32 chars).');
}

function isValidRealCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const year = Number(dateStr.slice(0, 4));
  const month = Number(dateStr.slice(5, 7));
  const day = Number(dateStr.slice(8, 10));
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) return false;
  const maxDaysByMonth = [
    31,
    year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return day <= maxDaysByMonth[month - 1];
}

function getUgandaTodayIso(): string {
  return new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function sortByCreatedDesc<T extends { createdAt: string }>(items: T[]): T[] {
  return [...safeArray(items)].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

function sortAuditLogsDesc(items: AuditLogEntry[]): AuditLogEntry[] {
  return [...safeArray(items)].sort((a, b) => b.when.localeCompare(a.when));
}

function appendAuditLogToBatch(
  batch: WriteBatch,
  who: string,
  action: AuditAction,
  targetPath: string,
  details: string
): void {
  const logId = generateId('LOG');
  batch.set(doc(db, 'auditLogs', logId), {
    id: logId,
    who,
    action,
    targetPath: sanitizeText(targetPath, 160),
    details: sanitizeText(details, 240),
    when: serverTimestamp(),
  });
}

function requireActorUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication session expired. Please sign in again.');
  }
  return uid;
}

// =========================================================================
// MAPPERS
// =========================================================================
function mapUserAccount(data: DocumentData, docId?: string): UserAccount {
  const role = data.role === 'provider' || data.accountType === 'provider' ? 'provider' : 'customer';
  const accountType = data.accountType === 'provider' || role === 'provider' ? 'provider' : 'customer';
  return {
    uid: String(data.uid || docId || ''),
    email: String(data.email || ''),
    name: String(data.name || ''),
    phone: String(data.phone || ''),
    district: (data.district as District) || 'Kampala',
    accountType,
    role,
    status: (data.status as UserStatus) || (role === 'provider' ? 'pending' : 'active'),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt || data.createdAt),
  };
}

function mapProviderProfile(data: DocumentData, docId?: string): ProviderProfile {
  return {
    uid: String(data.uid || docId || ''),
    businessName: String(data.businessName || ''),
    catalog: (data.catalog as CatalogId) || 'food',
    district: (data.district as District) || 'Kampala',
    yearsExperience: Number(data.yearsExperience) || 1,
    description: String(data.description || ''),
    status: (data.status as ProviderStatus) || 'pending',
    approvedAt: toNullableIsoString(data.approvedAt),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapProviderPrivateRecord(data: DocumentData, docId?: string): ProviderPrivateRecord {
  const contacts = (data.contacts && typeof data.contacts === 'object'
    ? data.contacts
    : {}) as Record<string, unknown>;
  return {
    uid: String(data.uid || docId || ''),
    contacts: {
      contactName: String(contacts.contactName || ''),
      phone: String(contacts.phone || ''),
      email: String(contacts.email || ''),
      altPhone: String(contacts.altPhone || ''),
      experienceYears:
        contacts.experienceYears !== undefined ? Number(contacts.experienceYears) || 1 : undefined,
      bio: typeof contacts.bio === 'string' ? contacts.bio : undefined,
    },
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapEventRequest(data: DocumentData): EventRequest {
  const rawProvStatus = data.providerStatus;
  const providerStatus: ProviderJobStatus | undefined =
    rawProvStatus === 'assigned' ||
    rawProvStatus === 'accepted' ||
    rawProvStatus === 'declined' ||
    rawProvStatus === 'delivered'
      ? rawProvStatus
      : undefined;

  return {
    id: String(data.id || ''),
    trackerCode: String(data.trackerCode || ''),
    customerId: String(data.customerId || ''),
    catalog: (data.catalog as CatalogId) || 'food',
    eventType: (data.eventType as FunctionType) || 'Other',
    brief: String(data.brief || ''),
    guestCount: Number(data.guestCount) || 1,
    date: String(data.date || ''),
    district: (data.district as District) || 'Kampala',
    landmark: String(data.landmark || ''),
    status: data.status || 'REQUESTED',
    assignedProviderId: String(data.assignedProviderId || ''),
    providerStatus,
    providerDeclineReason:
      typeof data.providerDeclineReason === 'string' && data.providerDeclineReason.length > 0
        ? data.providerDeclineReason
        : undefined,
    providerRespondedAt: data.providerRespondedAt
      ? toIsoString(data.providerRespondedAt)
      : undefined,
    providerDeliveredAt: data.providerDeliveredAt
      ? toIsoString(data.providerDeliveredAt)
      : undefined,
    quoteAmount: Number(data.quoteAmount) || 0,
    depositAmount: Number(data.depositAmount) || 0,
    contactSharedWithProvider: Boolean(data.contactSharedWithProvider),
    proposalNote:
      typeof data.proposalNote === 'string' && data.proposalNote.length > 0
        ? data.proposalNote
        : undefined,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapPrivateContact(data: DocumentData): RequestPrivateContact {
  return {
    customerId: String(data.customerId || ''),
    hostName: String(data.hostName || ''),
    hostPhone: String(data.hostPhone || ''),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapSharedContact(data: DocumentData): RequestSharedContact {
  return {
    assignedProviderId: String(data.assignedProviderId || ''),
    hostName: String(data.hostName || ''),
    hostPhone: String(data.hostPhone || ''),
    sharedAt: toIsoString(data.sharedAt),
  };
}

function mapEscrowPayment(data: DocumentData): EscrowPayment {
  return {
    id: String(data.id || ''),
    requestId: String(data.requestId || ''),
    customerId: String(data.customerId || ''),
    amount: Number(data.amount) || 0,
    method: (data.method as PaymentMethod) || 'MTN MoMo',
    accountRef: String(data.accountRef || ''),
    status: (data.status as EscrowStatus) || 'held',
    commission: Number(data.commission) || 0,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapProviderPayoutSummary(data: DocumentData, docId?: string): ProviderPayoutSummary {
  return {
    id: String(data.id || docId || ''),
    requestId: String(data.requestId || ''),
    trackerCode: String(data.trackerCode || ''),
    catalog: (data.catalog as CatalogId) || 'food',
    providerId: String(data.providerId || ''),
    grossAmount: Number(data.grossAmount) || 0,
    commission: Number(data.commission) || 0,
    netAmount: Number(data.netAmount) || 0,
    status: (data.status as EscrowStatus) || 'held',
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapVerifiedReview(data: DocumentData): VerifiedReview {
  const rawStatus = String(data.moderationStatus || 'pending');
  const normalizedStatus: ReviewModerationStatus =
    rawStatus === 'approved' || rawStatus === 'Published'
      ? 'approved'
      : rawStatus === 'rejected' || rawStatus === 'Removed'
        ? 'rejected'
        : 'pending';
  const photos = safeArray<string>(data.photos).filter(
    (u): u is string => typeof u === 'string' && u.length > 0
  );
  const photoPaths = safeArray<string>(data.photoPaths).filter(
    (p): p is string => typeof p === 'string' && p.length > 0
  );

  return {
    id: String(data.id || ''),
    requestId: String(data.requestId || ''),
    customerId: String(data.customerId || ''),
    providerId: String(data.providerId || ''),
    catalog: (data.catalog as CatalogId) || 'food',
    reviewerFirstName: String(data.reviewerFirstName || 'Customer'),
    rating: Number(data.rating) || 5,
    comment: String(data.comment || ''),
    photos,
    photoPaths,
    moderationStatus: normalizedStatus,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapProviderPortfolio(data: DocumentData, docId?: string): ProviderPortfolio {
  const validDistricts = new Set(DISTRICTS);
  const districtsServed = safeArray<string>(data.districtsServed).filter((d): d is District =>
    validDistricts.has(d as District)
  );
  const workPhotos = safeArray<string>(data.workPhotos).filter(
    (u): u is string => typeof u === 'string' && u.length > 0
  );
  const samplePackages: PortfolioPackage[] = safeArray<Record<string, unknown>>(data.samplePackages)
    .filter((p) => p && typeof p === 'object')
    .map((p) => ({
      name: String(p.name || ''),
      description: String(p.description || ''),
      startingUgx: Number(p.startingUgx) || 50000,
    }));

  const workPhotoPublicIds = safeArray<string>(data.workPhotoPublicIds).filter(
    (p): p is string => typeof p === 'string' && p.length > 0
  );

  return {
    uid: String(data.uid || docId || ''),
    businessName: String(data.businessName || ''),
    logoUrl: String(data.logoUrl || ''),
    logoPublicId:
      typeof data.logoPublicId === 'string' && data.logoPublicId.length > 0
        ? data.logoPublicId
        : undefined,
    bio: String(data.bio || ''),
    catalog: (data.catalog as CatalogId) || 'food',
    districtsServed: districtsServed.length > 0 ? districtsServed : ['Kampala'],
    yearsExperience: Number(data.yearsExperience) || 1,
    eventsCompleted: Number(data.eventsCompleted) || 0,
    workPhotos,
    workPhotoPublicIds: workPhotoPublicIds.length > 0 ? workPhotoPublicIds : undefined,
    startingPriceUgx: Number(data.startingPriceUgx) || 50000,
    maxPriceUgx: Number(data.maxPriceUgx) || Number(data.startingPriceUgx) || 50000,
    samplePackages,
    registrationNumber: String(data.registrationNumber || ''),
    licensingBody: String(data.licensingBody || ''),
    verified: Boolean(data.verified),
    verifiedAt: toNullableIsoString(data.verifiedAt),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt || data.createdAt),
  };
}

function mapAuditLogEntry(data: DocumentData): AuditLogEntry {
  return {
    id: String(data.id || ''),
    who: String(data.who || ''),
    action: (data.action as AuditAction) || 'REQUEST_CREATED',
    targetPath: String(data.targetPath || ''),
    details: String(data.details || ''),
    when: toIsoString(data.when),
  };
}

function mapCatalogGalleryPhoto(data: DocumentData, docId?: string): CatalogGalleryPhoto {
  return {
    id: String(data.id || docId || ''),
    catalog: (data.catalog as CatalogId) || 'food',
    imageUrl: String(data.imageUrl || ''),
    public_id:
      typeof data.public_id === 'string' && data.public_id.length > 0
        ? data.public_id
        : undefined,
    storagePath:
      typeof data.storagePath === 'string' && data.storagePath.length > 0
        ? data.storagePath
        : undefined,
    caption: String(data.caption || ''),
    uploadedBy: String(data.uploadedBy || ''),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt || data.createdAt),
  };
}

// =========================================================================
// AUTHENTICATION & REGISTRATION
// =========================================================================
export function normalizeUgandaPhone(raw: string): string {
  const compact = (raw || '').trim().replace(/[\s\-()]/g, '');
  if (!/^\+256[347]\d{8}$/.test(compact)) {
    throw new Error('Phone number must use Uganda +256 format (e.g. +256 772 123 456).');
  }
  return compact;
}

function mapFirebaseAuthError(error: unknown, fallback: string): Error {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return new Error('An account with this email already exists. Please log in instead.');
    case 'auth/invalid-email':
      return new Error('Please enter a valid email address.');
    case 'auth/weak-password':
      return new Error('Password is too weak. Use at least 8 characters with letters and numbers.');
    case 'auth/user-not-found':
      return new Error('No account found. Please sign up first.');
    case 'auth/wrong-password':
      return new Error('Incorrect password. Please try again or use Forgot password.');
    case 'auth/invalid-credential':
      return new Error('No account found. Please check your credentials or sign up first.');
    case 'auth/too-many-requests':
      return new Error('Too many attempts. Please wait a moment before trying again.');
    case 'auth/popup-closed-by-user':
      return new Error('Google sign-in popup was closed before finishing.');
    case 'auth/operation-not-allowed':
      return new Error('Email/Password authentication is not enabled yet in Firebase Console.');
    default:
      return error instanceof Error ? error : new Error(fallback);
  }
}

export interface SignUpRegistrationPayload {
  accountType: 'customer' | 'provider';
  fullName: string;
  email: string;
  phone: string;
  district: District;
  password?: string;
  confirmPassword?: string;
  acceptedTerms: boolean;
  businessName?: string;
  catalog?: CatalogId;
  experienceYears?: number;
  bio?: string;
}

function validateRegistrationFields(
  payload: SignUpRegistrationPayload,
  requirePassword: boolean
): {
  fullName: string;
  email: string;
  phone: string;
  district: District;
  businessName: string;
  catalog: CatalogId;
  experienceYears: number;
  bio: string;
} {
  const fullName = sanitizeText(payload.fullName, 100);
  const email = sanitizeText(payload.email, 160).toLowerCase();
  if (fullName.length < 2) {
    throw new Error('Full name must be at least 2 characters.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Please enter a valid email address.');
  }
  const phone = normalizeUgandaPhone(payload.phone);

  if (!safeArray(DISTRICTS).includes(payload.district)) {
    throw new Error('Please select a valid Ugandan service district.');
  }

  if (requirePassword) {
    const pwd = payload.password || '';
    const confirm = payload.confirmPassword || '';
    if (pwd.length < 8 || !/[A-Za-z]/.test(pwd) || !/\d/.test(pwd)) {
      throw new Error('Password must be at least 8 characters and include a letter and a number.');
    }
    if (pwd !== confirm) {
      throw new Error('Passwords do not match.');
    }
  }

  if (!payload.acceptedTerms) {
    throw new Error('You must accept the Terms of Service and Privacy Policy to register.');
  }

  let businessName = '';
  let catalog: CatalogId = payload.catalog || 'food';
  let experienceYears = 1;
  let bio = '';

  if (payload.accountType === 'provider') {
    businessName = sanitizeText(payload.businessName || '', 100);
    bio = sanitizeText(payload.bio || '', 400);
    if (businessName.length < 2) {
      throw new Error('Business name must be at least 2 characters.');
    }
    if (!safeArray(CATALOGS).some((c) => c.id === payload.catalog)) {
      throw new Error('Please select a service catalog.');
    }
    catalog = payload.catalog as CatalogId;

    const parsedYears = Math.round(Number(payload.experienceYears));
    if (!Number.isFinite(parsedYears) || parsedYears < 1 || parsedYears > 60) {
      throw new Error('Years of experience must be between 1 and 60.');
    }
    experienceYears = parsedYears;

    if (bio.length < 10) {
      throw new Error('Please enter a short business description (at least 10 characters).');
    }
    validateNoPortfolioContactLeak(bio, 'Business description');
  }

  return {
    fullName,
    email,
    phone,
    district: payload.district,
    businessName,
    catalog,
    experienceYears,
    bio,
  };
}

async function writeProfileToFirestore(
  user: User,
  accountType: 'customer' | 'provider',
  validated: ReturnType<typeof validateRegistrationFields>
): Promise<void> {
  const batch = writeBatch(db);
  const email = sanitizeText(user.email || validated.email, 160).toLowerCase();
  const isProvider = accountType === 'provider';

  // Server rules enforce role === 'customer' && status === 'active' OR role === 'provider' && status === 'pending'
  batch.set(doc(db, 'users', user.uid), {
    uid: user.uid,
    email,
    name: validated.fullName,
    phone: validated.phone,
    district: validated.district,
    accountType,
    role: isProvider ? 'provider' : 'customer',
    status: isProvider ? 'pending' : 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (isProvider) {
    batch.set(doc(db, 'providers', user.uid), {
      uid: user.uid,
      businessName: validated.businessName,
      catalog: validated.catalog,
      district: validated.district,
      yearsExperience: validated.experienceYears,
      description: validated.bio,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'providerPrivate', user.uid), {
      uid: user.uid,
      contacts: {
        contactName: validated.fullName,
        phone: validated.phone,
        email,
        altPhone: '',
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    appendAuditLogToBatch(
      batch,
      user.uid,
      'PROVIDER_APPLIED',
      `providers/${user.uid}`,
      `catalog=${validated.catalog}, district=${validated.district}`
    );
  } else {
    appendAuditLogToBatch(
      batch,
      user.uid,
      'USER_REGISTERED',
      `users/${user.uid}`,
      `district=${validated.district}`
    );
  }

  const targetPath = isProvider ? `providers/${user.uid}` : `users/${user.uid}`;
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, targetPath);
  }
}

export async function signUpWithEmailPassword(
  payload: SignUpRegistrationPayload
): Promise<{ user: User; verificationSent: boolean }> {
  const validated = validateRegistrationFields(payload, true);

  let createdUser: User;
  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      validated.email,
      payload.password as string
    );
    createdUser = credential.user;
  } catch (error) {
    throw mapFirebaseAuthError(error, 'Unable to create your account.');
  }

  try {
    await updateProfile(createdUser, { displayName: validated.fullName });
    await writeProfileToFirestore(createdUser, payload.accountType, validated);
  } catch (error) {
    // Clean up Auth user if profile write failed so the email isn't stranded without a profile
    await deleteUser(createdUser).catch(() => undefined);
    throw error instanceof Error ? error : new Error('Unable to save your registration profile.');
  }

  let verificationSent = false;
  try {
    await sendEmailVerification(createdUser);
    verificationSent = true;
  } catch {
    verificationSent = false;
  }

  return { user: createdUser, verificationSent };
}

export async function completeGoogleRegistration(
  user: User,
  payload: SignUpRegistrationPayload
): Promise<void> {
  const validated = validateRegistrationFields(
    {
      ...payload,
      email: user.email || payload.email,
    },
    false
  );
  if (!user.displayName) {
    await updateProfile(user, { displayName: validated.fullName }).catch(() => undefined);
  }
  await writeProfileToFirestore(user, payload.accountType, validated);
}

export type LoginResult =
  | { status: 'authenticated'; user: User }
  | { status: 'unverified'; user: User }
  | { status: 'needs_signup'; user: User };

export async function logInWithEmailPassword(
  emailRaw: string,
  password: string
): Promise<LoginResult> {
  const email = sanitizeText(emailRaw, 160).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!password) {
    throw new Error('Please enter your password.');
  }

  let user: User;
  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    user = credential.user;
  } catch (error) {
    throw mapFirebaseAuthError(error, 'Unable to sign in.');
  }

  await user.reload().catch(() => undefined);
  const refreshed = auth.currentUser || user;

  if (!refreshed.emailVerified) {
    return { status: 'unverified', user: refreshed };
  }

  await refreshed.getIdToken(true).catch(() => undefined);

  if (isAdminUser(refreshed)) {
    return { status: 'authenticated', user: refreshed };
  }

  // Login must NOT create accounts; verify a registered profile exists
  const [userSnap, provSnap] = await Promise.all([
    getDoc(doc(db, 'users', refreshed.uid)),
    getDoc(doc(db, 'providers', refreshed.uid)),
  ]);

  if (!userSnap.exists() && !provSnap.exists()) {
    await signOut(auth).catch(() => undefined);
    throw new Error('No account found. Please sign up first.');
  }

  return { status: 'authenticated', user: refreshed };
}

export async function logInWithGoogle(): Promise<LoginResult> {
  let user: User;
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    user = credential.user;
  } catch (error) {
    throw mapFirebaseAuthError(error, 'Unable to sign in with Google.');
  }

  await user.reload().catch(() => undefined);
  const refreshed = auth.currentUser || user;

  if (!refreshed.emailVerified) {
    return { status: 'unverified', user: refreshed };
  }

  await refreshed.getIdToken(true).catch(() => undefined);

  if (isAdminUser(refreshed)) {
    return { status: 'authenticated', user: refreshed };
  }

  // Login must NOT create accounts; send unregistered Google users to Sign up
  const [userSnap, provSnap] = await Promise.all([
    getDoc(doc(db, 'users', refreshed.uid)),
    getDoc(doc(db, 'providers', refreshed.uid)),
  ]);

  if (!userSnap.exists() && !provSnap.exists()) {
    return { status: 'needs_signup', user: refreshed };
  }

  return { status: 'authenticated', user: refreshed };
}

export async function resendVerificationEmail(user: User): Promise<void> {
  try {
    await sendEmailVerification(user);
  } catch (error) {
    throw mapFirebaseAuthError(error, 'Unable to send verification email.');
  }
}

export async function refreshEmailVerification(user: User): Promise<boolean> {
  await user.reload();
  const current = auth.currentUser || user;
  if (current.emailVerified) {
    await current.getIdToken(true);
    return true;
  }
  return false;
}

export async function requestPasswordReset(emailRaw: string): Promise<void> {
  const email = sanitizeText(emailRaw, 160).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Enter your registered email address first.');
  }
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    throw mapFirebaseAuthError(error, 'Unable to send password reset email.');
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

// =========================================================================
// REAL-TIME ROLE-SCOPED SUBSCRIPTIONS
// =========================================================================
export function subscribeUserAccount(
  uid: string,
  onData: (account: UserAccount | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapUserAccount(snap.data({ serverTimestamps: 'estimate' }), snap.id));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeAllUsers(
  onData: (users: UserAccount[]) => void
): Unsubscribe {
  const path = 'users';
  return onSnapshot(
    collection(db, 'users'),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapUserAccount(d.data({ serverTimestamps: 'estimate' }), d.id)
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeProviderProfile(
  uid: string,
  onData: (profile: ProviderProfile | null) => void
): Unsubscribe {
  const path = `providers/${uid}`;
  return onSnapshot(
    doc(db, 'providers', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapProviderProfile(snap.data({ serverTimestamps: 'estimate' }), snap.id));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeAllProviders(
  onData: (providers: ProviderProfile[]) => void
): Unsubscribe {
  const path = 'providers';
  return onSnapshot(
    collection(db, 'providers'),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapProviderProfile(d.data({ serverTimestamps: 'estimate' }), d.id)
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllProviderPrivate(
  onData: (records: ProviderPrivateRecord[]) => void
): Unsubscribe {
  const path = 'providerPrivate';
  return onSnapshot(
    collection(db, 'providerPrivate'),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapProviderPrivateRecord(d.data({ serverTimestamps: 'estimate' }), d.id)
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeCustomerRequests(
  uid: string,
  onData: (requests: EventRequest[]) => void
): Unsubscribe {
  const path = 'requests';
  const q = query(collection(db, 'requests'), where('customerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapEventRequest(d.data({ serverTimestamps: 'estimate' }))
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAssignedRequests(
  uid: string,
  onData: (requests: EventRequest[]) => void
): Unsubscribe {
  const path = 'requests';
  const q = query(collection(db, 'requests'), where('assignedProviderId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapEventRequest(d.data({ serverTimestamps: 'estimate' }))
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllRequests(
  onData: (requests: EventRequest[]) => void
): Unsubscribe {
  const path = 'requests';
  return onSnapshot(
    collection(db, 'requests'),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapEventRequest(d.data({ serverTimestamps: 'estimate' }))
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribePrivateContact(
  requestId: string,
  onData: (contact: RequestPrivateContact | null) => void
): Unsubscribe {
  const path = `requests/${requestId}/private/contact`;
  return onSnapshot(
    doc(db, 'requests', requestId, 'private', 'contact'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapPrivateContact(snap.data({ serverTimestamps: 'estimate' })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeSharedContact(
  requestId: string,
  onData: (contact: RequestSharedContact | null) => void
): Unsubscribe {
  const path = `requests/${requestId}/shared/contact`;
  return onSnapshot(
    doc(db, 'requests', requestId, 'shared', 'contact'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapSharedContact(snap.data({ serverTimestamps: 'estimate' })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeCustomerPayments(
  uid: string,
  onData: (payments: EscrowPayment[]) => void
): Unsubscribe {
  const path = 'payments';
  const q = query(collection(db, 'payments'), where('customerId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapEscrowPayment(d.data({ serverTimestamps: 'estimate' }))
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllPayments(
  onData: (payments: EscrowPayment[]) => void
): Unsubscribe {
  const path = 'payments';
  return onSnapshot(
    collection(db, 'payments'),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapEscrowPayment(d.data({ serverTimestamps: 'estimate' }))
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeProviderPayouts(
  providerUid: string,
  onData: (payouts: ProviderPayoutSummary[]) => void
): Unsubscribe {
  const path = 'providerPayouts';
  const q = query(collection(db, 'providerPayouts'), where('providerId', '==', providerUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapProviderPayoutSummary(d.data({ serverTimestamps: 'estimate' }), d.id)
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      const code = (error as { code?: string })?.code;
      if (code === 'permission-denied') {
        onData([]);
        return;
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeApprovedReviews(
  onData: (reviews: VerifiedReview[]) => void
): Unsubscribe {
  const path = 'reviews';
  const q = query(collection(db, 'reviews'), where('moderationStatus', '==', 'approved'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapVerifiedReview(d.data({ serverTimestamps: 'estimate' }))
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeCustomerReviews(
  customerUid: string,
  onData: (reviews: VerifiedReview[]) => void
): Unsubscribe {
  const path = 'reviews';
  const q = query(collection(db, 'reviews'), where('customerId', '==', customerUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapVerifiedReview(d.data({ serverTimestamps: 'estimate' }))
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllReviews(
  onData: (reviews: VerifiedReview[]) => void
): Unsubscribe {
  const path = 'reviews';
  return onSnapshot(
    collection(db, 'reviews'),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapVerifiedReview(d.data({ serverTimestamps: 'estimate' }))
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAuditLogs(
  onData: (logs: AuditLogEntry[]) => void
): Unsubscribe {
  const path = 'auditLogs';
  return onSnapshot(
    collection(db, 'auditLogs'),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapAuditLogEntry(d.data({ serverTimestamps: 'estimate' }))
      );
      onData(sortAuditLogsDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeOwnPortfolio(
  uid: string,
  onData: (portfolio: ProviderPortfolio | null) => void
): Unsubscribe {
  const path = `portfolios/${uid}`;
  return onSnapshot(
    doc(db, 'portfolios', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapProviderPortfolio(snap.data({ serverTimestamps: 'estimate' }), snap.id));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeAllPortfolios(
  onData: (portfolios: ProviderPortfolio[]) => void
): Unsubscribe {
  const path = 'portfolios';
  return onSnapshot(
    collection(db, 'portfolios'),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapProviderPortfolio(d.data({ serverTimestamps: 'estimate' }), d.id)
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAssignedPortfolio(
  providerId: string,
  onData: (portfolio: ProviderPortfolio | null) => void
): Unsubscribe {
  const path = `portfolios/${providerId}`;
  return onSnapshot(
    doc(db, 'portfolios', providerId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapProviderPortfolio(snap.data({ serverTimestamps: 'estimate' }), snap.id));
    },
    (error) => {
      const code = (error as { code?: string })?.code;
      if (code === 'permission-denied') {
        // Legacy requests assigned prior to viewerGrants deployment remain safe and non-crashing
        onData(null);
        return;
      }
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeCatalogPhotos(
  onData: (photos: CatalogGalleryPhoto[]) => void
): Unsubscribe {
  const path = 'catalogPhotos';
  return onSnapshot(
    collection(db, 'catalogPhotos'),
    (snap) => {
      const list = snap.docs.map((d) =>
        mapCatalogGalleryPhoto(d.data({ serverTimestamps: 'estimate' }), d.id)
      );
      onData(sortByCreatedDesc(list));
    },
    (error) => {
      const code = (error as { code?: string })?.code;
      if (code === 'permission-denied') {
        onData([]);
        return;
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// =========================================================================
// CUSTOMER ACTIONS
// =========================================================================
export interface CreateRequestPayload {
  hostName: string;
  hostPhone: string;
  eventType: FunctionType;
  date: string;
  guestCount: number;
  district: District;
  landmark: string;
  catalogBriefs: { catalog: CatalogId; brief?: string }[];
}

export async function submitCustomerEventRequest(
  user: User,
  payload: CreateRequestPayload
): Promise<{ trackerCodes: string[]; firstRequestId: string }> {
  const hostName = sanitizeText(payload.hostName, 80);
  const hostPhone = sanitizeText(payload.hostPhone, 30);
  const landmark = sanitizeText(payload.landmark, 160);
  const date = sanitizeText(payload.date, 10);
  const guestCount = Math.round(Number(payload.guestCount));

  if (hostName.length < 2) {
    throw new Error('Please enter your full name.');
  }
  if (hostPhone.replace(/\D/g, '').length < 7) {
    throw new Error('Please enter a valid phone or WhatsApp number.');
  }
  if (landmark.length < 3) {
    throw new Error('Please enter a venue landmark or directions.');
  }
  validateNoPortfolioContactLeak(landmark, 'Venue landmark');
  if (!safeArray(FUNCTION_TYPES).includes(payload.eventType)) {
    throw new Error('Invalid function type selected.');
  }
  if (!safeArray(DISTRICTS).includes(payload.district)) {
    throw new Error('Invalid service district selected.');
  }
  if (!Number.isFinite(guestCount) || guestCount < 1 || guestCount > 10000) {
    throw new Error('Estimated guests must be between 1 and 10,000.');
  }
  if (!isValidRealCalendarDate(date) || date < getUgandaTodayIso()) {
    throw new Error('Please select a valid event date (today or later).');
  }

  const validCatalogIds = new Set(safeArray(CATALOGS).map((c) => c.id));
  const entries = safeArray(payload.catalogBriefs).filter((item) =>
    validCatalogIds.has(item?.catalog)
  );
  if (entries.length === 0) {
    throw new Error('Select at least one event catalog.');
  }

  const batch = writeBatch(db);
  const trackerCodes: string[] = [];
  let firstRequestId = '';

  for (const entry of entries) {
    const requestId = generateId('REQ');
    const trackerCode = generateTrackerCode();
    const catName = getCatalogName(entry.catalog);
    const customBrief = sanitizeText(entry.brief, 600);
    const briefText =
      customBrief.length >= 3
        ? customBrief
        : `Custom ${catName} request for ${guestCount} guests in ${payload.district}.`;
    validateNoPortfolioContactLeak(briefText, `${catName} brief`);

    if (!firstRequestId) firstRequestId = requestId;
    trackerCodes.push(trackerCode);

    batch.set(doc(db, 'requests', requestId), {
      id: requestId,
      trackerCode,
      customerId: user.uid,
      catalog: entry.catalog,
      eventType: payload.eventType,
      brief: briefText,
      guestCount,
      date,
      district: payload.district,
      landmark,
      status: 'REQUESTED',
      assignedProviderId: '',
      quoteAmount: 0,
      depositAmount: 0,
      contactSharedWithProvider: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'requests', requestId, 'private', 'contact'), {
      customerId: user.uid,
      hostName,
      hostPhone,
      updatedAt: serverTimestamp(),
    });

    appendAuditLogToBatch(
      batch,
      user.uid,
      'REQUEST_CREATED',
      `requests/${requestId}`,
      `catalog=${entry.catalog}, district=${payload.district}, guests=${guestCount}`
    );
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'requests');
  }

  return { trackerCodes, firstRequestId };
}

export async function customerUpdateOwnBrief(
  request: EventRequest,
  payload: {
    brief: string;
    guestCount: number;
    date: string;
    district: District;
    landmark: string;
  }
): Promise<void> {
  const actorUid = requireActorUid();
  if (request.status !== 'REQUESTED') {
    throw new Error('Only briefs in REQUESTED status can be edited.');
  }

  const brief = sanitizeText(payload.brief, 600);
  const landmark = sanitizeText(payload.landmark, 160);
  const date = sanitizeText(payload.date, 10);
  const guestCount = Math.round(Number(payload.guestCount));

  if (brief.length < 3) {
    throw new Error('Brief description must be at least 3 characters.');
  }
  validateNoPortfolioContactLeak(brief, 'Brief description');
  if (landmark.length < 3) {
    throw new Error('Please enter a venue landmark or directions.');
  }
  validateNoPortfolioContactLeak(landmark, 'Venue landmark');
  if (!safeArray(DISTRICTS).includes(payload.district)) {
    throw new Error('Invalid service district selected.');
  }
  if (!Number.isFinite(guestCount) || guestCount < 1 || guestCount > 10000) {
    throw new Error('Estimated guests must be between 1 and 10,000.');
  }
  if (!isValidRealCalendarDate(date) || date < getUgandaTodayIso()) {
    throw new Error('Please select a valid event date (today or later).');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'requests', request.id), {
    brief,
    guestCount,
    date,
    district: payload.district,
    landmark,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${request.id}`);
  }
}

export async function customerUpdateOwnProfile(
  user: User,
  payload: { name: string; phone: string; district: District }
): Promise<void> {
  const actorUid = requireActorUid();
  if (actorUid !== user.uid) {
    throw new Error('You can only update your own profile.');
  }
  const cleanName = sanitizeText(payload.name, 100);
  if (cleanName.length < 2) {
    throw new Error('Full name must be at least 2 characters.');
  }
  const normalizedPhone = normalizeUgandaPhone(payload.phone);
  if (!safeArray(DISTRICTS).includes(payload.district)) {
    throw new Error('Select a valid Ugandan district.');
  }

  await updateProfile(user, { displayName: cleanName }).catch(() => undefined);

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', user.uid), {
    name: cleanName,
    phone: normalizedPhone,
    district: payload.district,
    updatedAt: serverTimestamp(),
  });
  appendAuditLogToBatch(
    batch,
    actorUid,
    'PROFILE_UPDATED',
    `users/${user.uid}`,
    'name_phone_district_updated'
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
  }
}

export const MAX_PORTFOLIO_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_PORTFOLIO_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export function containsPortfolioContactInfo(raw: string): boolean {
  const val = (raw || '').toLowerCase();
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(val)) return true;
  if (/(\+?256[\s-]*[347][0-9\s-]{7,}|(^|[^0-9])0[347]([\s-]*[0-9]){8}([^0-9]|$))/.test(val)) {
    return true;
  }
  if (/(whatsapp|wa\.me)/i.test(val)) return true;
  return false;
}

export function validateNoPortfolioContactLeak(raw: string, fieldLabel: string): string {
  const clean = (raw || '').trim();
  if (containsPortfolioContactInfo(clean)) {
    throw new Error(
      `${fieldLabel} must not contain phone numbers, email addresses, or WhatsApp details.`
    );
  }
  return clean;
}

function isValidCloudinaryUrl(url: string): boolean {
  return (
    typeof url === 'string' &&
    url.length >= 25 &&
    url.length <= 800 &&
    /^https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_-]+\/image\/upload\/[^?#\s]+$/.test(url)
  );
}

function isOwnedStoragePortfolioUrl(url: string, providerUid: string, folder: 'logo' | 'work'): boolean {
  if (isValidCloudinaryUrl(url)) return true;
  if (typeof url !== 'string' || url.length < 20 || url.length > 800) return false;
  const escapedUid = providerUid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `^https?://[^/]+/v0/b/[^/]+/o/portfolios%2F${escapedUid}%2F${folder}%2F[^?]+\\.(jpg|jpeg|png|webp)(\\?.*)?$`
  );
  return pattern.test(url);
}

export async function uploadPortfolioImage(
  providerUid: string,
  _category: 'logo' | 'work',
  file: File,
  onProgress?: (percent: number) => void
): Promise<CloudinaryUploadResult> {
  const actorUid = requireActorUid();
  if (actorUid !== providerUid) {
    throw new Error('You can only upload images to your own provider portfolio.');
  }
  validateImageFileBeforeUpload(file, 'portfolio image');
  const compressed = await compressImageFile(file, 1600, 0.82, 'portfolio image');
  return uploadImageToCloudinary(compressed, onProgress);
}

export interface SavePortfolioPayload {
  businessName: string;
  logoUrl: string;
  logoPublicId?: string;
  bio: string;
  catalog: CatalogId;
  districtsServed: District[];
  yearsExperience: number;
  eventsCompleted: number;
  workPhotos: string[];
  workPhotoPublicIds?: string[];
  startingPriceUgx: number;
  maxPriceUgx: number;
  samplePackages: PortfolioPackage[];
  registrationNumber: string;
  licensingBody: string;
}

export async function saveOwnProviderPortfolio(
  providerProfile: ProviderProfile,
  existingPortfolio: ProviderPortfolio | null,
  payload: SavePortfolioPayload
): Promise<void> {
  const actorUid = requireActorUid();
  if (actorUid !== providerProfile.uid || providerProfile.status !== 'approved') {
    throw new Error('Only approved providers can create or edit their own portfolio.');
  }

  const businessName = validateNoPortfolioContactLeak(
    sanitizeText(payload.businessName, 100),
    'Business name'
  );
  if (businessName.length < 2) {
    throw new Error('Business name must be at least 2 characters.');
  }

  const bio = validateNoPortfolioContactLeak(sanitizeText(payload.bio, 1200), 'Bio');
  if (bio.length < 20) {
    throw new Error('Portfolio bio must be at least 20 characters.');
  }

  if (!safeArray(CATALOGS).some((c) => c.id === payload.catalog)) {
    throw new Error('Select a valid service catalog.');
  }

  const validDistrictsSet = new Set(DISTRICTS);
  const districtsServed = Array.from(
    new Set(safeArray<District>(payload.districtsServed).filter((d) => validDistrictsSet.has(d)))
  );
  if (districtsServed.length < 1 || districtsServed.length > DISTRICTS.length) {
    throw new Error(`Select between 1 and ${DISTRICTS.length} Ugandan districts served.`);
  }

  const yearsExperience = Math.round(Number(payload.yearsExperience));
  if (!Number.isFinite(yearsExperience) || yearsExperience < 1 || yearsExperience > 60) {
    throw new Error('Years of experience must be between 1 and 60.');
  }

  const eventsCompleted = Math.round(Number(payload.eventsCompleted));
  if (!Number.isFinite(eventsCompleted) || eventsCompleted < 0 || eventsCompleted > 10000) {
    throw new Error('Events completed must be between 0 and 10,000.');
  }

  const logoUrl = (payload.logoUrl || '').trim();
  if (!isOwnedStoragePortfolioUrl(logoUrl, providerProfile.uid, 'logo')) {
    throw new Error('Upload a business logo (JPG, PNG, or WEBP, max 5 MB).');
  }
  const logoPublicId = sanitizeText(payload.logoPublicId || '', 240);

  const workPhotos = safeArray<string>(payload.workPhotos)
    .map((u) => (typeof u === 'string' ? u.trim() : ''))
    .filter((u) => u.length > 0);
  if (workPhotos.length < 5 || workPhotos.length > 10) {
    throw new Error('Upload between 5 and 10 photos of past work.');
  }
  for (const photoUrl of workPhotos) {
    if (!isOwnedStoragePortfolioUrl(photoUrl, providerProfile.uid, 'work')) {
      throw new Error('All past-work photos must be uploaded images (JPG, PNG, or WEBP).');
    }
  }
  const workPhotoPublicIds = safeArray<string>(payload.workPhotoPublicIds)
    .map((id) => sanitizeText(id, 240))
    .filter((id) => id.length > 0)
    .slice(0, 10);

  const startingPriceUgx = Math.round(Number(payload.startingPriceUgx));
  const maxPriceUgx = Math.round(Number(payload.maxPriceUgx || startingPriceUgx));
  if (!Number.isFinite(startingPriceUgx) || startingPriceUgx < 50000 || startingPriceUgx > 500000000) {
    throw new Error('Starting price ("From UGX") must be at least UGX 50,000.');
  }
  if (!Number.isFinite(maxPriceUgx) || maxPriceUgx < startingPriceUgx || maxPriceUgx > 500000000) {
    throw new Error('Upper price range must be greater than or equal to the starting price.');
  }

  const samplePackages = safeArray<PortfolioPackage>(payload.samplePackages)
    .slice(0, 6)
    .map((pkg, index) => {
      const name = validateNoPortfolioContactLeak(
        sanitizeText(pkg?.name, 80),
        `Package #${index + 1} name`
      );
      const description = validateNoPortfolioContactLeak(
        sanitizeText(pkg?.description, 240),
        `Package #${index + 1} description`
      );
      const startingUgx = Math.round(Number(pkg?.startingUgx));
      if (name.length < 2) {
        throw new Error(`Package #${index + 1} name must be at least 2 characters.`);
      }
      if (description.length < 5) {
        throw new Error(`Package #${index + 1} description must be at least 5 characters.`);
      }
      if (!Number.isFinite(startingUgx) || startingUgx < 50000 || startingUgx > 500000000) {
        throw new Error(`Package #${index + 1} price must be at least UGX 50,000.`);
      }
      return { name, description, startingUgx };
    });

  const registrationNumber = validateNoPortfolioContactLeak(
    sanitizeText(payload.registrationNumber, 80),
    'Business registration / licence number'
  );
  if (registrationNumber.length < 3) {
    throw new Error('Enter your URSB registration or trading licence number (min 3 characters).');
  }

  const licensingBody = validateNoPortfolioContactLeak(
    sanitizeText(payload.licensingBody, 100),
    'Licensing authority'
  );
  if (licensingBody.length < 2) {
    throw new Error('Enter the issuing authority (e.g. URSB / KCCA).');
  }

  const batch = writeBatch(db);
  const portfolioRef = doc(db, 'portfolios', providerProfile.uid);

  if (!existingPortfolio) {
    batch.set(portfolioRef, {
      uid: providerProfile.uid,
      businessName,
      logoUrl,
      ...(logoPublicId ? { logoPublicId } : {}),
      bio,
      catalog: payload.catalog,
      districtsServed,
      yearsExperience,
      eventsCompleted,
      workPhotos,
      ...(workPhotoPublicIds.length > 0 ? { workPhotoPublicIds } : {}),
      startingPriceUgx,
      maxPriceUgx,
      samplePackages,
      registrationNumber,
      licensingBody,
      verified: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    appendAuditLogToBatch(
      batch,
      actorUid,
      'PORTFOLIO_CREATED',
      `portfolios/${providerProfile.uid}`,
      `photos=${workPhotos.length}, districts=${districtsServed.join('/')}`
    );
  } else {
    batch.update(portfolioRef, {
      businessName,
      logoUrl,
      ...(logoPublicId ? { logoPublicId } : {}),
      bio,
      catalog: payload.catalog,
      districtsServed,
      yearsExperience,
      eventsCompleted,
      workPhotos,
      ...(workPhotoPublicIds.length > 0 ? { workPhotoPublicIds } : {}),
      startingPriceUgx,
      maxPriceUgx,
      samplePackages,
      registrationNumber,
      licensingBody,
      updatedAt: serverTimestamp(),
    });
    appendAuditLogToBatch(
      batch,
      actorUid,
      'PORTFOLIO_UPDATED',
      `portfolios/${providerProfile.uid}`,
      `photos=${workPhotos.length}, startingUgx=${startingPriceUgx}`
    );
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      existingPortfolio ? OperationType.UPDATE : OperationType.CREATE,
      `portfolios/${providerProfile.uid}`
    );
  }
}

export async function adminSetPortfolioVerified(
  portfolio: ProviderPortfolio,
  verified: boolean
): Promise<void> {
  const actorUid = requireActorUid();
  const batch = writeBatch(db);
  batch.update(doc(db, 'portfolios', portfolio.uid), {
    verified,
    verifiedAt: verified ? serverTimestamp() : null,
    updatedAt: serverTimestamp(),
  });
  appendAuditLogToBatch(
    batch,
    actorUid,
    'PORTFOLIO_VERIFIED',
    `portfolios/${portfolio.uid}`,
    `verified=${String(verified)}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `portfolios/${portfolio.uid}`);
  }
}

export async function adminSyncPortfolioGrant(request: EventRequest): Promise<void> {
  if (!request.assignedProviderId) return;
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'portfolios', request.assignedProviderId, 'viewerGrants', request.customerId),
      {
        customerId: request.customerId,
        providerId: request.assignedProviderId,
        requestId: request.id,
        grantedAt: serverTimestamp(),
      }
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `portfolios/${request.assignedProviderId}/viewerGrants/${request.customerId}`
    );
  }
}

const REVIEW_MAX_DIMENSION_PX = 1400;
const REVIEW_COMPRESSION_QUALITY = 0.82;

function extractReviewerFirstName(rawName: string | null | undefined): string {
  const cleaned = sanitizeText(rawName || '', 80)
    .split(/\s+/)[0]
    ?.replace(/[^a-zA-Z0-9'-]/g, '')
    .slice(0, 40);
  if (!cleaned || containsPortfolioContactInfo(cleaned)) {
    return 'Customer';
  }
  return cleaned;
}

export async function compressImageFile(
  file: File,
  maxDimensionPx = REVIEW_MAX_DIMENSION_PX,
  quality = REVIEW_COMPRESSION_QUALITY,
  label = 'image'
): Promise<File> {
  if (
    !ALLOWED_PORTFOLIO_IMAGE_TYPES.includes(
      file.type as (typeof ALLOWED_PORTFOLIO_IMAGE_TYPES)[number]
    )
  ) {
    throw new Error(`Only JPG, PNG, or WEBP ${label}s are allowed.`);
  }
  if (file.size <= 0 || file.size > MAX_PORTFOLIO_IMAGE_BYTES) {
    throw new Error(`Each ${label} must be 5 MB or smaller.`);
  }

  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Unable to decode image'));
      image.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      return file;
    }

    const scale = Math.min(1, maxDimensionPx / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return file;
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const targetMime =
      file.type === 'image/png' && scale === 1 && file.size < 350 * 1024
        ? 'image/png'
        : 'image/webp';
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), targetMime, quality);
    });

    const finalBlob =
      blob ||
      (await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((result) => resolve(result), 'image/jpeg', quality);
      }));

    if (!finalBlob || finalBlob.size <= 0) {
      return file;
    }
    if (finalBlob.size >= file.size && scale === 1) {
      return file;
    }
    if (finalBlob.size > MAX_PORTFOLIO_IMAGE_BYTES) {
      throw new Error('Compressed photo still exceeds 5 MB limit. Please choose a smaller photo.');
    }

    const finalType =
      finalBlob.type === 'image/png' ||
      finalBlob.type === 'image/webp' ||
      finalBlob.type === 'image/jpeg'
        ? finalBlob.type
        : 'image/jpeg';
    const ext =
      finalType === 'image/png' ? 'png' : finalType === 'image/webp' ? 'webp' : 'jpg';
    const baseName = (file.name || 'image').replace(/\.[^.]+$/, '') || 'image';
    return new File([finalBlob], `${baseName}.${ext}`, { type: finalType });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function compressReviewImage(file: File): Promise<File> {
  return compressImageFile(file, REVIEW_MAX_DIMENSION_PX, REVIEW_COMPRESSION_QUALITY, 'review photo');
}

async function uploadReviewPhoto(
  _customerUid: string,
  _requestId: string,
  file: File
): Promise<CloudinaryUploadResult> {
  validateImageFileBeforeUpload(file, 'review photo');
  const compressed = await compressReviewImage(file);
  if (compressed.size <= 0 || compressed.size > MAX_PORTFOLIO_IMAGE_BYTES) {
    throw new Error('Each review photo must be 5 MB or smaller.');
  }
  return uploadImageToCloudinary(compressed);
}

export async function customerSubmitCompletedReview(
  user: User,
  userAccount: UserAccount | null | undefined,
  request: EventRequest,
  payload: { rating: number; comment: string; files?: File[] }
): Promise<void> {
  const actorUid = requireActorUid();
  if (actorUid !== user.uid || request.customerId !== user.uid) {
    throw new Error('Only the customer who owns this request can leave a review.');
  }
  if (request.status !== 'COMPLETED') {
    throw new Error('Reviews can only be submitted once your event booking is Completed.');
  }

  const comment = validateNoPortfolioContactLeak(
    sanitizeText(payload.comment, 600),
    'Review comment'
  );
  if (comment.length < 10) {
    throw new Error('Please share at least 10 characters in your review.');
  }

  const rating = Math.round(Number(payload.rating));
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    throw new Error('Please choose a star rating from 1 to 5.');
  }

  const files = safeArray<File>(payload.files);
  if (files.length > 3) {
    throw new Error('You can upload up to 3 photos per review.');
  }
  for (const f of files) {
    validateImageFileBeforeUpload(f, 'review photo');
  }

  const reviewerFirstName = extractReviewerFirstName(
    userAccount?.name || user.displayName || 'Customer'
  );

  const uploadedPhotos: CloudinaryUploadResult[] = [];
  for (const file of files) {
    const uploaded = await uploadReviewPhoto(user.uid, request.id, file);
    uploadedPhotos.push(uploaded);
  }

  // Deterministic doc ID == request.id enforces strictly 1 review per completed request
  const reviewId = request.id;
  const photos = uploadedPhotos.map((p) => p.secure_url);
  const photoPaths = uploadedPhotos.map((p) => p.public_id);

  const batch = writeBatch(db);
  batch.set(doc(db, 'reviews', reviewId), {
    id: reviewId,
    requestId: request.id,
    customerId: user.uid,
    providerId: request.assignedProviderId || '',
    catalog: request.catalog,
    reviewerFirstName,
    rating,
    comment,
    photos,
    photoPaths,
    moderationStatus: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  appendAuditLogToBatch(
    batch,
    actorUid,
    'REVIEW_SUBMITTED',
    `reviews/${reviewId}`,
    `requestId=${request.id}, rating=${rating}, photos=${photos.length}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${reviewId}`);
  }
}

// =========================================================================
// APPROVED PROVIDER PORTAL ACTIONS
// =========================================================================
export async function providerRespondToAssignedJob(
  request: EventRequest,
  action: 'accepted' | 'declined' | 'delivered',
  reasonRaw?: string
): Promise<void> {
  const actorUid = requireActorUid();
  if (request.assignedProviderId !== actorUid) {
    throw new Error('You can only update jobs assigned to your account.');
  }
  if (request.status === 'COMPLETED' || request.status === 'DISPUTED') {
    throw new Error('Closed or disputed jobs cannot be updated.');
  }

  const currentStage = request.providerStatus || 'assigned';
  const batch = writeBatch(db);
  const reqRef = doc(db, 'requests', request.id);

  if (action === 'accepted') {
    if (currentStage !== 'assigned') {
      throw new Error('Only jobs awaiting reply can be accepted.');
    }
    batch.update(reqRef, {
      providerStatus: 'accepted',
      providerRespondedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else if (action === 'declined') {
    if (currentStage !== 'assigned') {
      throw new Error('Only jobs awaiting reply can be declined.');
    }
    const cleanReason = validateNoPortfolioContactLeak(
      sanitizeText(reasonRaw || '', 300),
      'Decline reason'
    );
    if (cleanReason.length < 5) {
      throw new Error('Please enter a short reason for declining (at least 5 characters).');
    }
    batch.update(reqRef, {
      providerStatus: 'declined',
      providerDeclineReason: cleanReason,
      providerRespondedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else if (action === 'delivered') {
    if (currentStage !== 'accepted') {
      throw new Error('Accept the job before marking it as Delivered.');
    }
    batch.update(reqRef, {
      providerStatus: 'delivered',
      providerDeliveredAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${request.id}`);
  }
}

export async function providerUpdateBusinessProfile(
  user: User,
  profile: ProviderProfile,
  payload: {
    businessName: string;
    phone: string;
    district: District;
    yearsExperience: number;
    description: string;
  }
): Promise<void> {
  const actorUid = requireActorUid();
  if (actorUid !== user.uid || actorUid !== profile.uid) {
    throw new Error('You can only update your own provider profile.');
  }
  if (profile.status !== 'approved') {
    throw new Error('Only approved providers can update business profile details.');
  }

  const businessName = sanitizeText(payload.businessName, 100);
  if (businessName.length < 2) {
    throw new Error('Business name must be at least 2 characters.');
  }
  const normalizedPhone = normalizeUgandaPhone(payload.phone);
  if (!safeArray(DISTRICTS).includes(payload.district)) {
    throw new Error('Please select a valid Ugandan district.');
  }
  const yearsExperience = Math.round(Number(payload.yearsExperience));
  if (!Number.isFinite(yearsExperience) || yearsExperience < 1 || yearsExperience > 60) {
    throw new Error('Years of experience must be between 1 and 60.');
  }
  const description = validateNoPortfolioContactLeak(
    sanitizeText(payload.description, 400),
    'Business summary'
  );
  if (description.length < 10) {
    throw new Error('Business summary must be at least 10 characters.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'providers', profile.uid), {
    businessName,
    district: payload.district,
    yearsExperience,
    description,
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'providerPrivate', profile.uid), {
    'contacts.phone': normalizedPhone,
    updatedAt: serverTimestamp(),
  });

  const userSnap = await getDoc(doc(db, 'users', user.uid));
  if (userSnap.exists()) {
    batch.update(doc(db, 'users', user.uid), {
      phone: normalizedPhone,
      district: payload.district,
      updatedAt: serverTimestamp(),
    });
  }

  appendAuditLogToBatch(
    batch,
    actorUid,
    'PROFILE_UPDATED',
    `providers/${profile.uid}`,
    'provider_business_and_contacts_updated'
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `providers/${profile.uid}`);
  }
}

// =========================================================================
// ADMIN ACTIONS (elizabethmbazira129@gmail.com ONLY)
// =========================================================================
export async function adminSubmitProposalForRequest(
  request: EventRequest,
  payload: { quoteAmount: number; proposalNote?: string }
): Promise<void> {
  const actorUid = requireActorUid();
  const quoteAmount = Math.round(Number(payload.quoteAmount));
  if (!Number.isFinite(quoteAmount) || quoteAmount < 50000 || quoteAmount > 500000000) {
    throw new Error('Enter a realistic quote between UGX 50,000 and UGX 500,000,000.');
  }
  if (request.status !== 'ASSIGNED' && request.status !== 'PROPOSED') {
    throw new Error('Quotes can only be issued for assigned requests before deposit lock.');
  }

  const depositAmount = Math.round(quoteAmount * 0.5);
  const proposalNote = sanitizeText(payload.proposalNote, 400);
  if (proposalNote.length > 0) {
    validateNoPortfolioContactLeak(proposalNote, 'Quote note');
  }

  const updateData: Record<string, unknown> = {
    status: 'PROPOSED',
    quoteAmount,
    depositAmount,
    updatedAt: serverTimestamp(),
  };
  if (proposalNote.length > 0) {
    updateData.proposalNote = proposalNote;
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'requests', request.id), updateData);
  appendAuditLogToBatch(
    batch,
    actorUid,
    'QUOTE_PROPOSED',
    `requests/${request.id}`,
    `quoteAmount=${quoteAmount}, depositAmount=${depositAmount}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${request.id}`);
  }
}

export async function adminRecordEscrowDeposit(
  request: EventRequest,
  payload: { method: PaymentMethod; accountRef: string }
): Promise<void> {
  const actorUid = requireActorUid();
  if (!safeArray(PAYMENT_METHODS).some((m) => m.id === payload.method)) {
    throw new Error('Unsupported payment method selected.');
  }
  const safeAccountRef = sanitizeAccountRef(
    payload.method,
    sanitizeText(payload.accountRef, 32)
  );
  if (request.status !== 'PROPOSED' || request.depositAmount < 25000) {
    throw new Error('A tailored quote must be proposed before recording the 50% escrow deposit.');
  }

  const paymentId = `PAY_${request.id}`;
  const amount = Math.round(request.depositAmount);
  const commission = Math.round(amount * PLATFORM_COMMISSION_RATE);
  const netAmount = Math.max(0, amount - commission);

  const batch = writeBatch(db);
  batch.set(doc(db, 'payments', paymentId), {
    id: paymentId,
    requestId: request.id,
    customerId: request.customerId,
    amount,
    method: payload.method,
    accountRef: safeAccountRef,
    status: 'held',
    commission,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  if (request.assignedProviderId) {
    batch.set(doc(db, 'providerPayouts', paymentId), {
      id: paymentId,
      requestId: request.id,
      trackerCode: request.trackerCode,
      catalog: request.catalog,
      providerId: request.assignedProviderId,
      grossAmount: amount,
      commission,
      netAmount,
      status: 'held',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  batch.update(doc(db, 'requests', request.id), {
    status: 'DEPOSIT_PAID',
    updatedAt: serverTimestamp(),
  });
  appendAuditLogToBatch(
    batch,
    actorUid,
    'ESCROW_DEPOSIT_PAID',
    `payments/${paymentId}`,
    `amount=${amount}, method=${payload.method}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payments/${paymentId}`);
  }
}

export async function adminUpdateRequestStatus(
  request: EventRequest,
  nextStatus: 'IN_PROGRESS' | 'COMPLETED'
): Promise<void> {
  const actorUid = requireActorUid();
  if (nextStatus === 'IN_PROGRESS' && request.status !== 'DEPOSIT_PAID') {
    throw new Error('50% escrow deposit must be recorded before starting prep.');
  }
  if (nextStatus === 'COMPLETED' && request.status !== 'IN_PROGRESS') {
    throw new Error('Job must be In Progress before marking completed.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'requests', request.id), {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });
  appendAuditLogToBatch(
    batch,
    actorUid,
    'JOB_STATUS_UPDATED',
    `requests/${request.id}`,
    `status=${nextStatus}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${request.id}`);
  }
}

export async function adminUpdateProviderStatus(
  provider: ProviderProfile,
  nextStatus: ProviderStatus
): Promise<void> {
  const actorUid = requireActorUid();
  const batch = writeBatch(db);

  const providerPatch: Record<string, unknown> = {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  };
  if (nextStatus === 'approved' && provider.status !== 'approved') {
    providerPatch.approvedAt = serverTimestamp();
  } else if (nextStatus === 'suspended') {
    providerPatch.approvedAt = null;
  }

  batch.update(doc(db, 'providers', provider.uid), providerPatch);

  const userSnap = await getDoc(doc(db, 'users', provider.uid));
  if (userSnap.exists()) {
    batch.update(doc(db, 'users', provider.uid), {
      accountType: 'provider',
      role: 'provider',
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  }

  appendAuditLogToBatch(
    batch,
    actorUid,
    'PROVIDER_STATUS_CHANGED',
    `providers/${provider.uid}`,
    `status=${nextStatus}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `providers/${provider.uid}`);
  }
}

export async function adminAssignJobToProvider(
  request: EventRequest,
  providerUid: string
): Promise<void> {
  const actorUid = requireActorUid();
  if (!providerUid) {
    throw new Error('Select an approved provider to assign.');
  }

  const batch = writeBatch(db);
  const nextStatus =
    request.status === 'REQUESTED' || request.status === 'ASSIGNED'
      ? 'ASSIGNED'
      : request.status;

  batch.update(doc(db, 'requests', request.id), {
    assignedProviderId: providerUid,
    status: nextStatus,
    contactSharedWithProvider: false,
    providerStatus: 'assigned',
    providerDeclineReason: deleteField(),
    providerRespondedAt: deleteField(),
    providerDeliveredAt: deleteField(),
    updatedAt: serverTimestamp(),
  });

  // Sync providerId on any existing escrow payout summary without exposing customer PII
  const payoutRef = doc(db, 'providerPayouts', `PAY_${request.id}`);
  const payoutSnap = await getDoc(payoutRef);
  if (payoutSnap.exists()) {
    batch.update(payoutRef, {
      providerId: providerUid,
      updatedAt: serverTimestamp(),
    });
  }

  // Grant assigned customer read access to this provider's portfolio
  batch.set(
    doc(db, 'portfolios', providerUid, 'viewerGrants', request.customerId),
    {
      customerId: request.customerId,
      providerId: providerUid,
      requestId: request.id,
      grantedAt: serverTimestamp(),
    }
  );

  if (request.contactSharedWithProvider) {
    batch.delete(doc(db, 'requests', request.id, 'shared', 'contact'));
  }

  appendAuditLogToBatch(
    batch,
    actorUid,
    'JOB_ASSIGNED',
    `requests/${request.id}`,
    `assignedProviderId=${providerUid}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${request.id}`);
  }
}

export async function adminSetContactSharing(
  request: EventRequest,
  share: boolean,
  privateContact?: RequestPrivateContact | null
): Promise<void> {
  const actorUid = requireActorUid();
  if (share && !request.assignedProviderId) {
    throw new Error('Assign an approved provider to this job before sharing customer contact details.');
  }

  const batch = writeBatch(db);
  if (share) {
    let contact = privateContact;
    if (!contact) {
      const snap = await getDoc(doc(db, 'requests', request.id, 'private', 'contact'));
      if (!snap.exists()) {
        throw new Error('Private customer contact record not found for this request.');
      }
      contact = mapPrivateContact(snap.data());
    }

    batch.update(doc(db, 'requests', request.id), {
      contactSharedWithProvider: true,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'requests', request.id, 'shared', 'contact'), {
      assignedProviderId: request.assignedProviderId,
      hostName: contact.hostName,
      hostPhone: contact.hostPhone,
      sharedAt: serverTimestamp(),
    });
    appendAuditLogToBatch(
      batch,
      actorUid,
      'CONTACT_SHARED',
      `requests/${request.id}/shared/contact`,
      `assignedProviderId=${request.assignedProviderId}`
    );
  } else {
    batch.update(doc(db, 'requests', request.id), {
      contactSharedWithProvider: false,
      updatedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'requests', request.id, 'shared', 'contact'));
    appendAuditLogToBatch(
      batch,
      actorUid,
      'CONTACT_REVOKED',
      `requests/${request.id}/shared/contact`,
      'shared=false'
    );
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `requests/${request.id}/shared/contact`);
  }
}

export async function adminReleaseEscrowPayout(payment: EscrowPayment): Promise<void> {
  const actorUid = requireActorUid();
  if (payment.status !== 'held') {
    throw new Error('Only funds currently held in escrow can be released.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'payments', payment.id), {
    status: 'released',
    updatedAt: serverTimestamp(),
  });

  const reqRef = doc(db, 'requests', payment.requestId);
  const payoutRef = doc(db, 'providerPayouts', payment.id);
  const [reqSnap, payoutSnap] = await Promise.all([getDoc(reqRef), getDoc(payoutRef)]);

  if (reqSnap.exists() && reqSnap.data().status !== 'COMPLETED') {
    batch.update(reqRef, {
      status: 'COMPLETED',
      updatedAt: serverTimestamp(),
    });
  }

  if (payoutSnap.exists()) {
    batch.update(payoutRef, {
      status: 'released',
      updatedAt: serverTimestamp(),
    });
  } else if (reqSnap.exists() && reqSnap.data().assignedProviderId) {
    const reqData = reqSnap.data();
    batch.set(payoutRef, {
      id: payment.id,
      requestId: payment.requestId,
      trackerCode: String(reqData.trackerCode || payment.requestId),
      catalog: (reqData.catalog as CatalogId) || 'food',
      providerId: String(reqData.assignedProviderId),
      grossAmount: payment.amount,
      commission: payment.commission,
      netAmount: Math.max(0, payment.amount - payment.commission),
      status: 'released',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  appendAuditLogToBatch(
    batch,
    actorUid,
    'ESCROW_RELEASED',
    `payments/${payment.id}`,
    `net=${payment.amount - payment.commission}, commission=${payment.commission}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payments/${payment.id}`);
  }
}

export async function adminDisputeOrRefundEscrow(
  payment: EscrowPayment,
  resolution: 'disputed' | 'refunded'
): Promise<void> {
  const actorUid = requireActorUid();
  if (payment.status === 'released') {
    throw new Error('Released payouts cannot be refunded or disputed.');
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'payments', payment.id), {
    status: resolution,
    updatedAt: serverTimestamp(),
  });

  const reqRef = doc(db, 'requests', payment.requestId);
  const payoutRef = doc(db, 'providerPayouts', payment.id);
  const [reqSnap, payoutSnap] = await Promise.all([getDoc(reqRef), getDoc(payoutRef)]);

  if (reqSnap.exists()) {
    batch.update(reqRef, {
      status: 'DISPUTED',
      updatedAt: serverTimestamp(),
    });
  }

  if (payoutSnap.exists()) {
    batch.update(payoutRef, {
      status: resolution,
      updatedAt: serverTimestamp(),
    });
  } else if (reqSnap.exists() && reqSnap.data().assignedProviderId) {
    const reqData = reqSnap.data();
    batch.set(payoutRef, {
      id: payment.id,
      requestId: payment.requestId,
      trackerCode: String(reqData.trackerCode || payment.requestId),
      catalog: (reqData.catalog as CatalogId) || 'food',
      providerId: String(reqData.assignedProviderId),
      grossAmount: payment.amount,
      commission: payment.commission,
      netAmount: Math.max(0, payment.amount - payment.commission),
      status: resolution,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  appendAuditLogToBatch(
    batch,
    actorUid,
    resolution === 'refunded' ? 'ESCROW_REFUNDED' : 'ESCROW_DISPUTED',
    `payments/${payment.id}`,
    `status=${resolution}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payments/${payment.id}`);
  }
}

export async function adminModerateReview(
  reviewId: string,
  moderationStatus: ReviewModerationStatus
): Promise<void> {
  const actorUid = requireActorUid();
  const batch = writeBatch(db);
  batch.update(doc(db, 'reviews', reviewId), {
    moderationStatus,
    updatedAt: serverTimestamp(),
  });
  appendAuditLogToBatch(
    batch,
    actorUid,
    'REVIEW_MODERATED',
    `reviews/${reviewId}`,
    `moderationStatus=${moderationStatus}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function adminDeleteReview(review: VerifiedReview): Promise<void> {
  const actorUid = requireActorUid();
  const batch = writeBatch(db);
  batch.delete(doc(db, 'reviews', review.id));
  appendAuditLogToBatch(
    batch,
    actorUid,
    'REVIEW_DELETED',
    `reviews/${review.id}`,
    `requestId=${review.requestId}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${review.id}`);
  }
}

export async function adminUploadCatalogPhoto(
  catalog: CatalogId,
  file: File,
  captionRaw?: string,
  onProgress?: (percent: number) => void
): Promise<CatalogGalleryPhoto> {
  const actorUid = requireActorUid();
  if (!safeArray(CATALOGS).some((c) => c.id === catalog)) {
    throw new Error('Select a valid event catalog.');
  }
  validateImageFileBeforeUpload(file, 'catalog gallery photo');

  const caption = sanitizeText(captionRaw || '', 160);
  const uploaded = await uploadImageToCloudinary(file, onProgress);

  const photoId = generateId('CATIMG');
  const batch = writeBatch(db);
  batch.set(doc(db, 'catalogPhotos', photoId), {
    id: photoId,
    catalog,
    imageUrl: uploaded.secure_url,
    public_id: uploaded.public_id,
    caption,
    uploadedBy: actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  appendAuditLogToBatch(
    batch,
    actorUid,
    'CATALOG_PHOTO_ADDED',
    `catalogPhotos/${photoId}`,
    `catalog=${catalog}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `catalogPhotos/${photoId}`);
  }

  const nowIso = new Date().toISOString();
  return {
    id: photoId,
    catalog,
    imageUrl: uploaded.secure_url,
    public_id: uploaded.public_id,
    caption,
    uploadedBy: actorUid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export async function adminReplaceCatalogPhoto(
  existingPhoto: CatalogGalleryPhoto,
  file: File,
  captionRaw?: string,
  onProgress?: (percent: number) => void
): Promise<CatalogGalleryPhoto> {
  const actorUid = requireActorUid();
  if (!safeArray(CATALOGS).some((c) => c.id === existingPhoto.catalog)) {
    throw new Error('Select a valid event catalog.');
  }
  validateImageFileBeforeUpload(file, 'catalog gallery photo');

  const caption =
    captionRaw !== undefined && captionRaw.trim().length > 0
      ? sanitizeText(captionRaw, 160)
      : existingPhoto.caption || '';

  const uploaded = await uploadImageToCloudinary(file, onProgress);

  const batch = writeBatch(db);
  batch.update(doc(db, 'catalogPhotos', existingPhoto.id), {
    imageUrl: uploaded.secure_url,
    public_id: uploaded.public_id,
    storagePath: deleteField(),
    caption,
    updatedAt: serverTimestamp(),
  });
  appendAuditLogToBatch(
    batch,
    actorUid,
    'CATALOG_PHOTO_ADDED',
    `catalogPhotos/${existingPhoto.id}`,
    `catalog=${existingPhoto.catalog};replaced=true`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `catalogPhotos/${existingPhoto.id}`);
  }

  return {
    ...existingPhoto,
    imageUrl: uploaded.secure_url,
    public_id: uploaded.public_id,
    storagePath: undefined,
    caption,
    updatedAt: new Date().toISOString(),
  };
}

export async function adminDeleteCatalogPhoto(photo: CatalogGalleryPhoto): Promise<void> {
  const actorUid = requireActorUid();
  const batch = writeBatch(db);
  batch.delete(doc(db, 'catalogPhotos', photo.id));
  appendAuditLogToBatch(
    batch,
    actorUid,
    'CATALOG_PHOTO_REMOVED',
    `catalogPhotos/${photo.id}`,
    `catalog=${photo.catalog}`
  );

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `catalogPhotos/${photo.id}`);
  }
}

export function computeMarketplaceSummary(
  requests: EventRequest[],
  providers: ProviderProfile[],
  payments: EscrowPayment[],
  reviews: VerifiedReview[]
): MarketplaceSummary {
  const safeReqs = safeArray<EventRequest>(requests);
  const safeProvs = safeArray<ProviderProfile>(providers);
  const safePays = safeArray<EscrowPayment>(payments);
  const safeRevs = safeArray<VerifiedReview>(reviews);

  const openRequestsCount = safeReqs.filter(
    (r) => r.status === 'REQUESTED' || r.status === 'ASSIGNED' || r.status === 'PROPOSED'
  ).length;
  const heldPayments = safePays.filter((p) => p.status === 'held');
  const releasedPayments = safePays.filter((p) => p.status === 'released');
  const publishedReviews = safeRevs.filter((r) => r.moderationStatus === 'approved');
  const ratingSum = publishedReviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0);

  return {
    openRequestsCount,
    activeEscrowCount: heldPayments.length,
    escrowHeldTotal: heldPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    releasedPayoutTotal: releasedPayments.reduce(
      (sum, p) => sum + Math.max(0, (Number(p.amount) || 0) - (Number(p.commission) || 0)),
      0
    ),
    commissionEarnedTotal: releasedPayments.reduce(
      (sum, p) => sum + (Number(p.commission) || 0),
      0
    ),
    approvedProvidersCount: safeProvs.filter((p) => p.status === 'approved').length,
    pendingProvidersCount: safeProvs.filter((p) => p.status === 'pending').length,
    publishedReviewsCount: publishedReviews.length,
    averageRating:
      publishedReviews.length > 0
        ? Number((ratingSum / publishedReviews.length).toFixed(1))
        : 5.0,
  };
}
