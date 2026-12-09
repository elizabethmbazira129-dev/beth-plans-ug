import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  setLogLevel,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import {
  deleteObject,
  getBytes,
  listAll,
  ref as storageRef,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { DISTRICTS } from './src/shared/types';

const PROJECT_ID = 'static-rig-n4cnq';
const ADMIN_EMAIL = 'elizabethmbazira129@gmail.com';
const ADMIN_UID = 'admin_elizabeth';
const ADMIN_CLAIM_UID = 'admin_claim_user';
const CUSTOMER_A = 'customer_a';
const CUSTOMER_B = 'customer_b';
const PROVIDER_PENDING = 'provider_pending';
const PROVIDER_APPROVED = 'provider_approved';
const PROVIDER_OTHER = 'provider_other';
const UGANDA_DISTRICTS = DISTRICTS;

function getFutureUgandaDateStr(daysAhead = 30): string {
  const ms = Date.now() + 3 * 60 * 60 * 1000 + daysAhead * 24 * 60 * 60 * 1000;
  return new Date(ms).toISOString().slice(0, 10);
}

let testEnv: RulesTestEnvironment;

function unauthDb(): Firestore {
  return testEnv.unauthenticatedContext().firestore() as unknown as Firestore;
}

function unverifiedSpoofDb(): Firestore {
  return testEnv
    .authenticatedContext('spoof_admin', {
      email: ADMIN_EMAIL,
      email_verified: false,
    })
    .firestore() as unknown as Firestore;
}

function customerADb(): Firestore {
  return testEnv
    .authenticatedContext(CUSTOMER_A, {
      email: 'alice@example.com',
      email_verified: true,
    })
    .firestore() as unknown as Firestore;
}

function customerBDb(): Firestore {
  return testEnv
    .authenticatedContext(CUSTOMER_B, {
      email: 'bob@example.com',
      email_verified: true,
    })
    .firestore() as unknown as Firestore;
}

function pendingProviderDb(): Firestore {
  return testEnv
    .authenticatedContext(PROVIDER_PENDING, {
      email: 'pending@vendor.ug',
      email_verified: true,
    })
    .firestore() as unknown as Firestore;
}

function approvedProviderDb(): Firestore {
  return testEnv
    .authenticatedContext(PROVIDER_APPROVED, {
      email: 'approved@vendor.ug',
      email_verified: true,
    })
    .firestore() as unknown as Firestore;
}

function adminEmailDb(): Firestore {
  return testEnv
    .authenticatedContext(ADMIN_UID, {
      email: ADMIN_EMAIL,
      email_verified: true,
    })
    .firestore() as unknown as Firestore;
}

function unauthStorage(): FirebaseStorage {
  return testEnv.unauthenticatedContext().storage() as unknown as FirebaseStorage;
}

function customerAStorage(): FirebaseStorage {
  return testEnv
    .authenticatedContext(CUSTOMER_A, {
      email: 'alice@example.com',
      email_verified: true,
    })
    .storage() as unknown as FirebaseStorage;
}

function approvedProviderStorage(): FirebaseStorage {
  return testEnv
    .authenticatedContext(PROVIDER_APPROVED, {
      email: 'approved@vendor.ug',
      email_verified: true,
    })
    .storage() as unknown as FirebaseStorage;
}

function otherProviderStorage(): FirebaseStorage {
  return testEnv
    .authenticatedContext(PROVIDER_OTHER, {
      email: 'other@vendor.ug',
      email_verified: true,
    })
    .storage() as unknown as FirebaseStorage;
}

function adminClaimDb(): Firestore {
  return testEnv
    .authenticatedContext(ADMIN_CLAIM_UID, {
      email: 'ops-claim@bethplansug.com',
      email_verified: true,
      admin: true,
    })
    .firestore() as unknown as Firestore;
}

function adminEmailStorage(): FirebaseStorage {
  return testEnv
    .authenticatedContext(ADMIN_UID, {
      email: ADMIN_EMAIL,
      email_verified: true,
    })
    .storage() as unknown as FirebaseStorage;
}

function makePortfolioStorageUrl(providerId: string, folder: 'logo' | 'work', fileName: string) {
  return `https://firebasestorage.googleapis.com/v0/b/static-rig-n4cnq.firebasestorage.app/o/portfolios%2F${providerId}%2F${folder}%2F${fileName}?alt=media`;
}

function makeCatalogPhotoStorageUrl(catalog: string, fileName: string) {
  return `https://firebasestorage.googleapis.com/v0/b/static-rig-n4cnq.firebasestorage.app/o/catalogGalleries%2F${catalog}%2F${fileName}?alt=media`;
}

function makeReviewStorageUrl(customerId: string, requestId: string, fileName: string) {
  return `https://firebasestorage.googleapis.com/v0/b/static-rig-n4cnq.firebasestorage.app/o/reviewPhotos%2F${customerId}%2F${requestId}%2F${fileName}?alt=media`;
}

function makeCloudinaryUrl(publicId: string) {
  return `https://res.cloudinary.com/demo/image/upload/v1700000000/${publicId}.jpg`;
}

function makeCatalogPhotoDoc(id: string, catalog = 'food', overrides: Record<string, unknown> = {}) {
  const now = Timestamp.now();
  return {
    id,
    catalog,
    imageUrl: makeCatalogPhotoStorageUrl(catalog, 'sample_1.jpg'),
    storagePath: `catalogGalleries/${catalog}/sample_1.jpg`,
    caption: 'Traditional Ugandan buffet service in Kampala.',
    uploadedBy: ADMIN_UID,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makePortfolioDoc(providerId: string, overrides: Record<string, unknown> = {}) {
  const now = Timestamp.now();
  return {
    uid: providerId,
    businessName: 'Kampala Royal Catering',
    logoUrl: makePortfolioStorageUrl(providerId, 'logo', 'logo.png'),
    bio: 'Award-winning Kampala wedding and Kwanjula buffet specialists with commercial kitchens.',
    catalog: 'food',
    districtsServed: ['Kampala', 'Wakiso'],
    yearsExperience: 7,
    eventsCompleted: 42,
    workPhotos: [
      makePortfolioStorageUrl(providerId, 'work', 'work_1.jpg'),
      makePortfolioStorageUrl(providerId, 'work', 'work_2.jpg'),
      makePortfolioStorageUrl(providerId, 'work', 'work_3.png'),
      makePortfolioStorageUrl(providerId, 'work', 'work_4.webp'),
      makePortfolioStorageUrl(providerId, 'work', 'work_5.jpg'),
    ],
    startingPriceUgx: 1500000,
    maxPriceUgx: 8500000,
    samplePackages: [
      {
        name: 'Gold 200-Guest Buffet',
        description: 'Full Ugandan ceremonial buffet, chafing dishes, and uniformed waitstaff.',
        startingUgx: 3500000,
      },
    ],
    registrationNumber: 'URSB-BN-2021-4821',
    licensingBody: 'URSB & KCCA Trading Licence',
    verified: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeRequestDoc(overrides: Record<string, unknown> = {}) {
  const now = Timestamp.now();
  return {
    id: 'REQ_A_1',
    trackerCode: 'TRK-A100',
    customerId: CUSTOMER_A,
    catalog: 'food',
    eventType: 'Wedding',
    brief: 'Buffet catering with traditional Ugandan dishes for 150 guests.',
    guestCount: 150,
    date: getFutureUgandaDateStr(30),
    district: 'Kampala',
    landmark: 'Kololo Ceremonial Grounds',
    status: 'REQUESTED',
    assignedProviderId: '',
    quoteAmount: 0,
    depositAmount: 0,
    contactSharedWithProvider: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makePaymentDoc(overrides: Record<string, unknown> = {}) {
  const now = Timestamp.now();
  return {
    id: 'PAY_REQ_A_1',
    requestId: 'REQ_A_1',
    customerId: CUSTOMER_A,
    amount: 2500000,
    method: 'MTN MoMo',
    accountRef: 'MOMO_0111',
    status: 'held',
    commission: 250000,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeProviderPayoutDoc(overrides: Record<string, unknown> = {}) {
  const now = Timestamp.now();
  return {
    id: 'PAY_REQ_A_1',
    requestId: 'REQ_A_ASSIGNED',
    trackerCode: 'TRK-A200',
    catalog: 'food',
    providerId: PROVIDER_APPROVED,
    grossAmount: 2500000,
    commission: 250000,
    netAmount: 2250000,
    status: 'held',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

async function seedBaselineFixtures() {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore;
    const now = Timestamp.now();

    await setDoc(doc(db, 'users', CUSTOMER_A), {
      uid: CUSTOMER_A,
      email: 'alice@example.com',
      name: 'Alice Host',
      phone: '+256772111222',
      district: 'Kampala',
      accountType: 'customer',
      role: 'customer',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'users', CUSTOMER_B), {
      uid: CUSTOMER_B,
      email: 'bob@example.com',
      name: 'Bob Host',
      phone: '+256755999888',
      district: 'Wakiso',
      accountType: 'customer',
      role: 'customer',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'users', PROVIDER_PENDING), {
      uid: PROVIDER_PENDING,
      email: 'pending@vendor.ug',
      name: 'Pending Catering',
      phone: '+256772000111',
      district: 'Wakiso',
      accountType: 'provider',
      role: 'provider',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'users', PROVIDER_APPROVED), {
      uid: PROVIDER_APPROVED,
      email: 'approved@vendor.ug',
      name: 'Approved Catering',
      phone: '+256772000222',
      district: 'Kampala',
      accountType: 'provider',
      role: 'provider',
      status: 'approved',
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'providers', PROVIDER_PENDING), {
      uid: PROVIDER_PENDING,
      businessName: 'Pending Events Ltd',
      catalog: 'decor',
      district: 'Wakiso',
      yearsExperience: 3,
      description: 'Event decor and stage setup team in Wakiso.',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'providerPrivate', PROVIDER_PENDING), {
      uid: PROVIDER_PENDING,
      contacts: {
        contactName: 'Pending Contact',
        phone: '+256772000111',
        email: 'pending@vendor.ug',
        altPhone: '',
      },
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'providers', PROVIDER_APPROVED), {
      uid: PROVIDER_APPROVED,
      businessName: 'Approved Catering Co',
      catalog: 'food',
      district: 'Kampala',
      yearsExperience: 8,
      description: 'Full-service Kampala wedding and corporate kitchen.',
      status: 'approved',
      approvedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'providerPrivate', PROVIDER_APPROVED), {
      uid: PROVIDER_APPROVED,
      contacts: {
        contactName: 'Approved Manager',
        phone: '+256772000222',
        email: 'approved@vendor.ug',
        altPhone: '+256701000222',
      },
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'providers', PROVIDER_OTHER), {
      uid: PROVIDER_OTHER,
      businessName: 'Other Sound Co',
      catalog: 'music',
      district: 'Entebbe',
      yearsExperience: 5,
      description: 'Live PA sound and DJ services across Entebbe.',
      status: 'approved',
      approvedAt: now,
      createdAt: now,
      updatedAt: now,
    });

    // Customer A's REQUESTED brief (editable by A)
    await setDoc(doc(db, 'requests', 'REQ_A_1'), makeRequestDoc());
    await setDoc(doc(db, 'requests', 'REQ_A_1', 'private', 'contact'), {
      customerId: CUSTOMER_A,
      hostName: 'Alice Host',
      hostPhone: '0772111222',
      updatedAt: now,
    });

    // Customer A's ASSIGNED + SHARED brief assigned to PROVIDER_APPROVED
    await setDoc(
      doc(db, 'requests', 'REQ_A_ASSIGNED'),
      makeRequestDoc({
        id: 'REQ_A_ASSIGNED',
        trackerCode: 'TRK-A200',
        status: 'PROPOSED',
        assignedProviderId: PROVIDER_APPROVED,
        quoteAmount: 5000000,
        depositAmount: 2500000,
        contactSharedWithProvider: true,
      })
    );
    await setDoc(doc(db, 'requests', 'REQ_A_ASSIGNED', 'private', 'contact'), {
      customerId: CUSTOMER_A,
      hostName: 'Alice Host',
      hostPhone: '0772111222',
      updatedAt: now,
    });
    await setDoc(doc(db, 'requests', 'REQ_A_ASSIGNED', 'shared', 'contact'), {
      assignedProviderId: PROVIDER_APPROVED,
      hostName: 'Alice Host',
      hostPhone: '0772111222',
      sharedAt: now,
    });

    // Customer A's ASSIGNED brief where contact is NOT shared
    await setDoc(
      doc(db, 'requests', 'REQ_A_UNSHARED'),
      makeRequestDoc({
        id: 'REQ_A_UNSHARED',
        trackerCode: 'TRK-A201',
        status: 'ASSIGNED',
        assignedProviderId: PROVIDER_APPROVED,
        quoteAmount: 0,
        depositAmount: 0,
        contactSharedWithProvider: false,
      })
    );
    await setDoc(doc(db, 'requests', 'REQ_A_UNSHARED', 'private', 'contact'), {
      customerId: CUSTOMER_A,
      hostName: 'Alice Host',
      hostPhone: '0772111222',
      updatedAt: now,
    });

    // Customer B's brief assigned to PROVIDER_OTHER (for IDOR & cross-provider checks)
    await setDoc(
      doc(db, 'requests', 'REQ_B_1'),
      makeRequestDoc({
        id: 'REQ_B_1',
        trackerCode: 'TRK-B100',
        customerId: CUSTOMER_B,
        status: 'DEPOSIT_PAID',
        assignedProviderId: PROVIDER_OTHER,
        quoteAmount: 4000000,
        depositAmount: 2000000,
        contactSharedWithProvider: true,
      })
    );
    await setDoc(doc(db, 'requests', 'REQ_B_1', 'private', 'contact'), {
      customerId: CUSTOMER_B,
      hostName: 'Bob Host',
      hostPhone: '0755999888',
      updatedAt: now,
    });
    await setDoc(doc(db, 'requests', 'REQ_B_1', 'shared', 'contact'), {
      assignedProviderId: PROVIDER_OTHER,
      hostName: 'Bob Host',
      hostPhone: '0755999888',
      sharedAt: now,
    });

    // Payments (Customer A and Customer B)
    await setDoc(
      doc(db, 'payments', 'PAY_REQ_A_1'),
      makePaymentDoc({ id: 'PAY_REQ_A_1', requestId: 'REQ_A_ASSIGNED', customerId: CUSTOMER_A })
    );
    await setDoc(
      doc(db, 'payments', 'PAY_REQ_B_1'),
      makePaymentDoc({
        id: 'PAY_REQ_B_1',
        requestId: 'REQ_B_1',
        customerId: CUSTOMER_B,
        amount: 2000000,
        commission: 200000,
      })
    );

    // Provider Payout Summaries (isolated from customer payment details)
    await setDoc(
      doc(db, 'providerPayouts', 'PAY_REQ_A_1'),
      makeProviderPayoutDoc({
        id: 'PAY_REQ_A_1',
        requestId: 'REQ_A_ASSIGNED',
        trackerCode: 'TRK-A200',
        catalog: 'food',
        providerId: PROVIDER_APPROVED,
      })
    );
    await setDoc(
      doc(db, 'providerPayouts', 'PAY_REQ_B_1'),
      makeProviderPayoutDoc({
        id: 'PAY_REQ_B_1',
        requestId: 'REQ_B_1',
        trackerCode: 'TRK-B100',
        catalog: 'food',
        providerId: PROVIDER_OTHER,
        grossAmount: 2000000,
        commission: 200000,
        netAmount: 1800000,
      })
    );

    // Customer A's COMPLETED booking (eligible for platform review creation)
    await setDoc(
      doc(db, 'requests', 'REQ_A_COMPLETED'),
      makeRequestDoc({
        id: 'REQ_A_COMPLETED',
        trackerCode: 'TRK-A999',
        status: 'COMPLETED',
        assignedProviderId: PROVIDER_APPROVED,
        quoteAmount: 6000000,
        depositAmount: 3000000,
        contactSharedWithProvider: true,
      })
    );

    // Portfolios & Admin Viewer Grants
    await setDoc(
      doc(db, 'portfolios', PROVIDER_APPROVED),
      makePortfolioDoc(PROVIDER_APPROVED, {
        verified: true,
        verifiedAt: now,
      })
    );
    await setDoc(
      doc(db, 'portfolios', PROVIDER_APPROVED, 'viewerGrants', CUSTOMER_A),
      {
        customerId: CUSTOMER_A,
        providerId: PROVIDER_APPROVED,
        requestId: 'REQ_A_ASSIGNED',
        grantedAt: now,
      }
    );

    // Customer A's second COMPLETED booking (unreviewed, eligible for customer photo review)
    await setDoc(
      doc(db, 'requests', 'REQ_A_COMPLETED_2'),
      makeRequestDoc({
        id: 'REQ_A_COMPLETED_2',
        trackerCode: 'TRK-A998',
        catalog: 'decor',
        status: 'COMPLETED',
        assignedProviderId: PROVIDER_APPROVED,
        quoteAmount: 3500000,
        depositAmount: 1750000,
        contactSharedWithProvider: true,
      })
    );

    // Customer B's COMPLETED booking (to test non-owner review denial)
    await setDoc(
      doc(db, 'requests', 'REQ_B_COMPLETED'),
      makeRequestDoc({
        id: 'REQ_B_COMPLETED',
        trackerCode: 'TRK-B999',
        customerId: CUSTOMER_B,
        catalog: 'music',
        status: 'COMPLETED',
        assignedProviderId: PROVIDER_OTHER,
        quoteAmount: 2500000,
        depositAmount: 1250000,
        contactSharedWithProvider: true,
      })
    );

    // Reviews
    await setDoc(doc(db, 'reviews', 'REV_PUB_1'), {
      id: 'REV_PUB_1',
      requestId: 'REQ_A_COMPLETED',
      customerId: CUSTOMER_A,
      providerId: PROVIDER_APPROVED,
      catalog: 'food',
      reviewerFirstName: 'Alice',
      rating: 5,
      comment: 'Punctual service and hot Ugandan buffet served to all guests.',
      photos: [makeReviewStorageUrl(CUSTOMER_A, 'REQ_A_COMPLETED', 'buffet.jpg')],
      photoPaths: [`reviewPhotos/${CUSTOMER_A}/REQ_A_COMPLETED/buffet.jpg`],
      moderationStatus: 'approved',
      createdAt: now,
      updatedAt: now,
    });
    await setDoc(doc(db, 'reviews', 'REV_FLAG_B'), {
      id: 'REV_FLAG_B',
      requestId: 'REQ_B_1',
      customerId: CUSTOMER_B,
      providerId: PROVIDER_OTHER,
      catalog: 'food',
      reviewerFirstName: 'Bob',
      rating: 2,
      comment: 'Pending draft review visible only to owner and Admin.',
      photos: [],
      photoPaths: [],
      moderationStatus: 'pending',
      createdAt: now,
      updatedAt: now,
    });

    // Catalog Gallery Seed Photo
    await setDoc(doc(db, 'catalogPhotos', 'CATIMG_SEED_1'), makeCatalogPhotoDoc('CATIMG_SEED_1', 'food'));

    // Audit Log
    await setDoc(doc(db, 'auditLogs', 'LOG_SEED_1'), {
      id: 'LOG_SEED_1',
      who: ADMIN_UID,
      action: 'JOB_ASSIGNED',
      targetPath: 'requests/REQ_A_ASSIGNED',
      details: 'assignedProviderId=provider_approved',
      when: now,
    });
  });
}

describe('Beth Plans UG Firestore & Storage Security Rules (Emulator Suite)', () => {
  beforeAll(async () => {
    setLogLevel('error');
    const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const storageRules = readFileSync(resolve(process.cwd(), 'storage.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
      },
      storage: {
        rules: storageRules,
      },
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.clearStorage();
    await seedBaselineFixtures();
  });

  // =========================================================================
  // 1. UNAUTHENTICATED & UNVERIFIED SPOOF DENIALS ON EVERY COLLECTION
  // =========================================================================
  describe('1. Unauthenticated & unverified access denied across all collections', () => {
    it('denies unauthenticated get, list, create, update, delete on every collection + arbitrary paths', async () => {
      const db = unauthDb();

      await assertFails(getDoc(doc(db, 'users', CUSTOMER_A)));
      await assertFails(getDocs(collection(db, 'users')));
      await assertFails(
        setDoc(doc(db, 'users', 'anon_user'), {
          uid: 'anon_user',
          email: 'anon@example.com',
          name: 'Anon',
          phone: '+256772000999',
          district: 'Kampala',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(updateDoc(doc(db, 'users', CUSTOMER_A), { name: 'Hacked' }));
      await assertFails(deleteDoc(doc(db, 'users', CUSTOMER_A)));

      await assertFails(getDoc(doc(db, 'providers', PROVIDER_APPROVED)));
      await assertFails(getDocs(collection(db, 'providers')));
      await assertFails(
        setDoc(doc(db, 'providers', 'anon_prov'), {
          uid: 'anon_prov',
          businessName: 'Anon Co',
          catalog: 'food',
          district: 'Kampala',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(updateDoc(doc(db, 'providers', PROVIDER_APPROVED), { district: 'Wakiso' }));
      await assertFails(deleteDoc(doc(db, 'providers', PROVIDER_APPROVED)));

      await assertFails(getDoc(doc(db, 'providerPrivate', PROVIDER_APPROVED)));
      await assertFails(getDocs(collection(db, 'providerPrivate')));
      await assertFails(
        setDoc(doc(db, 'providerPrivate', 'anon_prov'), {
          uid: 'anon_prov',
          contacts: { contactName: 'X', altPhone: '', experienceYears: 2, bio: 'Bio' },
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(db, 'providerPrivate', PROVIDER_APPROVED), { updatedAt: serverTimestamp() })
      );
      await assertFails(deleteDoc(doc(db, 'providerPrivate', PROVIDER_APPROVED)));

      await assertFails(getDoc(doc(db, 'requests', 'REQ_A_1')));
      await assertFails(getDocs(collection(db, 'requests')));
      await assertFails(setDoc(doc(db, 'requests', 'REQ_ANON'), makeRequestDoc({ id: 'REQ_ANON' })));
      await assertFails(updateDoc(doc(db, 'requests', 'REQ_A_1'), { brief: 'Edited' }));
      await assertFails(deleteDoc(doc(db, 'requests', 'REQ_A_1')));

      await assertFails(getDoc(doc(db, 'requests', 'REQ_A_1', 'private', 'contact')));
      await assertFails(getDocs(collection(db, 'requests', 'REQ_A_1', 'private')));
      await assertFails(
        setDoc(doc(db, 'requests', 'REQ_A_1', 'private', 'extra'), {
          customerId: CUSTOMER_A,
          hostName: 'Test',
          hostPhone: '0772111222',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(db, 'requests', 'REQ_A_1', 'private', 'contact'), { hostName: 'Hijacked' })
      );
      await assertFails(deleteDoc(doc(db, 'requests', 'REQ_A_1', 'private', 'contact')));

      await assertFails(getDoc(doc(db, 'requests', 'REQ_A_ASSIGNED', 'shared', 'contact')));
      await assertFails(getDocs(collection(db, 'requests', 'REQ_A_ASSIGNED', 'shared')));
      await assertFails(
        setDoc(doc(db, 'requests', 'REQ_A_ASSIGNED', 'shared', 'contact'), {
          assignedProviderId: PROVIDER_APPROVED,
          hostName: 'Alice',
          hostPhone: '0772111222',
          sharedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(db, 'requests', 'REQ_A_ASSIGNED', 'shared', 'contact'), { hostName: 'X' })
      );
      await assertFails(deleteDoc(doc(db, 'requests', 'REQ_A_ASSIGNED', 'shared', 'contact')));

      await assertFails(getDoc(doc(db, 'payments', 'PAY_REQ_A_1')));
      await assertFails(getDocs(collection(db, 'payments')));
      await assertFails(setDoc(doc(db, 'payments', 'PAY_NEW'), makePaymentDoc({ id: 'PAY_NEW' })));
      await assertFails(updateDoc(doc(db, 'payments', 'PAY_REQ_A_1'), { status: 'released' }));
      await assertFails(deleteDoc(doc(db, 'payments', 'PAY_REQ_A_1')));

      // Approved reviews are public; pending/rejected reviews and all review writes remain denied for unauthenticated users
      await assertSucceeds(getDoc(doc(db, 'reviews', 'REV_PUB_1')));
      await assertSucceeds(
        getDocs(query(collection(db, 'reviews'), where('moderationStatus', '==', 'approved')))
      );
      await assertFails(getDoc(doc(db, 'reviews', 'REV_FLAG_B')));
      await assertFails(getDocs(collection(db, 'reviews')));
      await assertFails(
        setDoc(doc(db, 'reviews', 'REQ_A_COMPLETED_2'), {
          id: 'REQ_A_COMPLETED_2',
          requestId: 'REQ_A_COMPLETED_2',
          customerId: CUSTOMER_A,
          providerId: PROVIDER_APPROVED,
          catalog: 'decor',
          reviewerFirstName: 'Anon',
          rating: 5,
          comment: 'Anonymous spam review comment',
          photos: [],
          moderationStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(updateDoc(doc(db, 'reviews', 'REV_PUB_1'), { moderationStatus: 'rejected' }));
      await assertFails(deleteDoc(doc(db, 'reviews', 'REV_PUB_1')));

      await assertFails(getDoc(doc(db, 'auditLogs', 'LOG_SEED_1')));
      await assertFails(getDocs(collection(db, 'auditLogs')));
      await assertFails(
        setDoc(doc(db, 'auditLogs', 'LOG_ANON'), {
          id: 'LOG_ANON',
          who: 'anon',
          action: 'USER_REGISTERED',
          targetPath: 'users/anon',
          details: 'test',
          when: serverTimestamp(),
        })
      );
      await assertFails(updateDoc(doc(db, 'auditLogs', 'LOG_SEED_1'), { details: 'tampered' }));
      await assertFails(deleteDoc(doc(db, 'auditLogs', 'LOG_SEED_1')));

      // Catalog gallery photos: public read allowed, unauthenticated writes strictly denied
      await assertFails(
        setDoc(doc(db, 'catalogPhotos', 'CATIMG_ANON'), makeCatalogPhotoDoc('CATIMG_ANON', 'food'))
      );
      await assertFails(updateDoc(doc(db, 'catalogPhotos', 'CATIMG_SEED_1'), { caption: 'Anon' }));
      await assertFails(deleteDoc(doc(db, 'catalogPhotos', 'CATIMG_SEED_1')));

      // Default-deny arbitrary collection path
      await assertFails(getDoc(doc(db, 'secrets', 'master')));
      await assertFails(setDoc(doc(db, 'secrets', 'master'), { leaked: true }));
    });

    it('denies unverified admin email spoof across admin collections', async () => {
      const db = unverifiedSpoofDb();
      await assertFails(getDocs(collection(db, 'users')));
      await assertFails(getDocs(collection(db, 'providers')));
      await assertFails(getDocs(collection(db, 'providerPrivate')));
      await assertFails(getDocs(collection(db, 'auditLogs')));
      await assertFails(
        updateDoc(doc(db, 'providers', PROVIDER_PENDING), {
          status: 'approved',
          updatedAt: serverTimestamp(),
        })
      );
    });
  });

  // =========================================================================
  // 2. CUSTOMER ATTEMPTING ADMIN ACTIONS IS DENIED
  // =========================================================================
  describe('2. Customer attempting admin actions is denied', () => {
    it('denies customer approving providers, reading providerPrivate, assigning jobs, sharing contact, issuing quotes, or moderating/releasing escrow', async () => {
      const db = customerADb();

      // Approve or suspend provider
      await assertFails(
        updateDoc(doc(db, 'providers', PROVIDER_PENDING), {
          status: 'approved',
          approvedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      // List all users or providers or providerPrivate or requests or payments or auditLogs
      await assertFails(getDocs(collection(db, 'users')));
      await assertFails(getDocs(collection(db, 'providers')));
      await assertFails(getDoc(doc(db, 'providers', PROVIDER_APPROVED)));
      await assertFails(getDoc(doc(db, 'providerPrivate', PROVIDER_APPROVED)));
      await assertFails(getDocs(collection(db, 'providerPrivate')));
      await assertFails(getDocs(collection(db, 'requests')));
      await assertFails(getDocs(collection(db, 'payments')));
      await assertFails(getDocs(collection(db, 'auditLogs')));

      // Assign job or set quote or flip contactSharedWithProvider on own request
      await assertFails(
        updateDoc(doc(db, 'requests', 'REQ_A_1'), {
          assignedProviderId: PROVIDER_APPROVED,
          status: 'ASSIGNED',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(db, 'requests', 'REQ_A_1'), {
          quoteAmount: 100000,
          depositAmount: 50000,
          status: 'PROPOSED',
          updatedAt: serverTimestamp(),
        })
      );

      // Create or release or refund escrow payment
      await assertFails(
        setDoc(doc(db, 'payments', 'PAY_REQ_A_NEW'), {
          id: 'PAY_REQ_A_NEW',
          requestId: 'REQ_A_1',
          customerId: CUSTOMER_A,
          amount: 100000,
          method: 'MTN MoMo',
          accountRef: 'MOMO_0111',
          status: 'held',
          commission: 10000,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(db, 'payments', 'PAY_REQ_A_1'), {
          status: 'released',
          updatedAt: serverTimestamp(),
        })
      );

      // Moderate reviews
      await assertFails(
        updateDoc(doc(db, 'reviews', 'REV_PUB_1'), {
          moderationStatus: 'rejected',
          updatedAt: serverTimestamp(),
        })
      );
    });
  });

  // =========================================================================
  // 3. IDOR — USER A CANNOT READ, UPDATE, OR DELETE USER B'S DATA
  // =========================================================================
  describe('3. IDOR protection across users, requests, private contact, and payments', () => {
    it('prevents Customer A from reading, listing, updating, or deleting Customer B records', async () => {
      const db = customerADb();

      // User profile IDOR
      await assertFails(getDoc(doc(db, 'users', CUSTOMER_B)));
      await assertFails(updateDoc(doc(db, 'users', CUSTOMER_B), { name: 'Pwned', updatedAt: serverTimestamp() }));
      await assertFails(deleteDoc(doc(db, 'users', CUSTOMER_B)));

      // Request IDOR (get, list by customerId=B, update, delete)
      await assertFails(getDoc(doc(db, 'requests', 'REQ_B_1')));
      await assertFails(getDocs(query(collection(db, 'requests'), where('customerId', '==', CUSTOMER_B))));
      await assertFails(updateDoc(doc(db, 'requests', 'REQ_B_1'), { brief: 'Tampered', updatedAt: serverTimestamp() }));
      await assertFails(deleteDoc(doc(db, 'requests', 'REQ_B_1')));

      // Request private PII IDOR
      await assertFails(getDoc(doc(db, 'requests', 'REQ_B_1', 'private', 'contact')));
      await assertFails(
        updateDoc(doc(db, 'requests', 'REQ_B_1', 'private', 'contact'), {
          hostPhone: '0700000000',
          updatedAt: serverTimestamp(),
        })
      );

      // Payment IDOR (get, list by customerId=B, update, delete)
      await assertFails(getDoc(doc(db, 'payments', 'PAY_REQ_B_1')));
      await assertFails(getDocs(query(collection(db, 'payments'), where('customerId', '==', CUSTOMER_B))));
      await assertFails(updateDoc(doc(db, 'payments', 'PAY_REQ_B_1'), { status: 'refunded', updatedAt: serverTimestamp() }));
      await assertFails(deleteDoc(doc(db, 'payments', 'PAY_REQ_B_1')));

      // Customer A CANNOT review Customer B's completed request (REQ_B_COMPLETED)
      await assertFails(
        setDoc(doc(db, 'reviews', 'REQ_B_COMPLETED'), {
          id: 'REQ_B_COMPLETED',
          requestId: 'REQ_B_COMPLETED',
          customerId: CUSTOMER_A,
          providerId: PROVIDER_OTHER,
          catalog: 'music',
          reviewerFirstName: 'Alice',
          rating: 1,
          comment: 'Fake review on Bob completed request',
          photos: [],
          photoPaths: [],
          moderationStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      // Portfolios collection isolation (cannot list all or read unassigned provider's viewerGrant)
      await assertFails(getDocs(collection(db, 'portfolios')));
      await assertFails(getDoc(doc(db, 'portfolios', PROVIDER_APPROVED, 'viewerGrants', CUSTOMER_B)));
    });
  });

  // =========================================================================
  // 4. MASS ASSIGNMENT & PRIVILEGE ESCALATION BLOCKED ON SIGNUP & UPDATES
  // =========================================================================
  describe('4. Mass assignment & client-supplied role/status escalation denied', () => {
    it('denies user signup containing role, status, approvedAt, or isAdmin', async () => {
      const uid = 'new_signup_user';
      const db = testEnv
        .authenticatedContext(uid, { email: 'new@example.com', email_verified: true })
        .firestore() as unknown as Firestore;

      await assertFails(
        setDoc(doc(db, 'users', uid), {
          uid,
          email: 'new@example.com',
          name: 'Escalator',
          phone: '+256772888111',
          district: 'Kampala',
          accountType: 'customer',
          role: 'admin',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      await assertFails(
        setDoc(doc(db, 'users', uid), {
          uid,
          email: 'new@example.com',
          name: 'Escalator',
          phone: '+256772888111',
          district: 'Kampala',
          accountType: 'provider',
          role: 'provider',
          status: 'approved',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      await assertFails(
        setDoc(doc(db, 'users', uid), {
          uid,
          email: 'new@example.com',
          name: 'Escalator',
          phone: '+256772888111',
          district: 'Kampala',
          accountType: 'customer',
          role: 'customer',
          status: 'active',
          isAdmin: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      // Mismatched customer + pending or provider + active or status: suspended
      await assertFails(
        setDoc(doc(db, 'users', uid), {
          uid,
          email: 'new@example.com',
          name: 'Escalator',
          phone: '+256772888111',
          district: 'Kampala',
          accountType: 'provider',
          role: 'provider',
          status: 'suspended',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        setDoc(doc(db, 'users', uid), {
          uid,
          email: 'new@example.com',
          name: 'Escalator',
          phone: '+256772888111',
          district: 'Kampala',
          accountType: 'customer',
          role: 'provider',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      // Creating another user's profile doc is denied (ownership)
      await assertFails(
        setDoc(doc(db, 'users', 'someone_else_uid'), {
          uid: 'someone_else_uid',
          email: 'new@example.com',
          name: 'Escalator',
          phone: '+256772888111',
          district: 'Kampala',
          accountType: 'customer',
          role: 'customer',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });

    it('denies profile update containing role, status, or email change', async () => {
      const db = customerADb();
      await assertFails(
        updateDoc(doc(db, 'users', CUSTOMER_A), {
          role: 'admin',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(db, 'users', CUSTOMER_A), {
          status: 'approved',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(db, 'users', CUSTOMER_A), {
          email: ADMIN_EMAIL,
          updatedAt: serverTimestamp(),
        })
      );
    });

    it('denies provider signup or update containing status: approved, suspended, or approvedAt', async () => {
      const uid = 'new_prov_escalate';
      const db = testEnv
        .authenticatedContext(uid, { email: 'prov@vendor.ug', email_verified: true })
        .firestore() as unknown as Firestore;

      const badBatch = writeBatch(db);
      badBatch.set(doc(db, 'users', uid), {
        uid,
        email: 'prov@vendor.ug',
        name: 'Prov Owner',
        phone: '+256772888999',
        district: 'Kampala',
        accountType: 'provider',
        role: 'provider',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      badBatch.set(doc(db, 'providers', uid), {
        uid,
        businessName: 'Fast Caterers',
        catalog: 'food',
        district: 'Kampala',
        yearsExperience: 4,
        description: 'Catering team in Kampala.',
        status: 'approved',
        approvedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      badBatch.set(doc(db, 'providerPrivate', uid), {
        uid,
        contacts: {
          contactName: 'Prov Owner',
          phone: '+256772888999',
          email: 'prov@vendor.ug',
          altPhone: '',
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await assertFails(badBatch.commit());

      // Pending provider attempting self-approval via update
      const pendingDb = pendingProviderDb();
      await assertFails(
        updateDoc(doc(pendingDb, 'providers', PROVIDER_PENDING), {
          status: 'approved',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(pendingDb, 'providers', PROVIDER_PENDING), {
          approvedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });
  });

  // =========================================================================
  // 4B. EMAIL/PASSWORD SIGNUP FLOW & VERIFICATION GATING
  // =========================================================================
  describe('4B. Email/Password registration flow, verified signup, Uganda +256 validation, and email_verified gating', () => {
    it('allows verified email/password user to complete valid customer signup and valid provider signup, while rejecting role admin or status approved', async () => {
      // Valid verified Customer signup (emailVerified: true)
      const custUid = 'verified_cust_signup';
      const custDb = testEnv
        .authenticatedContext(custUid, { email: 'VerifiedCust@Example.com', email_verified: true })
        .firestore() as unknown as Firestore;

      const custBatch = writeBatch(custDb);
      custBatch.set(doc(custDb, 'users', custUid), {
        uid: custUid,
        email: 'verifiedcust@example.com',
        name: 'Verified Host',
        phone: '+256772654321',
        district: 'Entebbe',
        accountType: 'customer',
        role: 'customer',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      custBatch.set(doc(custDb, 'auditLogs', 'LOG_VER_CUST_1'), {
        id: 'LOG_VER_CUST_1',
        who: custUid,
        action: 'USER_REGISTERED',
        targetPath: `users/${custUid}`,
        details: 'district=Entebbe',
        when: serverTimestamp(),
      });
      await assertSucceeds(custBatch.commit());

      // Valid verified Provider signup (users + providers + providerPrivate)
      const provUid = 'verified_prov_signup';
      const provDb = testEnv
        .authenticatedContext(provUid, { email: 'verifiedprov@vendor.ug', email_verified: true })
        .firestore() as unknown as Firestore;

      const provBatch = writeBatch(provDb);
      provBatch.set(doc(provDb, 'users', provUid), {
        uid: provUid,
        email: 'verifiedprov@vendor.ug',
        name: 'Sarah Baker',
        phone: '+256701654321',
        district: 'Wakiso',
        accountType: 'provider',
        role: 'provider',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      provBatch.set(doc(provDb, 'providers', provUid), {
        uid: provUid,
        businessName: 'Sarah Celebration Cakes',
        catalog: 'bakery',
        district: 'Wakiso',
        yearsExperience: 7,
        description: 'Custom multi-tier wedding and Kwanjula cakes across Wakiso.',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      provBatch.set(doc(provDb, 'providerPrivate', provUid), {
        uid: provUid,
        contacts: {
          contactName: 'Sarah Baker',
          phone: '+256701654321',
          email: 'verifiedprov@vendor.ug',
          altPhone: '',
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      provBatch.set(doc(provDb, 'auditLogs', 'LOG_VER_PROV_1'), {
        id: 'LOG_VER_PROV_1',
        who: provUid,
        action: 'PROVIDER_APPLIED',
        targetPath: `providers/${provUid}`,
        details: 'catalog=bakery, district=Wakiso',
        when: serverTimestamp(),
      });
      await assertSucceeds(provBatch.commit());

      // Signups trying to set role: admin or status: approved must fail
      const attackerUid = 'verified_attacker';
      const attackerDb = testEnv
        .authenticatedContext(attackerUid, { email: 'attacker@example.com', email_verified: true })
        .firestore() as unknown as Firestore;

      await assertFails(
        setDoc(doc(attackerDb, 'users', attackerUid), {
          uid: attackerUid,
          email: 'attacker@example.com',
          name: 'Bad Actor',
          phone: '+256772111000',
          district: 'Kampala',
          accountType: 'customer',
          role: 'admin',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        setDoc(doc(attackerDb, 'users', attackerUid), {
          uid: attackerUid,
          email: 'attacker@example.com',
          name: 'Bad Actor',
          phone: '+256772111000',
          district: 'Kampala',
          accountType: 'provider',
          role: 'provider',
          status: 'approved',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });

    it('allows pre-verification Customer signup with valid +256 phone while blocking reads/writes until verified', async () => {
      const uid = 'signup_email_cust';
      const unverifiedDb = testEnv
        .authenticatedContext(uid, { email: 'host@uganda.ug', email_verified: false })
        .firestore() as unknown as Firestore;

      // Invalid phone formats (non-+256, too short, invalid Uganda prefix) must be denied
      for (const badPhone of ['0772123456', '+15551234567', '+256111222333', '+25677212']) {
        await assertFails(
          setDoc(doc(unverifiedDb, 'users', uid), {
            uid,
            email: 'host@uganda.ug',
            name: 'New Host',
            phone: badPhone,
            district: 'Kampala',
            accountType: 'customer',
            role: 'customer',
            status: 'active',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }

      // Valid Email/Password signup before clicking verification link succeeds
      const signupBatch = writeBatch(unverifiedDb);
      signupBatch.set(doc(unverifiedDb, 'users', uid), {
        uid,
        email: 'host@uganda.ug',
        name: 'New Host',
        phone: '+256772123456',
        district: 'Kampala',
        accountType: 'customer',
        role: 'customer',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      signupBatch.set(doc(unverifiedDb, 'auditLogs', 'LOG_SIGNUP_CUST'), {
        id: 'LOG_SIGNUP_CUST',
        who: uid,
        action: 'USER_REGISTERED',
        targetPath: `users/${uid}`,
        details: 'district=Kampala',
        when: serverTimestamp(),
      });
      await assertSucceeds(signupBatch.commit());

      // Unverified user is STILL locked out of reading/updating own profile and creating briefs/auditLogs for other targets
      await assertFails(getDoc(doc(unverifiedDb, 'users', uid)));
      await assertFails(updateDoc(doc(unverifiedDb, 'users', uid), { name: 'Edited', updatedAt: serverTimestamp() }));
      await assertFails(getDocs(query(collection(unverifiedDb, 'requests'), where('customerId', '==', uid))));
      await assertFails(
        setDoc(doc(unverifiedDb, 'requests', 'REQ_UNVERIFIED'), makeRequestDoc({ id: 'REQ_UNVERIFIED', customerId: uid }))
      );
      await assertFails(
        setDoc(doc(unverifiedDb, 'auditLogs', 'LOG_UNVERIFIED_OTHER'), {
          id: 'LOG_UNVERIFIED_OTHER',
          who: uid,
          action: 'REQUEST_CREATED',
          targetPath: 'requests/REQ_UNVERIFIED',
          details: 'bypass',
          when: serverTimestamp(),
        })
      );

      // Once email_verified == true, customer can read own profile and submit a request
      const verifiedDb = testEnv
        .authenticatedContext(uid, { email: 'host@uganda.ug', email_verified: true })
        .firestore() as unknown as Firestore;
      await assertSucceeds(getDoc(doc(verifiedDb, 'users', uid)));
      const reqBatch = writeBatch(verifiedDb);
      reqBatch.set(
        doc(verifiedDb, 'requests', 'REQ_VERIFIED_HOST'),
        makeRequestDoc({
          id: 'REQ_VERIFIED_HOST',
          customerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      reqBatch.set(doc(verifiedDb, 'requests', 'REQ_VERIFIED_HOST', 'private', 'contact'), {
        customerId: uid,
        hostName: 'New Host',
        hostPhone: '+256772123456',
        updatedAt: serverTimestamp(),
      });
      await assertSucceeds(reqBatch.commit());
    });

    it('allows pre-verification Provider application without privileged fields and denies access until verified & Admin approved', async () => {
      const uid = 'signup_email_prov';
      const unverifiedProvDb = testEnv
        .authenticatedContext(uid, { email: 'chef@kampala.ug', email_verified: false })
        .firestore() as unknown as Firestore;

      // Attempting to supply status: approved or role: admin on unverified signup fails
      await assertFails(
        setDoc(doc(unverifiedProvDb, 'users', uid), {
          uid,
          email: 'chef@kampala.ug',
          name: 'Chef Moses',
          phone: '+256701333444',
          district: 'Kampala',
          accountType: 'provider',
          role: 'provider',
          status: 'approved',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      // Valid pre-verification provider signup batch succeeds
      const validBatch = writeBatch(unverifiedProvDb);
      validBatch.set(doc(unverifiedProvDb, 'users', uid), {
        uid,
        email: 'chef@kampala.ug',
        name: 'Chef Moses',
        phone: '+256701333444',
        district: 'Kampala',
        accountType: 'provider',
        role: 'provider',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      validBatch.set(doc(unverifiedProvDb, 'providers', uid), {
        uid,
        businessName: 'Kampala Royale Catering',
        catalog: 'food',
        district: 'Kampala',
        yearsExperience: 5,
        description: 'Traditional and modern Ugandan wedding catering.',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      validBatch.set(doc(unverifiedProvDb, 'providerPrivate', uid), {
        uid,
        contacts: {
          contactName: 'Chef Moses',
          phone: '+256701333444',
          email: 'chef@kampala.ug',
          altPhone: '',
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      validBatch.set(doc(unverifiedProvDb, 'auditLogs', 'LOG_SIGNUP_PROV'), {
        id: 'LOG_SIGNUP_PROV',
        who: uid,
        action: 'PROVIDER_APPLIED',
        targetPath: `providers/${uid}`,
        details: 'catalog=food, district=Kampala',
        when: serverTimestamp(),
      });
      await assertSucceeds(validBatch.commit());

      // Unverified provider cannot read even their own providers doc or requests
      await assertFails(getDoc(doc(unverifiedProvDb, 'providers', uid)));
      await assertFails(getDoc(doc(unverifiedProvDb, 'providerPrivate', uid)));
      await assertFails(getDocs(collection(unverifiedProvDb, 'requests')));

      // Verified pending provider can read own providers doc (status pending), cannot read providerPrivate or requests
      const verifiedPendingDb = testEnv
        .authenticatedContext(uid, { email: 'chef@kampala.ug', email_verified: true })
        .firestore() as unknown as Firestore;
      await assertSucceeds(getDoc(doc(verifiedPendingDb, 'providers', uid)));
      await assertFails(getDoc(doc(verifiedPendingDb, 'providerPrivate', uid)));
      await assertFails(getDocs(query(collection(verifiedPendingDb, 'requests'), where('assignedProviderId', '==', uid))));
    });
  });

  // =========================================================================
  // 5. POSITIVE TESTS PER ROLE & EXHAUSTIVE COLLECTION × ROLE × OP MATRIX
  // =========================================================================
  describe('5 & 6. Collection × Role × Operation Matrix (Positive & Negative)', () => {
    it('Collection: /users/{userId} across all roles and operations', async () => {
      // Customer positive signup + read + update(name); negative list/delete
      const newCustUid = 'cust_positive';
      const newCustDb = testEnv
        .authenticatedContext(newCustUid, { email: 'custpos@example.com', email_verified: true })
        .firestore() as unknown as Firestore;

      await assertSucceeds(
        setDoc(doc(newCustDb, 'users', newCustUid), {
          uid: newCustUid,
          email: 'custpos@example.com',
          name: 'Positive Customer',
          phone: '+256772555666',
          district: 'Kampala',
          accountType: 'customer',
          role: 'customer',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(getDoc(doc(newCustDb, 'users', newCustUid)));
      await assertSucceeds(
        updateDoc(doc(newCustDb, 'users', newCustUid), {
          name: 'Positive Customer Updated',
          phone: '+256701555666',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(newCustDb, 'users', newCustUid), {
          phone: '0701555666',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(getDocs(collection(newCustDb, 'users')));
      await assertFails(deleteDoc(doc(newCustDb, 'users', newCustUid)));

      // Approved & Pending Provider: get/update own user only, list/delete denied
      const pendDb = pendingProviderDb();
      await assertSucceeds(getDoc(doc(pendDb, 'users', PROVIDER_PENDING)));
      await assertSucceeds(
        updateDoc(doc(pendDb, 'users', PROVIDER_PENDING), {
          name: 'Renamed Pending',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(getDocs(collection(pendDb, 'users')));
      await assertFails(deleteDoc(doc(pendDb, 'users', PROVIDER_PENDING)));

      const appDb = approvedProviderDb();
      await assertSucceeds(getDoc(doc(appDb, 'users', PROVIDER_APPROVED)));
      await assertSucceeds(
        updateDoc(doc(appDb, 'users', PROVIDER_APPROVED), {
          name: 'Approved Lead Chef',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(getDoc(doc(appDb, 'users', CUSTOMER_A)));
      await assertFails(getDocs(collection(appDb, 'users')));
      await assertFails(
        setDoc(doc(appDb, 'users', 'other_uid_by_prov'), {
          uid: 'other_uid_by_prov',
          email: 'other@example.com',
          name: 'Other',
          phone: '+256772555777',
          district: 'Kampala',
          accountType: 'customer',
          role: 'customer',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(deleteDoc(doc(appDb, 'users', PROVIDER_APPROVED)));

      // Admin (both email & custom claim): get, list, create, update, delete
      const adm = adminEmailDb();
      const admClaim = adminClaimDb();
      await assertSucceeds(getDoc(doc(adm, 'users', CUSTOMER_A)));
      await assertSucceeds(getDocs(collection(admClaim, 'users')));
      await assertSucceeds(
        setDoc(doc(adm, 'users', 'admin_created_u'), {
          uid: 'admin_created_u',
          email: 'created@example.com',
          name: 'Admin Created',
          phone: '+256772555888',
          district: 'Entebbe',
          accountType: 'customer',
          role: 'customer',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(
        updateDoc(doc(adm, 'users', 'admin_created_u'), {
          status: 'suspended',
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(deleteDoc(doc(adm, 'users', 'admin_created_u')));
    });

    it('Collection: /providers/{providerId} and /providerPrivate/{providerId} across all roles and operations', async () => {
      // Atomic new provider onboarding succeeds with forced pending status and no approvedAt
      const newProvUid = 'prov_positive';
      const newProvDb = testEnv
        .authenticatedContext(newProvUid, { email: 'provpos@vendor.ug', email_verified: true })
        .firestore() as unknown as Firestore;

      // Reject onboarding if 'phone' is stored on /providers/{uid} or if description contains contact leak
      const phoneLeakProvUid = 'prov_phone_rejected';
      const phoneLeakProvDb = testEnv
        .authenticatedContext(phoneLeakProvUid, { email: 'leakprov@vendor.ug', email_verified: true })
        .firestore() as unknown as Firestore;
      const badPhoneFieldBatch = writeBatch(phoneLeakProvDb);
      badPhoneFieldBatch.set(doc(phoneLeakProvDb, 'users', phoneLeakProvUid), {
        uid: phoneLeakProvUid,
        email: 'leakprov@vendor.ug',
        name: 'Leak Chef',
        phone: '+256772444666',
        district: 'Kampala',
        accountType: 'provider',
        role: 'provider',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      badPhoneFieldBatch.set(doc(phoneLeakProvDb, 'providers', phoneLeakProvUid), {
        uid: phoneLeakProvUid,
        businessName: 'Bad Field Kitchen',
        catalog: 'food',
        district: 'Kampala',
        phone: '+256772444666',
        yearsExperience: 5,
        description: 'Clean catering description without contact details.',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      badPhoneFieldBatch.set(doc(phoneLeakProvDb, 'providerPrivate', phoneLeakProvUid), {
        uid: phoneLeakProvUid,
        contacts: {
          contactName: 'Leak Chef',
          phone: '+256772444666',
          email: 'leakprov@vendor.ug',
          altPhone: '',
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await assertFails(badPhoneFieldBatch.commit());

      const badDescBatch = writeBatch(phoneLeakProvDb);
      badDescBatch.set(doc(phoneLeakProvDb, 'users', phoneLeakProvUid), {
        uid: phoneLeakProvUid,
        email: 'leakprov@vendor.ug',
        name: 'Leak Chef',
        phone: '+256772444666',
        district: 'Kampala',
        accountType: 'provider',
        role: 'provider',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      badDescBatch.set(doc(phoneLeakProvDb, 'providers', phoneLeakProvUid), {
        uid: phoneLeakProvUid,
        businessName: 'Leak Desc Kitchen',
        catalog: 'food',
        district: 'Kampala',
        yearsExperience: 5,
        description: 'Contact us directly on WhatsApp +256772444666 for quotes.',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      badDescBatch.set(doc(phoneLeakProvDb, 'providerPrivate', phoneLeakProvUid), {
        uid: phoneLeakProvUid,
        contacts: {
          contactName: 'Leak Chef',
          phone: '+256772444666',
          email: 'leakprov@vendor.ug',
          altPhone: '',
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await assertFails(badDescBatch.commit());

      const onbBatch = writeBatch(newProvDb);
      onbBatch.set(doc(newProvDb, 'users', newProvUid), {
        uid: newProvUid,
        email: 'provpos@vendor.ug',
        name: 'Grace Chef',
        phone: '+256772444555',
        district: 'Kampala',
        accountType: 'provider',
        role: 'provider',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onbBatch.set(doc(newProvDb, 'providers', newProvUid), {
        uid: newProvUid,
        businessName: 'Grace Kitchen UG',
        catalog: 'food',
        district: 'Kampala',
        yearsExperience: 6,
        description: 'Traditional and continental wedding banquets in Kampala.',
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onbBatch.set(doc(newProvDb, 'providerPrivate', newProvUid), {
        uid: newProvUid,
        contacts: {
          contactName: 'Grace Chef',
          phone: '+256772444555',
          email: 'provpos@vendor.ug',
          altPhone: '+256701444555',
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await assertSucceeds(onbBatch.commit());

      // Provider reads own /providers doc, updates non-privileged fields, cannot add 'phone' or leak contacts in description
      await assertSucceeds(getDoc(doc(newProvDb, 'providers', newProvUid)));
      await assertSucceeds(
        updateDoc(doc(newProvDb, 'providers', newProvUid), {
          yearsExperience: 7,
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(newProvDb, 'providers', newProvUid), {
          phone: '+256772999000',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(newProvDb, 'providers', newProvUid), {
          description: 'Email grace@vendor.ug for direct catering booking.',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(getDocs(collection(newProvDb, 'providers')));
      await assertFails(deleteDoc(doc(newProvDb, 'providers', newProvUid)));

      // providerPrivate: get/list/delete/post-signup-create Admin-only; verified owner CAN update ONLY contacts + updatedAt
      await assertFails(getDoc(doc(newProvDb, 'providerPrivate', newProvUid)));
      await assertFails(getDocs(collection(newProvDb, 'providerPrivate')));
      await assertSucceeds(
        updateDoc(doc(newProvDb, 'providerPrivate', newProvUid), {
          contacts: {
            contactName: 'Grace Chef',
            phone: '+256772999000',
            email: 'provpos@vendor.ug',
            altPhone: '+256701444555',
          },
          updatedAt: serverTimestamp(),
        })
      );
      // Owner cannot touch uid/createdAt or update another provider's providerPrivate
      await assertFails(
        updateDoc(doc(newProvDb, 'providerPrivate', newProvUid), {
          uid: PROVIDER_APPROVED,
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(newProvDb, 'providerPrivate', PROVIDER_APPROVED), {
          'contacts.phone': '+256772999000',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(deleteDoc(doc(newProvDb, 'providerPrivate', newProvUid)));

      // Approved provider reads own /providers doc, updates allowed fields + own providerPrivate.contacts, cannot read others or providerPrivate
      const appDb = approvedProviderDb();
      await assertSucceeds(getDoc(doc(appDb, 'providers', PROVIDER_APPROVED)));
      await assertSucceeds(
        updateDoc(doc(appDb, 'providers', PROVIDER_APPROVED), {
          district: 'Wakiso',
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(
        updateDoc(doc(appDb, 'providerPrivate', PROVIDER_APPROVED), {
          'contacts.phone': '+256772111999',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(getDocs(collection(appDb, 'providers')));
      await assertFails(getDoc(doc(appDb, 'providers', PROVIDER_OTHER)));
      await assertFails(deleteDoc(doc(appDb, 'providers', PROVIDER_APPROVED)));
      await assertFails(getDoc(doc(appDb, 'providerPrivate', PROVIDER_APPROVED)));
      await assertFails(getDocs(collection(appDb, 'providerPrivate')));
      await assertFails(
        setDoc(doc(appDb, 'providerPrivate', PROVIDER_OTHER), {
          uid: PROVIDER_OTHER,
          contacts: { contactName: 'Hacked', phone: '+256772000333', email: 'x@y.com', altPhone: '' },
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(appDb, 'providerPrivate', PROVIDER_OTHER), { updatedAt: serverTimestamp() })
      );
      await assertFails(deleteDoc(doc(appDb, 'providerPrivate', PROVIDER_APPROVED)));

      // Customer denied all operations (get, list, create, update, delete) on providers & providerPrivate
      const custDb = customerADb();
      await assertFails(getDoc(doc(custDb, 'providers', PROVIDER_APPROVED)));
      await assertFails(getDocs(collection(custDb, 'providers')));
      await assertFails(
        setDoc(doc(custDb, 'providers', CUSTOMER_A), {
          uid: CUSTOMER_A,
          businessName: 'Unauthorized Biz',
          catalog: 'food',
          district: 'Kampala',
          yearsExperience: 2,
          description: 'Unauthorized provider creation attempt.',
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(custDb, 'providers', PROVIDER_APPROVED), {
          district: 'Jinja',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(deleteDoc(doc(custDb, 'providers', PROVIDER_APPROVED)));
      await assertFails(getDoc(doc(custDb, 'providerPrivate', PROVIDER_APPROVED)));
      await assertFails(getDocs(collection(custDb, 'providerPrivate')));
      await assertFails(
        setDoc(doc(custDb, 'providerPrivate', CUSTOMER_A), {
          uid: CUSTOMER_A,
          contacts: { contactName: 'Alice', phone: '+256772111222', email: 'alice@example.com', altPhone: '' },
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(custDb, 'providerPrivate', PROVIDER_APPROVED), { updatedAt: serverTimestamp() })
      );
      await assertFails(deleteDoc(doc(custDb, 'providerPrivate', PROVIDER_APPROVED)));

      // Admin full CRUD on providers & providerPrivate
      const adm = adminEmailDb();
      await assertSucceeds(getDocs(collection(adm, 'providers')));
      await assertSucceeds(getDoc(doc(adm, 'providerPrivate', newProvUid)));
      await assertSucceeds(getDocs(collection(adm, 'providerPrivate')));
      await assertSucceeds(
        updateDoc(doc(adm, 'providers', newProvUid), {
          status: 'approved',
          approvedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(
        updateDoc(doc(adm, 'providerPrivate', newProvUid), {
          contacts: {
            contactName: 'Grace Chef',
            phone: '+256772444555',
            email: 'provpos@vendor.ug',
            altPhone: '+256701444555',
          },
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(deleteDoc(doc(adm, 'providerPrivate', newProvUid)));
      await assertSucceeds(deleteDoc(doc(adm, 'providers', newProvUid)));
    });

    it('Collection: /requests/{requestId} + /private + /shared across all roles and operations', async () => {
      const custDb = customerADb();
      const pendDb = pendingProviderDb();
      const appDb = approvedProviderDb();
      const adm = adminEmailDb();

      // Customer positive create (batched with private/contact)
      const reqBatch = writeBatch(custDb);
      reqBatch.set(doc(custDb, 'requests', 'REQ_A_NEW'), {
        id: 'REQ_A_NEW',
        trackerCode: 'TRK-ANEW1',
        customerId: CUSTOMER_A,
        catalog: 'decor',
        eventType: 'Kwanjula',
        brief: 'Emerald green & gold stage Kac setup with fresh florals.',
        guestCount: 200,
        date: getFutureUgandaDateStr(45),
        district: 'Wakiso',
        landmark: 'Kira Town Stage',
        status: 'REQUESTED',
        assignedProviderId: '',
        quoteAmount: 0,
        depositAmount: 0,
        contactSharedWithProvider: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      reqBatch.set(doc(custDb, 'requests', 'REQ_A_NEW', 'private', 'contact'), {
        customerId: CUSTOMER_A,
        hostName: 'Alice Host',
        hostPhone: '0772111222',
        updatedAt: serverTimestamp(),
      });
      await assertSucceeds(reqBatch.commit());

      // Customer positive read (get & scoped list), allowed brief update while REQUESTED, private contact read/update; delete denied
      await assertSucceeds(getDoc(doc(custDb, 'requests', 'REQ_A_NEW')));
      await assertSucceeds(getDocs(query(collection(custDb, 'requests'), where('customerId', '==', CUSTOMER_A))));
      await assertSucceeds(
        updateDoc(doc(custDb, 'requests', 'REQ_A_NEW'), {
          guestCount: 220,
          brief: 'Updated brief: 220 guests with warm stage lighting.',
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(getDoc(doc(custDb, 'requests', 'REQ_A_NEW', 'private', 'contact')));
      await assertSucceeds(
        updateDoc(doc(custDb, 'requests', 'REQ_A_NEW', 'private', 'contact'), {
          hostPhone: '0772333444',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(deleteDoc(doc(custDb, 'requests', 'REQ_A_NEW')));
      await assertFails(getDoc(doc(custDb, 'requests', 'REQ_A_ASSIGNED', 'shared', 'contact')));

      // Pending provider denied reading/listing/creating/updating/deleting ANY request
      await assertFails(getDoc(doc(pendDb, 'requests', 'REQ_A_1')));
      await assertFails(
        getDocs(query(collection(pendDb, 'requests'), where('assignedProviderId', '==', PROVIDER_PENDING)))
      );
      await assertFails(setDoc(doc(pendDb, 'requests', 'REQ_P_NEW'), makeRequestDoc({ id: 'REQ_P_NEW', customerId: PROVIDER_PENDING })));
      await assertFails(updateDoc(doc(pendDb, 'requests', 'REQ_A_1'), { brief: 'Hack', updatedAt: serverTimestamp() }));
      await assertFails(deleteDoc(doc(pendDb, 'requests', 'REQ_A_1')));

      // Approved provider:
      // - CAN get & list requests assigned to them
      // - CANNOT get unassigned/other-provider requests
      // - CANNOT create, alter admin fields (status/quote/share), or delete requests
      // - CAN accept -> delivered or decline (with clean reason) ONLY their own active assigned requests
      // - CAN read shared/contact ONLY when contactSharedWithProvider == true
      // - CANNOT read private/contact or unshared shared/contact
      await assertSucceeds(getDoc(doc(appDb, 'requests', 'REQ_A_ASSIGNED')));
      await assertSucceeds(
        getDocs(query(collection(appDb, 'requests'), where('assignedProviderId', '==', PROVIDER_APPROVED)))
      );
      await assertFails(getDoc(doc(appDb, 'requests', 'REQ_A_1')));
      await assertFails(getDoc(doc(appDb, 'requests', 'REQ_B_1')));
      await assertFails(
        setDoc(doc(appDb, 'requests', 'REQ_PROV_CREATE'), makeRequestDoc({ id: 'REQ_PROV_CREATE', customerId: PROVIDER_APPROVED }))
      );
      await assertFails(
        updateDoc(doc(appDb, 'requests', 'REQ_A_ASSIGNED'), {
          status: 'IN_PROGRESS',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(appDb, 'requests', 'REQ_A_ASSIGNED'), {
          quoteAmount: 9000000,
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(appDb, 'requests', 'REQ_A_ASSIGNED'), {
          contactSharedWithProvider: false,
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(deleteDoc(doc(appDb, 'requests', 'REQ_A_ASSIGNED')));

      // Negative job-stage checks before valid transitions
      await assertFails(
        updateDoc(doc(appDb, 'requests', 'REQ_A_UNSHARED'), {
          providerStatus: 'delivered',
          providerDeliveredAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(appDb, 'requests', 'REQ_A_ASSIGNED'), {
          providerStatus: 'declined',
          providerDeclineReason: 'No',
          providerRespondedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(appDb, 'requests', 'REQ_A_ASSIGNED'), {
          providerStatus: 'declined',
          providerDeclineReason: 'Reach me on +256772111222 instead.',
          providerRespondedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(appDb, 'requests', 'REQ_A_COMPLETED'), {
          providerStatus: 'accepted',
          providerRespondedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(appDb, 'requests', 'REQ_B_1'), {
          providerStatus: 'accepted',
          providerRespondedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      // Valid job-stage transitions: assigned -> accepted -> delivered, and assigned -> declined
      await assertSucceeds(
        updateDoc(doc(appDb, 'requests', 'REQ_A_UNSHARED'), {
          providerStatus: 'accepted',
          providerRespondedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(
        updateDoc(doc(appDb, 'requests', 'REQ_A_UNSHARED'), {
          providerStatus: 'delivered',
          providerDeliveredAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(
        updateDoc(doc(appDb, 'requests', 'REQ_A_ASSIGNED'), {
          providerStatus: 'declined',
          providerDeclineReason: 'Already booked for another ceremony in Kampala on that date.',
          providerRespondedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      await assertSucceeds(getDoc(doc(appDb, 'requests', 'REQ_A_ASSIGNED', 'shared', 'contact')));
      await assertFails(getDoc(doc(appDb, 'requests', 'REQ_A_UNSHARED', 'shared', 'contact')));
      await assertFails(getDoc(doc(appDb, 'requests', 'REQ_B_1', 'shared', 'contact')));
      await assertFails(getDoc(doc(appDb, 'requests', 'REQ_A_ASSIGNED', 'private', 'contact')));

      // Admin full control: read all, assign, quote, share/revoke contact, delete
      await assertSucceeds(getDocs(collection(adm, 'requests')));
      await assertSucceeds(getDoc(doc(adm, 'requests', 'REQ_A_NEW', 'private', 'contact')));
      await assertSucceeds(
        updateDoc(doc(adm, 'requests', 'REQ_A_NEW'), {
          assignedProviderId: PROVIDER_APPROVED,
          status: 'PROPOSED',
          quoteAmount: 3000000,
          depositAmount: 1500000,
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(deleteDoc(doc(adm, 'requests', 'REQ_A_NEW', 'private', 'contact')));
      await assertSucceeds(deleteDoc(doc(adm, 'requests', 'REQ_A_NEW')));
    });

    it('Requests validation: districts dropdown, guestCount >= 1, real/future dates (exempting admin & provider), contact leaks, and forbidden customer create fields', async () => {
      const custDb = customerADb();
      const appDb = approvedProviderDb();
      const adm = adminEmailDb();

      // 1. Every Uganda district dropdown value (all 137 districts across 4 regions) succeeds on customer create; invalid district rejected
      for (let i = 0; i < UGANDA_DISTRICTS.length; i += 40) {
        const chunk = UGANDA_DISTRICTS.slice(i, i + 40);
        const batch = writeBatch(custDb);
        for (const dist of chunk) {
          const safeDistKey = dist.replace(/[^A-Za-z0-9]+/g, '_').toUpperCase();
          const reqId = `REQ_DIST_${safeDistKey}`;
          batch.set(
            doc(custDb, 'requests', reqId),
            makeRequestDoc({
              id: reqId,
              district: dist,
              guestCount: 1, // minimum 1 allowed
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
          batch.set(doc(custDb, 'requests', reqId, 'private', 'contact'), {
            customerId: CUSTOMER_A,
            hostName: 'Alice Host',
            hostPhone: '0772111222',
            updatedAt: serverTimestamp(),
          });
        }
        await assertSucceeds(batch.commit());
      }

      {
        const badDistBatch = writeBatch(custDb);
        badDistBatch.set(
          doc(custDb, 'requests', 'REQ_BAD_DIST'),
          makeRequestDoc({
            id: 'REQ_BAD_DIST',
            district: 'Nairobi',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        badDistBatch.set(doc(custDb, 'requests', 'REQ_BAD_DIST', 'private', 'contact'), {
          customerId: CUSTOMER_A,
          hostName: 'Alice Host',
          hostPhone: '0772111222',
          updatedAt: serverTimestamp(),
        });
        await assertFails(badDistBatch.commit());
      }

      // 2. guestCount: 0 rejected on create and update
      {
        const zeroGuestsBatch = writeBatch(custDb);
        zeroGuestsBatch.set(
          doc(custDb, 'requests', 'REQ_ZERO_GUESTS'),
          makeRequestDoc({
            id: 'REQ_ZERO_GUESTS',
            guestCount: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        zeroGuestsBatch.set(doc(custDb, 'requests', 'REQ_ZERO_GUESTS', 'private', 'contact'), {
          customerId: CUSTOMER_A,
          hostName: 'Alice Host',
          hostPhone: '0772111222',
          updatedAt: serverTimestamp(),
        });
        await assertFails(zeroGuestsBatch.commit());
      }
      await assertFails(
        updateDoc(doc(custDb, 'requests', 'REQ_A_1'), {
          guestCount: 0,
          updatedAt: serverTimestamp(),
        })
      );

      // 3. Invalid calendar dates & past date rejected for customer create/edit; leap-year real future date allowed
      for (const badDate of ['2026-02-30', '2025-02-29', '2026-13-01', '2024-05-10']) {
        const badDateBatch = writeBatch(custDb);
        badDateBatch.set(
          doc(custDb, 'requests', `REQ_DATE_${badDate}`),
          makeRequestDoc({
            id: `REQ_DATE_${badDate}`,
            date: badDate,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        badDateBatch.set(doc(custDb, 'requests', `REQ_DATE_${badDate}`, 'private', 'contact'), {
          customerId: CUSTOMER_A,
          hostName: 'Alice Host',
          hostPhone: '0772111222',
          updatedAt: serverTimestamp(),
        });
        await assertFails(badDateBatch.commit());

        await assertFails(
          updateDoc(doc(custDb, 'requests', 'REQ_A_1'), {
            date: badDate,
            updatedAt: serverTimestamp(),
          })
        );
      }

      {
        const leapBatch = writeBatch(custDb);
        leapBatch.set(
          doc(custDb, 'requests', 'REQ_LEAP_2028'),
          makeRequestDoc({
            id: 'REQ_LEAP_2028',
            date: '2028-02-29',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        leapBatch.set(doc(custDb, 'requests', 'REQ_LEAP_2028', 'private', 'contact'), {
          customerId: CUSTOMER_A,
          hostName: 'Alice Host',
          hostPhone: '0772111222',
          updatedAt: serverTimestamp(),
        });
        await assertSucceeds(leapBatch.commit());
      }

      // Past real calendar dates CAN be updated by Admin and assigned Provider (completed / historical event)
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const rawDb = ctx.firestore() as unknown as Firestore;
        await setDoc(
          doc(rawDb, 'requests', 'REQ_PAST_EVENT'),
          makeRequestDoc({
            id: 'REQ_PAST_EVENT',
            trackerCode: 'TRK-PAST1',
            date: '2024-05-10',
            status: 'DEPOSIT_PAID',
            assignedProviderId: PROVIDER_APPROVED,
            providerStatus: 'accepted',
            quoteAmount: 2000000,
            depositAmount: 1000000,
          })
        );
      });
      await assertSucceeds(
        updateDoc(doc(appDb, 'requests', 'REQ_PAST_EVENT'), {
          providerStatus: 'delivered',
          providerDeliveredAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(
        updateDoc(doc(adm, 'requests', 'REQ_PAST_EVENT'), {
          status: 'COMPLETED',
          updatedAt: serverTimestamp(),
        })
      );

      // 4. Contact leaks rejected in brief, landmark, and proposalNote
      await assertFails(
        updateDoc(doc(custDb, 'requests', 'REQ_A_1'), {
          brief: 'Call +256772111222 before arrival.',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(custDb, 'requests', 'REQ_A_1'), {
          landmark: 'Near Kololo WhatsApp +256701222333',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(adm, 'requests', 'REQ_A_ASSIGNED'), {
          proposalNote: 'Email ops@vendor.ug directly for changes.',
          updatedAt: serverTimestamp(),
        })
      );

      // 5. Customer request creation rejects providerStatus, providerDeclineReason, providerRespondedAt, providerDeliveredAt, proposalNote
      for (const extraField of [
        { providerStatus: 'assigned' },
        { providerDeclineReason: 'Pre-filled decline reason text' },
        { providerRespondedAt: serverTimestamp() },
        { providerDeliveredAt: serverTimestamp() },
        { proposalNote: 'Pre-filled proposal note' },
      ] as Record<string, unknown>[]) {
        const forbiddenBatch = writeBatch(custDb);
        forbiddenBatch.set(
          doc(custDb, 'requests', 'REQ_FORBIDDEN_CREATE_FIELD'),
          makeRequestDoc({
            id: 'REQ_FORBIDDEN_CREATE_FIELD',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            ...extraField,
          })
        );
        forbiddenBatch.set(doc(custDb, 'requests', 'REQ_FORBIDDEN_CREATE_FIELD', 'private', 'contact'), {
          customerId: CUSTOMER_A,
          hostName: 'Alice Host',
          hostPhone: '0772111222',
          updatedAt: serverTimestamp(),
        });
        await assertFails(forbiddenBatch.commit());
      }
    });

    it('Collection: /payments/{paymentId} across all roles and operations (Admin-only write)', async () => {
      const custDb = customerADb();
      const pendDb = pendingProviderDb();
      const appDb = approvedProviderDb();
      const adm = adminEmailDb();

      // Customer: can read & list ONLY own payments; denied create, update, delete
      await assertSucceeds(getDoc(doc(custDb, 'payments', 'PAY_REQ_A_1')));
      await assertSucceeds(getDocs(query(collection(custDb, 'payments'), where('customerId', '==', CUSTOMER_A))));
      await assertFails(setDoc(doc(custDb, 'payments', 'PAY_NEW_C'), makePaymentDoc({ id: 'PAY_NEW_C' })));
      await assertFails(updateDoc(doc(custDb, 'payments', 'PAY_REQ_A_1'), { status: 'released', updatedAt: serverTimestamp() }));
      await assertFails(deleteDoc(doc(custDb, 'payments', 'PAY_REQ_A_1')));

      // Providers (pending & approved): denied get, list, create, update, delete
      for (const provDb of [pendDb, appDb]) {
        await assertFails(getDoc(doc(provDb, 'payments', 'PAY_REQ_A_1')));
        await assertFails(getDocs(collection(provDb, 'payments')));
        await assertFails(setDoc(doc(provDb, 'payments', 'PAY_NEW_P'), makePaymentDoc({ id: 'PAY_NEW_P' })));
        await assertFails(updateDoc(doc(provDb, 'payments', 'PAY_REQ_A_1'), { status: 'released', updatedAt: serverTimestamp() }));
        await assertFails(deleteDoc(doc(provDb, 'payments', 'PAY_REQ_A_1')));
      }

      // Admin (email & claim): full get, list, create, update, delete
      await assertSucceeds(getDoc(doc(adm, 'payments', 'PAY_REQ_A_1')));
      await assertSucceeds(getDocs(collection(adm, 'payments')));
      await assertSucceeds(
        setDoc(doc(adm, 'payments', 'PAY_REQ_A_1_NEW'), {
          id: 'PAY_REQ_A_1_NEW',
          requestId: 'REQ_A_1',
          customerId: CUSTOMER_A,
          amount: 1200000,
          method: 'Airtel Money',
          accountRef: 'AIRTEL_0333',
          status: 'held',
          commission: 120000,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(
        setDoc(doc(adm, 'payments', 'PAY_REQ_A_LAST4'), {
          id: 'PAY_REQ_A_LAST4',
          requestId: 'REQ_A_1',
          customerId: CUSTOMER_A,
          amount: 1200000,
          method: 'Visa / Mastercard',
          accountRef: '4242',
          status: 'held',
          commission: 120000,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      // Reject 16-digit PAN, raw phone, CVV/EXP, spaces/asterisks in accountRef
      for (const badAccountRef of [
        '4111111111111111',
        'CARD_4111111111111111',
        '0772123456',
        'CVV123',
        'EXP0928',
        '0772 *** 333',
      ]) {
        await assertFails(
          setDoc(doc(adm, 'payments', 'PAY_REQ_BAD_REF'), {
            id: 'PAY_REQ_BAD_REF',
            requestId: 'REQ_A_1',
            customerId: CUSTOMER_A,
            amount: 1200000,
            method: 'Visa / Mastercard',
            accountRef: badAccountRef,
            status: 'held',
            commission: 120000,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
      await assertSucceeds(
        updateDoc(doc(adm, 'payments', 'PAY_REQ_A_1_NEW'), {
          status: 'released',
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(deleteDoc(doc(adm, 'payments', 'PAY_REQ_A_1_NEW')));
      await assertSucceeds(deleteDoc(doc(adm, 'payments', 'PAY_REQ_A_LAST4')));
    });

    it('Collection: /providerPayouts/{payoutId} across all roles and operations (Provider-Scoped Escrow View, Zero Customer PII, Admin-Only Write)', async () => {
      const anonDb = unauthDb();
      const custDb = customerADb();
      const pendDb = pendingProviderDb();
      const appDb = approvedProviderDb();
      const adm = adminEmailDb();

      // Unauthenticated, customers, and pending providers are denied get, list, create, update, and delete
      for (const db of [anonDb, custDb, pendDb]) {
        await assertFails(getDoc(doc(db, 'providerPayouts', 'PAY_REQ_A_1')));
        await assertFails(getDocs(collection(db, 'providerPayouts')));
        await assertFails(
          setDoc(
            doc(db, 'providerPayouts', 'PAY_NONADMIN'),
            makeProviderPayoutDoc({
              id: 'PAY_NONADMIN',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          )
        );
        await assertFails(
          updateDoc(doc(db, 'providerPayouts', 'PAY_REQ_A_1'), {
            status: 'released',
            updatedAt: serverTimestamp(),
          })
        );
        await assertFails(deleteDoc(doc(db, 'providerPayouts', 'PAY_REQ_A_1')));
      }

      // Approved provider: CAN read/list ONLY own payouts; denied other providers, unscoped list, writes, and /payments
      await assertSucceeds(getDoc(doc(appDb, 'providerPayouts', 'PAY_REQ_A_1')));
      await assertSucceeds(
        getDocs(query(collection(appDb, 'providerPayouts'), where('providerId', '==', PROVIDER_APPROVED)))
      );
      await assertFails(getDoc(doc(appDb, 'providerPayouts', 'PAY_REQ_B_1')));
      await assertFails(getDocs(collection(appDb, 'providerPayouts')));
      await assertFails(
        setDoc(
          doc(appDb, 'providerPayouts', 'PAY_PROV_FORGE'),
          makeProviderPayoutDoc({
            id: 'PAY_PROV_FORGE',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      await assertFails(
        updateDoc(doc(appDb, 'providerPayouts', 'PAY_REQ_A_1'), {
          status: 'released',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(deleteDoc(doc(appDb, 'providerPayouts', 'PAY_REQ_A_1')));
      await assertFails(getDoc(doc(appDb, 'payments', 'PAY_REQ_A_1')));

      // Admin: full CRUD + validation check (bad netAmount math rejected)
      await assertSucceeds(getDoc(doc(adm, 'providerPayouts', 'PAY_REQ_A_1')));
      await assertSucceeds(getDocs(collection(adm, 'providerPayouts')));
      await assertFails(
        setDoc(
          doc(adm, 'providerPayouts', 'PAY_BAD_MATH'),
          makeProviderPayoutDoc({
            id: 'PAY_BAD_MATH',
            netAmount: 9999999,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      await assertSucceeds(
        setDoc(
          doc(adm, 'providerPayouts', 'PAY_REQ_A_NEW'),
          makeProviderPayoutDoc({
            id: 'PAY_REQ_A_NEW',
            grossAmount: 1000000,
            commission: 100000,
            netAmount: 900000,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      await assertSucceeds(
        updateDoc(doc(adm, 'providerPayouts', 'PAY_REQ_A_NEW'), {
          status: 'released',
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(deleteDoc(doc(adm, 'providerPayouts', 'PAY_REQ_A_NEW')));
    });

    it('Collection: /reviews/{reviewId} across all roles and operations (1:1 Owner-Created on Completed, Pending Start, Public Approved Read, Admin Moderate/Delete)', async () => {
      const anonDb = unauthDb();
      const custDb = customerADb();
      const custBDb = customerBDb();
      const pendDb = pendingProviderDb();
      const appDb = approvedProviderDb();
      const adm = adminEmailDb();

      // 1. Public / Customer / Provider reads: ONLY 'approved' reviews are public; owner can read own pending; other's pending denied
      await assertSucceeds(getDoc(doc(anonDb, 'reviews', 'REV_PUB_1')));
      await assertSucceeds(
        getDocs(query(collection(anonDb, 'reviews'), where('moderationStatus', '==', 'approved')))
      );
      await assertFails(getDoc(doc(anonDb, 'reviews', 'REV_FLAG_B')));
      await assertFails(getDoc(doc(custDb, 'reviews', 'REV_FLAG_B')));
      await assertSucceeds(getDoc(doc(custBDb, 'reviews', 'REV_FLAG_B')));
      await assertSucceeds(
        getDocs(query(collection(custBDb, 'reviews'), where('customerId', '==', CUSTOMER_B)))
      );
      await assertFails(updateDoc(doc(custDb, 'reviews', 'REV_PUB_1'), { rating: 1, updatedAt: serverTimestamp() }));
      await assertFails(deleteDoc(doc(custDb, 'reviews', 'REV_PUB_1')));

      // 2. Providers (pending & approved): can read approved reviews, CANNOT create, update, or delete reviews
      for (const provDb of [pendDb, appDb]) {
        await assertSucceeds(getDoc(doc(provDb, 'reviews', 'REV_PUB_1')));
        await assertSucceeds(
          getDocs(query(collection(provDb, 'reviews'), where('moderationStatus', '==', 'approved')))
        );
        await assertFails(
          setDoc(doc(provDb, 'reviews', 'REQ_A_COMPLETED_2'), {
            id: 'REQ_A_COMPLETED_2',
            requestId: 'REQ_A_COMPLETED_2',
            customerId: CUSTOMER_A,
            providerId: PROVIDER_APPROVED,
            catalog: 'decor',
            reviewerFirstName: 'Provider',
            rating: 5,
            comment: 'Self-promoting fake provider review.',
            photos: [],
            photoPaths: [],
            moderationStatus: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        await assertFails(updateDoc(doc(provDb, 'reviews', 'REV_PUB_1'), { moderationStatus: 'rejected', updatedAt: serverTimestamp() }));
        await assertFails(deleteDoc(doc(provDb, 'reviews', 'REV_PUB_1')));
      }

      // 3. Customer A review creation validation checks:
      // - Must be COMPLETED request (REQ_A_1 is REQUESTED -> DENIED)
      await assertFails(
        setDoc(doc(custDb, 'reviews', 'REQ_A_1'), {
          id: 'REQ_A_1',
          requestId: 'REQ_A_1',
          customerId: CUSTOMER_A,
          providerId: '',
          catalog: 'food',
          reviewerFirstName: 'Alice',
          rating: 5,
          comment: 'Trying to review an uncompleted request.',
          photos: [],
          photoPaths: [],
          moderationStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      // - Cannot start as 'approved' (client moderation bypass -> DENIED)
      await assertFails(
        setDoc(doc(custDb, 'reviews', 'REQ_A_COMPLETED_2'), {
          id: 'REQ_A_COMPLETED_2',
          requestId: 'REQ_A_COMPLETED_2',
          customerId: CUSTOMER_A,
          providerId: PROVIDER_APPROVED,
          catalog: 'decor',
          reviewerFirstName: 'Alice',
          rating: 5,
          comment: 'Self-approving review bypassing admin moderation.',
          photos: [],
          photoPaths: [],
          moderationStatus: 'approved',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      // - Contact leak in comment or reviewerFirstName -> DENIED
      await assertFails(
        setDoc(doc(custDb, 'reviews', 'REQ_A_COMPLETED_2'), {
          id: 'REQ_A_COMPLETED_2',
          requestId: 'REQ_A_COMPLETED_2',
          customerId: CUSTOMER_A,
          providerId: PROVIDER_APPROVED,
          catalog: 'decor',
          reviewerFirstName: 'Alice',
          rating: 5,
          comment: 'Great decor! Call +256772111222 or email alice@example.com.',
          photos: [],
          photoPaths: [],
          moderationStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      // - Doc ID must equal requestId (prevents multiple reviews per request -> DENIED)
      await assertFails(
        setDoc(doc(custDb, 'reviews', 'REV_DUPLICATE_ID'), {
          id: 'REV_DUPLICATE_ID',
          requestId: 'REQ_A_COMPLETED_2',
          customerId: CUSTOMER_A,
          providerId: PROVIDER_APPROVED,
          catalog: 'decor',
          reviewerFirstName: 'Alice',
          rating: 5,
          comment: 'Attempting duplicate doc ID on completed request.',
          photos: [],
          photoPaths: [],
          moderationStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      // - Using another customer's reviewPhotos URL -> DENIED
      await assertFails(
        setDoc(doc(custDb, 'reviews', 'REQ_A_COMPLETED_2'), {
          id: 'REQ_A_COMPLETED_2',
          requestId: 'REQ_A_COMPLETED_2',
          customerId: CUSTOMER_A,
          providerId: PROVIDER_APPROVED,
          catalog: 'decor',
          reviewerFirstName: 'Alice',
          rating: 5,
          comment: 'Decor stage setup looked incredible for our reception.',
          photos: [makeReviewStorageUrl(CUSTOMER_B, 'REQ_A_COMPLETED_2', 'stolen.jpg')],
          photoPaths: [`reviewPhotos/${CUSTOMER_B}/REQ_A_COMPLETED_2/stolen.jpg`],
          moderationStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      // 4. Positive: Customer A submits 1 valid Cloudinary photo review on COMPLETED request REQ_A_COMPLETED_2 (starts 'pending')
      await assertSucceeds(
        setDoc(doc(custDb, 'reviews', 'REQ_A_COMPLETED_2'), {
          id: 'REQ_A_COMPLETED_2',
          requestId: 'REQ_A_COMPLETED_2',
          customerId: CUSTOMER_A,
          providerId: PROVIDER_APPROVED,
          catalog: 'decor',
          reviewerFirstName: 'Alice',
          rating: 5,
          comment: 'Stunning floral stage and warm lighting setup right on time.',
          photos: [
            makeCloudinaryUrl('reviews/stage_1'),
            makeCloudinaryUrl('reviews/stage_2'),
          ],
          photoPaths: [
            'reviews/stage_1',
            'reviews/stage_2',
          ],
          moderationStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      // Customer A can read own pending review, CANNOT read Customer B's pending review, CANNOT edit own review
      await assertSucceeds(getDoc(doc(custDb, 'reviews', 'REQ_A_COMPLETED_2')));
      await assertFails(getDoc(doc(anonDb, 'reviews', 'REQ_A_COMPLETED_2')));
      await assertFails(
        updateDoc(doc(custDb, 'reviews', 'REQ_A_COMPLETED_2'), {
          comment: 'Customer trying to edit after submission',
          updatedAt: serverTimestamp(),
        })
      );
      // Submitting a second review for REQ_A_COMPLETED_2 fails (update rule requires Admin; duplicate doc ID fails)
      await assertFails(
        setDoc(doc(custDb, 'reviews', 'REQ_A_COMPLETED_2'), {
          id: 'REQ_A_COMPLETED_2',
          requestId: 'REQ_A_COMPLETED_2',
          customerId: CUSTOMER_A,
          providerId: PROVIDER_APPROVED,
          catalog: 'decor',
          reviewerFirstName: 'Alice',
          rating: 4,
          comment: 'Trying to overwrite existing review on same completed request.',
          photos: [],
          photoPaths: [],
          moderationStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );

      // 5. Admin: CANNOT create reviews directly (request-owner only), CAN read all, approve, reject, and delete
      await assertFails(
        setDoc(doc(adm, 'reviews', 'REQ_B_COMPLETED'), {
          id: 'REQ_B_COMPLETED',
          requestId: 'REQ_B_COMPLETED',
          customerId: CUSTOMER_B,
          providerId: PROVIDER_OTHER,
          catalog: 'music',
          reviewerFirstName: 'Admin',
          rating: 5,
          comment: 'Admin cannot create customer reviews directly.',
          photos: [],
          photoPaths: [],
          moderationStatus: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(getDoc(doc(adm, 'reviews', 'REV_FLAG_B')));
      await assertSucceeds(getDocs(collection(adm, 'reviews')));
      await assertSucceeds(
        updateDoc(doc(adm, 'reviews', 'REQ_A_COMPLETED_2'), {
          moderationStatus: 'approved',
          updatedAt: serverTimestamp(),
        })
      );
      // Now that it is approved, unauthenticated public visitors CAN read it!
      await assertSucceeds(getDoc(doc(anonDb, 'reviews', 'REQ_A_COMPLETED_2')));
      await assertSucceeds(
        updateDoc(doc(adm, 'reviews', 'REV_FLAG_B'), {
          moderationStatus: 'rejected',
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(deleteDoc(doc(adm, 'reviews', 'REQ_A_COMPLETED_2')));
    });

    it('Firebase Storage: /reviewPhotos/{customerId}/{requestId}/{file} enforces owner upload, JPG/PNG/WEBP, 5 MB max, and Admin cleanup', async () => {
      const anonSt = unauthStorage();
      const custASt = customerAStorage();
      const admSt = adminEmailStorage();

      const validJpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      const validWebp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00]);
      const oversizedPayload = new Uint8Array(5 * 1024 * 1024 + 1);

      const ownPhotoRef = storageRef(
        custASt,
        `reviewPhotos/${CUSTOMER_A}/REQ_A_COMPLETED_2/stage_1.jpg`
      );
      const ownWebpRef = storageRef(
        custASt,
        `reviewPhotos/${CUSTOMER_A}/REQ_A_COMPLETED_2/stage_2.webp`
      );

      // Owner uploads valid JPG & WEBP <= 5 MB
      await assertSucceeds(uploadBytes(ownPhotoRef, validJpg, { contentType: 'image/jpeg' }));
      await assertSucceeds(uploadBytes(ownWebpRef, validWebp, { contentType: 'image/webp' }));
      await assertSucceeds(
        listAll(storageRef(custASt, `reviewPhotos/${CUSTOMER_A}/REQ_A_COMPLETED_2`))
      );

      // Invalid MIME, size > 5 MB, and another customer's folder are DENIED
      await assertFails(
        uploadBytes(
          storageRef(custASt, `reviewPhotos/${CUSTOMER_A}/REQ_A_COMPLETED_2/too_big.jpg`),
          oversizedPayload,
          { contentType: 'image/jpeg' }
        )
      );
      await assertFails(
        uploadBytes(
          storageRef(custASt, `reviewPhotos/${CUSTOMER_A}/REQ_A_COMPLETED_2/doc.pdf`),
          validJpg,
          { contentType: 'application/pdf' }
        )
      );
      await assertFails(
        uploadBytes(
          storageRef(custASt, `reviewPhotos/${CUSTOMER_B}/REQ_B_COMPLETED/intrusion.jpg`),
          validJpg,
          { contentType: 'image/jpeg' }
        )
      );

      // Public visitor can read exact photo URL object (for approved review images), CANNOT list, upload, or delete
      await assertSucceeds(
        getBytes(
          storageRef(anonSt, `reviewPhotos/${CUSTOMER_A}/REQ_A_COMPLETED_2/stage_1.jpg`)
        )
      );
      await assertFails(
        listAll(storageRef(anonSt, `reviewPhotos/${CUSTOMER_A}/REQ_A_COMPLETED_2`))
      );
      await assertFails(
        uploadBytes(
          storageRef(anonSt, `reviewPhotos/${CUSTOMER_A}/REQ_A_COMPLETED_2/anon.jpg`),
          validJpg,
          { contentType: 'image/jpeg' }
        )
      );
      await assertFails(
        deleteObject(
          storageRef(anonSt, `reviewPhotos/${CUSTOMER_A}/REQ_A_COMPLETED_2/stage_1.jpg`)
        )
      );

      // Admin can inspect and delete review photos during moderation
      await assertSucceeds(
        deleteObject(
          storageRef(admSt, `reviewPhotos/${CUSTOMER_A}/REQ_A_COMPLETED_2/stage_1.jpg`)
        )
      );
      await assertSucceeds(deleteObject(ownWebpRef));
    });

    it('Collection: /auditLogs/{logId} enforces non-admin action whitelist + targetPath ownership and restricts privileged actions to Admin', async () => {
      const custDb = customerADb();
      const pendDb = pendingProviderDb();
      const appDb = approvedProviderDb();
      const adm = adminEmailDb();

      // 1. All non-admins: denied get, list, update, delete, and impersonating another user's uid
      for (const [roleUid, db] of [
        [CUSTOMER_A, custDb],
        [PROVIDER_PENDING, pendDb],
        [PROVIDER_APPROVED, appDb],
      ] as const) {
        await assertFails(getDoc(doc(db, 'auditLogs', 'LOG_SEED_1')));
        await assertFails(getDocs(collection(db, 'auditLogs')));
        await assertFails(
          setDoc(doc(db, 'auditLogs', `LOG_IMPERSONATE_${roleUid}`), {
            id: `LOG_IMPERSONATE_${roleUid}`,
            who: ADMIN_UID,
            action: 'JOB_ASSIGNED',
            targetPath: 'requests/REQ_A_1',
            details: 'spoofed actor',
            when: serverTimestamp(),
          })
        );
        await assertFails(updateDoc(doc(db, 'auditLogs', 'LOG_SEED_1'), { details: 'tamper' }));
        await assertFails(deleteDoc(doc(db, 'auditLogs', 'LOG_SEED_1')));
      }

      // 2. Non-admin allowed actions SUCCEED ONLY when targetPath points to something they own
      await assertSucceeds(
        setDoc(doc(custDb, 'auditLogs', 'LOG_CUST_USER_REG'), {
          id: 'LOG_CUST_USER_REG',
          who: CUSTOMER_A,
          action: 'USER_REGISTERED',
          targetPath: `users/${CUSTOMER_A}`,
          details: 'self registration',
          when: serverTimestamp(),
        })
      );
      await assertSucceeds(
        setDoc(doc(custDb, 'auditLogs', 'LOG_CUST_REQ_CREATED'), {
          id: 'LOG_CUST_REQ_CREATED',
          who: CUSTOMER_A,
          action: 'REQUEST_CREATED',
          targetPath: 'requests/REQ_A_1',
          details: 'request created',
          when: serverTimestamp(),
        })
      );
      await assertSucceeds(
        setDoc(doc(custDb, 'auditLogs', 'LOG_CUST_REV_SUBMIT'), {
          id: 'LOG_CUST_REV_SUBMIT',
          who: CUSTOMER_A,
          action: 'REVIEW_SUBMITTED',
          targetPath: 'reviews/REV_PUB_1',
          details: 'review submitted',
          when: serverTimestamp(),
        })
      );
      await assertSucceeds(
        setDoc(doc(custDb, 'auditLogs', 'LOG_CUST_PROF_UPD'), {
          id: 'LOG_CUST_PROF_UPD',
          who: CUSTOMER_A,
          action: 'PROFILE_UPDATED',
          targetPath: `users/${CUSTOMER_A}`,
          details: 'profile updated',
          when: serverTimestamp(),
        })
      );
      await assertSucceeds(
        setDoc(doc(appDb, 'auditLogs', 'LOG_PROV_APPLIED'), {
          id: 'LOG_PROV_APPLIED',
          who: PROVIDER_APPROVED,
          action: 'PROVIDER_APPLIED',
          targetPath: `providers/${PROVIDER_APPROVED}`,
          details: 'applied',
          when: serverTimestamp(),
        })
      );
      await assertSucceeds(
        setDoc(doc(appDb, 'auditLogs', 'LOG_PROV_PROF_UPD'), {
          id: 'LOG_PROV_PROF_UPD',
          who: PROVIDER_APPROVED,
          action: 'PROFILE_UPDATED',
          targetPath: `providerPrivate/${PROVIDER_APPROVED}`,
          details: 'contacts updated',
          when: serverTimestamp(),
        })
      );
      await assertSucceeds(
        setDoc(doc(appDb, 'auditLogs', 'LOG_PROV_PORT_CRT'), {
          id: 'LOG_PROV_PORT_CRT',
          who: PROVIDER_APPROVED,
          action: 'PORTFOLIO_CREATED',
          targetPath: `portfolios/${PROVIDER_APPROVED}`,
          details: 'portfolio created',
          when: serverTimestamp(),
        })
      );
      await assertSucceeds(
        setDoc(doc(appDb, 'auditLogs', 'LOG_PROV_PORT_UPD'), {
          id: 'LOG_PROV_PORT_UPD',
          who: PROVIDER_APPROVED,
          action: 'PORTFOLIO_UPDATED',
          targetPath: `portfolios/${PROVIDER_APPROVED}`,
          details: 'portfolio updated',
          when: serverTimestamp(),
        })
      );

      // 3. Non-admin allowed actions FAIL when targetPath points to another user's document (IDOR targetPath)
      await assertFails(
        setDoc(doc(custDb, 'auditLogs', 'LOG_IDOR_USER'), {
          id: 'LOG_IDOR_USER',
          who: CUSTOMER_A,
          action: 'PROFILE_UPDATED',
          targetPath: `users/${CUSTOMER_B}`,
          details: 'idor',
          when: serverTimestamp(),
        })
      );
      await assertFails(
        setDoc(doc(custDb, 'auditLogs', 'LOG_IDOR_REQ'), {
          id: 'LOG_IDOR_REQ',
          who: CUSTOMER_A,
          action: 'REQUEST_CREATED',
          targetPath: 'requests/REQ_B_1',
          details: 'idor',
          when: serverTimestamp(),
        })
      );
      await assertFails(
        setDoc(doc(custDb, 'auditLogs', 'LOG_IDOR_REV'), {
          id: 'LOG_IDOR_REV',
          who: CUSTOMER_A,
          action: 'REVIEW_SUBMITTED',
          targetPath: 'reviews/REV_FLAG_B',
          details: 'idor',
          when: serverTimestamp(),
        })
      );
      await assertFails(
        setDoc(doc(appDb, 'auditLogs', 'LOG_IDOR_PORT'), {
          id: 'LOG_IDOR_PORT',
          who: PROVIDER_APPROVED,
          action: 'PORTFOLIO_UPDATED',
          targetPath: `portfolios/${PROVIDER_OTHER}`,
          details: 'idor',
          when: serverTimestamp(),
        })
      );

      // 4. All admin-only audit actions FAIL when created by non-admins
      for (const adminAction of [
        'ESCROW_DEPOSIT_PAID',
        'ESCROW_RELEASED',
        'ESCROW_DISPUTED',
        'ESCROW_REFUNDED',
        'JOB_ASSIGNED',
        'JOB_STATUS_UPDATED',
        'QUOTE_PROPOSED',
        'CONTACT_SHARED',
        'CONTACT_REVOKED',
        'REVIEW_MODERATED',
        'REVIEW_DELETED',
        'PROVIDER_STATUS_CHANGED',
        'PORTFOLIO_VERIFIED',
        'CATALOG_PHOTO_ADDED',
        'CATALOG_PHOTO_REMOVED',
        'REQUEST_UPDATED',
      ]) {
        await assertFails(
          setDoc(doc(custDb, 'auditLogs', `LOG_FORBID_C_${adminAction}`), {
            id: `LOG_FORBID_C_${adminAction}`,
            who: CUSTOMER_A,
            action: adminAction,
            targetPath: 'requests/REQ_A_1',
            details: 'unauthorized non-admin audit log',
            when: serverTimestamp(),
          })
        );
        await assertFails(
          setDoc(doc(appDb, 'auditLogs', `LOG_FORBID_P_${adminAction}`), {
            id: `LOG_FORBID_P_${adminAction}`,
            who: PROVIDER_APPROVED,
            action: adminAction,
            targetPath: 'requests/REQ_A_ASSIGNED',
            details: 'unauthorized non-admin audit log',
            when: serverTimestamp(),
          })
        );
      }

      // 5. Admin: get, list, create allowed; update & delete strictly denied (immutable ledger)
      await assertSucceeds(getDoc(doc(adm, 'auditLogs', 'LOG_SEED_1')));
      await assertSucceeds(getDocs(collection(adm, 'auditLogs')));
      await assertSucceeds(
        setDoc(doc(adm, 'auditLogs', 'LOG_ADM_1'), {
          id: 'LOG_ADM_1',
          who: ADMIN_UID,
          action: 'ESCROW_RELEASED',
          targetPath: 'payments/PAY_REQ_A_1',
          details: 'net=2250000',
          when: serverTimestamp(),
        })
      );
      await assertFails(updateDoc(doc(adm, 'auditLogs', 'LOG_SEED_1'), { details: 'admin tamper' }));
      await assertFails(deleteDoc(doc(adm, 'auditLogs', 'LOG_SEED_1')));
    });

    it('Collection: /portfolios/{providerId} and /viewerGrants/{customerId} enforce role isolation, 5-10 photos, zero contacts, and Admin verification', async () => {
      const anon = unauthDb();
      const custA = customerADb();
      const custB = customerBDb();
      const pendDb = pendingProviderDb();
      const appDb = approvedProviderDb();
      const otherProvDb = testEnv
        .authenticatedContext(PROVIDER_OTHER, { email: 'other@vendor.ug', email_verified: true })
        .firestore() as unknown as Firestore;
      const adm = adminEmailDb();

      // Unauthenticated denied
      await assertFails(getDoc(doc(anon, 'portfolios', PROVIDER_APPROVED)));
      await assertFails(getDocs(collection(anon, 'portfolios')));
      await assertFails(setDoc(doc(anon, 'portfolios', 'anon_p'), makePortfolioDoc('anon_p')));

      // Pending provider denied creating own portfolio
      await assertFails(
        setDoc(
          doc(pendDb, 'portfolios', PROVIDER_PENDING),
          makePortfolioDoc(PROVIDER_PENDING, {
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );

      // Customer denied creating, updating, deleting, listing, or reading unassigned portfolio
      await assertFails(
        setDoc(
          doc(custA, 'portfolios', CUSTOMER_A),
          makePortfolioDoc(CUSTOMER_A, {
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      await assertFails(getDocs(collection(custA, 'portfolios')));
      await assertFails(getDoc(doc(custB, 'portfolios', PROVIDER_APPROVED))); // Customer B NOT assigned
      await assertSucceeds(getDoc(doc(custA, 'portfolios', PROVIDER_APPROVED))); // Customer A HAS viewerGrant

      // Approved PROVIDER_OTHER validation checks:
      // 1) Self-verifying (verified: true) on create is DENIED
      await assertFails(
        setDoc(
          doc(otherProvDb, 'portfolios', PROVIDER_OTHER),
          makePortfolioDoc(PROVIDER_OTHER, {
            verified: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      // 2) Fewer than 5 work photos or more than 10 work photos DENIED
      await assertFails(
        setDoc(
          doc(otherProvDb, 'portfolios', PROVIDER_OTHER),
          makePortfolioDoc(PROVIDER_OTHER, {
            workPhotos: [
              makePortfolioStorageUrl(PROVIDER_OTHER, 'work', 'a.jpg'),
              makePortfolioStorageUrl(PROVIDER_OTHER, 'work', 'b.jpg'),
              makePortfolioStorageUrl(PROVIDER_OTHER, 'work', 'c.jpg'),
              makePortfolioStorageUrl(PROVIDER_OTHER, 'work', 'd.jpg'),
            ],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      // 3) Phone, email, or WhatsApp contact leak inside bio / businessName / samplePackages DENIED
      await assertFails(
        setDoc(
          doc(otherProvDb, 'portfolios', PROVIDER_OTHER),
          makePortfolioDoc(PROVIDER_OTHER, {
            bio: 'Call us directly on +256772999111 or email info@vendor.ug for a discount.',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      await assertFails(
        setDoc(
          doc(otherProvDb, 'portfolios', PROVIDER_OTHER),
          makePortfolioDoc(PROVIDER_OTHER, {
            bio: 'Message our event planners on WhatsApp wa.me/256772999111 any time.',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      await assertFails(
        setDoc(
          doc(otherProvDb, 'portfolios', PROVIDER_OTHER),
          makePortfolioDoc(PROVIDER_OTHER, {
            bio: 'Experienced Kampala setup crew.\nReach us on 0772 999 111 after hours.',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      // 4) Using another provider's Storage URL folder DENIED
      await assertFails(
        setDoc(
          doc(otherProvDb, 'portfolios', PROVIDER_OTHER),
          makePortfolioDoc(PROVIDER_OTHER, {
            logoUrl: makePortfolioStorageUrl(PROVIDER_APPROVED, 'logo', 'stolen.png'),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );

      // 5) Valid create & update by approved PROVIDER_OTHER with Cloudinary URLs + public_ids succeeds (including all 137 Uganda districts)
      await assertSucceeds(
        setDoc(
          doc(otherProvDb, 'portfolios', PROVIDER_OTHER),
          makePortfolioDoc(PROVIDER_OTHER, {
            businessName: 'Other Sound & Stage Co',
            logoUrl: makeCloudinaryUrl('portfolios/other_logo'),
            logoPublicId: 'portfolios/other_logo',
            workPhotos: [
              makeCloudinaryUrl('portfolios/work_1'),
              makeCloudinaryUrl('portfolios/work_2'),
              makeCloudinaryUrl('portfolios/work_3'),
              makeCloudinaryUrl('portfolios/work_4'),
              makeCloudinaryUrl('portfolios/work_5'),
            ],
            workPhotoPublicIds: [
              'portfolios/work_1',
              'portfolios/work_2',
              'portfolios/work_3',
              'portfolios/work_4',
              'portfolios/work_5',
            ],
            catalog: 'music',
            districtsServed: [...UGANDA_DISTRICTS],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      await assertSucceeds(getDoc(doc(otherProvDb, 'portfolios', PROVIDER_OTHER)));
      await assertSucceeds(
        updateDoc(doc(otherProvDb, 'portfolios', PROVIDER_OTHER), {
          eventsCompleted: 55,
          startingPriceUgx: 1800000,
          districtsServed: Array(137).fill('Kampala'),
          updatedAt: serverTimestamp(),
        })
      );
      // Reject 0 districts, 138 districts, or unsupported district outside Uganda
      for (const badDistricts of [[], ['Nairobi'], Array(138).fill('Kampala')]) {
        await assertFails(
          updateDoc(doc(otherProvDb, 'portfolios', PROVIDER_OTHER), {
            districtsServed: badDistricts,
            updatedAt: serverTimestamp(),
          })
        );
      }
      // Cannot self-verify on update or edit PROVIDER_APPROVED's portfolio
      await assertFails(
        updateDoc(doc(otherProvDb, 'portfolios', PROVIDER_OTHER), {
          verified: true,
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(appDb, 'portfolios', PROVIDER_OTHER), {
          businessName: 'Hijacked',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(deleteDoc(doc(otherProvDb, 'portfolios', PROVIDER_OTHER)));

      // Admin sees all portfolios, marks verified, grants Customer B, and deletes
      await assertSucceeds(getDocs(collection(adm, 'portfolios')));
      await assertSucceeds(
        updateDoc(doc(adm, 'portfolios', PROVIDER_OTHER), {
          verified: true,
          verifiedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(
        setDoc(doc(adm, 'portfolios', PROVIDER_OTHER, 'viewerGrants', CUSTOMER_B), {
          customerId: CUSTOMER_B,
          providerId: PROVIDER_OTHER,
          requestId: 'REQ_B_1',
          grantedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(getDoc(doc(custB, 'portfolios', PROVIDER_OTHER)));
      // Customer B cannot forge viewerGrants themselves
      await assertFails(
        setDoc(doc(custB, 'portfolios', PROVIDER_APPROVED, 'viewerGrants', CUSTOMER_B), {
          customerId: CUSTOMER_B,
          providerId: PROVIDER_APPROVED,
          requestId: 'REQ_B_1',
          grantedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(deleteDoc(doc(adm, 'portfolios', PROVIDER_OTHER, 'viewerGrants', CUSTOMER_B)));
      await assertSucceeds(deleteDoc(doc(adm, 'portfolios', PROVIDER_OTHER)));
    });

    it('Firebase Storage: /portfolios/{providerId}/{logo|work}/{file} enforces folder ownership, JPG/PNG/WEBP MIME, and 5 MB max', async () => {
      const anonSt = unauthStorage();
      const custSt = customerAStorage();
      const appSt = approvedProviderStorage();
      const otherSt = otherProviderStorage();
      const admSt = adminEmailStorage();

      const validJpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
      const validWebp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00]);
      const oversizedPayload = new Uint8Array(5 * 1024 * 1024 + 1);

      // 1. Unauthenticated upload, getBytes, listAll, delete DENIED
      await assertFails(
        uploadBytes(storageRef(anonSt, `portfolios/${PROVIDER_APPROVED}/work/anon.jpg`), validJpg, {
          contentType: 'image/jpeg',
        })
      );
      await assertFails(getBytes(storageRef(anonSt, `portfolios/${PROVIDER_APPROVED}/logo/logo.png`)));
      await assertFails(listAll(storageRef(anonSt, `portfolios/${PROVIDER_APPROVED}/work`)));

      // 2. Approved provider CAN upload valid jpg/png/webp <= 5 MB in own logo & work folders
      const logoRef = storageRef(appSt, `portfolios/${PROVIDER_APPROVED}/logo/brand_logo.png`);
      const workJpgRef = storageRef(appSt, `portfolios/${PROVIDER_APPROVED}/work/setup_1.jpg`);
      const workWebpRef = storageRef(appSt, `portfolios/${PROVIDER_APPROVED}/work/setup_2.webp`);
      await assertSucceeds(uploadBytes(logoRef, validPng, { contentType: 'image/png' }));
      await assertSucceeds(uploadBytes(workJpgRef, validJpg, { contentType: 'image/jpeg' }));
      await assertSucceeds(uploadBytes(workWebpRef, validWebp, { contentType: 'image/webp' }));
      await assertSucceeds(listAll(storageRef(appSt, `portfolios/${PROVIDER_APPROVED}/work`)));
      await assertSucceeds(getBytes(workJpgRef));

      // 3. MIME & extension & 5 MB limits enforced
      await assertFails(
        uploadBytes(
          storageRef(appSt, `portfolios/${PROVIDER_APPROVED}/work/bad_doc.pdf`),
          validJpg,
          { contentType: 'application/pdf' }
        )
      );
      await assertFails(
        uploadBytes(
          storageRef(appSt, `portfolios/${PROVIDER_APPROVED}/work/bad_mime.jpg`),
          validJpg,
          { contentType: 'image/svg+xml' }
        )
      );
      await assertFails(
        uploadBytes(
          storageRef(appSt, `portfolios/${PROVIDER_APPROVED}/work/too_big.jpg`),
          oversizedPayload,
          { contentType: 'image/jpeg' }
        )
      );
      // Invalid folder name outside logo/work DENIED
      await assertFails(
        uploadBytes(
          storageRef(appSt, `portfolios/${PROVIDER_APPROVED}/private/secret.jpg`),
          validJpg,
          { contentType: 'image/jpeg' }
        )
      );

      // 4. Cross-provider & customer folder isolation
      await assertFails(
        uploadBytes(
          storageRef(otherSt, `portfolios/${PROVIDER_APPROVED}/work/intrusion.jpg`),
          validJpg,
          { contentType: 'image/jpeg' }
        )
      );
      await assertFails(listAll(storageRef(otherSt, `portfolios/${PROVIDER_APPROVED}/work`)));
      await assertFails(deleteObject(storageRef(otherSt, `portfolios/${PROVIDER_APPROVED}/work/setup_1.jpg`)));

      await assertFails(
        uploadBytes(
          storageRef(custSt, `portfolios/${PROVIDER_APPROVED}/work/cust_upload.jpg`),
          validJpg,
          { contentType: 'image/jpeg' }
        )
      );
      await assertFails(listAll(storageRef(custSt, `portfolios/${PROVIDER_APPROVED}/work`)));
      // Verified customer can fetch an image file when given the exact path/URL
      await assertSucceeds(getBytes(storageRef(custSt, `portfolios/${PROVIDER_APPROVED}/work/setup_1.jpg`)));

      // 5. Owner & Admin cleanup succeed
      await assertSucceeds(deleteObject(workWebpRef));
      await assertSucceeds(listAll(storageRef(admSt, `portfolios/${PROVIDER_APPROVED}/work`)));
      await assertSucceeds(deleteObject(storageRef(admSt, `portfolios/${PROVIDER_APPROVED}/work/setup_1.jpg`)));
    });

    it('Collection: /catalogPhotos/{photoId} & Storage: /catalogGalleries/{catalogId}/{file} readable by everyone, writable only by Admin', async () => {
      const anonDb = unauthDb();
      const unverifiedDb = unverifiedSpoofDb();
      const custDb = customerADb();
      const pendDb = pendingProviderDb();
      const appDb = approvedProviderDb();
      const admDb = adminEmailDb();
      const admClaim = adminClaimDb();

      // Firestore: everyone (unauthenticated, unverified, customers, providers) CAN read/list, CANNOT create/update/delete
      for (const db of [anonDb, unverifiedDb, custDb, pendDb, appDb]) {
        await assertSucceeds(getDoc(doc(db, 'catalogPhotos', 'CATIMG_SEED_1')));
        await assertSucceeds(getDocs(collection(db, 'catalogPhotos')));
        await assertFails(
          setDoc(
            doc(db, 'catalogPhotos', 'CATIMG_NONADMIN'),
            makeCatalogPhotoDoc('CATIMG_NONADMIN', 'decor', {
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          )
        );
        await assertFails(
          updateDoc(doc(db, 'catalogPhotos', 'CATIMG_SEED_1'), {
            caption: 'Unauthorized edit',
            updatedAt: serverTimestamp(),
          })
        );
        await assertFails(deleteDoc(doc(db, 'catalogPhotos', 'CATIMG_SEED_1')));
      }

      // Firestore: Admin can create, update, read, and delete valid catalog photos; invalid catalog/url rejected
      await assertFails(
        setDoc(
          doc(admDb, 'catalogPhotos', 'CATIMG_BAD_CAT'),
          makeCatalogPhotoDoc('CATIMG_BAD_CAT', 'invalid_cat', {
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      await assertFails(
        setDoc(
          doc(admDb, 'catalogPhotos', 'CATIMG_BAD_URL'),
          makeCatalogPhotoDoc('CATIMG_BAD_URL', 'decor', {
            imageUrl: 'https://evil.example.com/photo.jpg',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      await assertSucceeds(
        setDoc(
          doc(admDb, 'catalogPhotos', 'CATIMG_NEW_DECOR'),
          makeCatalogPhotoDoc('CATIMG_NEW_DECOR', 'decor', {
            caption: 'Emerald stage setup in Wakiso',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      await assertSucceeds(
        setDoc(doc(admDb, 'catalogPhotos', 'CATIMG_CLOUD_DECOR'), {
          id: 'CATIMG_CLOUD_DECOR',
          catalog: 'decor',
          imageUrl: makeCloudinaryUrl('catalog_decor_emerald'),
          public_id: 'catalog_decor_emerald',
          caption: 'Cloudinary emerald reception setup',
          uploadedBy: ADMIN_UID,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(
        updateDoc(doc(admClaim, 'catalogPhotos', 'CATIMG_NEW_DECOR'), {
          caption: 'Updated emerald stage setup caption',
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(deleteDoc(doc(admDb, 'catalogPhotos', 'CATIMG_CLOUD_DECOR')));
      await assertSucceeds(deleteDoc(doc(admDb, 'catalogPhotos', 'CATIMG_NEW_DECOR')));

      // Firebase Storage: /catalogGalleries/{catalogId}/{file}
      const anonSt = unauthStorage();
      const custSt = customerAStorage();
      const appSt = approvedProviderStorage();
      const admSt = adminEmailStorage();

      const validJpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      const oversizedPayload = new Uint8Array(5 * 1024 * 1024 + 1);

      // Admin uploads valid jpg <= 5 MB; invalid MIME/size/catalog rejected
      const adminPhotoRef = storageRef(admSt, 'catalogGalleries/venues/entebbe_lawn.jpg');
      await assertSucceeds(uploadBytes(adminPhotoRef, validJpg, { contentType: 'image/jpeg' }));
      await assertFails(
        uploadBytes(
          storageRef(admSt, 'catalogGalleries/venues/too_large.jpg'),
          oversizedPayload,
          { contentType: 'image/jpeg' }
        )
      );
      await assertFails(
        uploadBytes(
          storageRef(admSt, 'catalogGalleries/venues/script.svg'),
          validJpg,
          { contentType: 'image/svg+xml' }
        )
      );
      await assertFails(
        uploadBytes(
          storageRef(admSt, 'catalogGalleries/unknowncat/bad.jpg'),
          validJpg,
          { contentType: 'image/jpeg' }
        )
      );

      // Everyone (unauthenticated visitors, customers, providers) can view/list catalog galleries, CANNOT upload or delete
      for (const st of [anonSt, custSt, appSt]) {
        await assertSucceeds(getBytes(storageRef(st, 'catalogGalleries/venues/entebbe_lawn.jpg')));
        await assertSucceeds(listAll(storageRef(st, 'catalogGalleries/venues')));
        await assertFails(
          uploadBytes(
            storageRef(st, 'catalogGalleries/venues/user_upload.jpg'),
            validJpg,
            { contentType: 'image/jpeg' }
          )
        );
        await assertFails(deleteObject(storageRef(st, 'catalogGalleries/venues/entebbe_lawn.jpg')));
      }

      // Admin cleanup succeeds
      await assertSucceeds(deleteObject(adminPhotoRef));
    });

    it('Customer Profile page: allows verified owner to update name, +256 phone, and district (batched with PROFILE_UPDATED audit log) and blocks email/role/status/IDOR/unverified edits', async () => {
      const custADbRef = customerADb();
      const unverifiedDb = unverifiedSpoofDb();

      // 1. Positive: Verified customer updates own name, +256 phone, and district with PROFILE_UPDATED audit log
      const profileBatch = writeBatch(custADbRef);
      profileBatch.update(doc(custADbRef, 'users', CUSTOMER_A), {
        name: 'Alice Namukasa Profile',
        phone: '+256701987654',
        district: 'Wakiso',
        updatedAt: serverTimestamp(),
      });
      profileBatch.set(doc(custADbRef, 'auditLogs', 'LOG_PROFILE_A'), {
        id: 'LOG_PROFILE_A',
        who: CUSTOMER_A,
        action: 'PROFILE_UPDATED',
        targetPath: `users/${CUSTOMER_A}`,
        details: 'name_phone_district_updated',
        when: serverTimestamp(),
      });
      await assertSucceeds(profileBatch.commit());

      // 2. Negative: Invalid Uganda +256 phone or unsupported district rejected
      await assertFails(
        updateDoc(doc(custADbRef, 'users', CUSTOMER_A), {
          phone: '0701987654',
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(
        updateDoc(doc(custADbRef, 'users', CUSTOMER_A), {
          district: 'Mbarara',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(custADbRef, 'users', CUSTOMER_A), {
          district: 'Nairobi',
          updatedAt: serverTimestamp(),
        })
      );

      // 3. Negative: Changing email, role, status, or accountType is blocked
      await assertFails(
        updateDoc(doc(custADbRef, 'users', CUSTOMER_A), {
          email: 'spoof@example.com',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(custADbRef, 'users', CUSTOMER_A), {
          role: 'admin',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(custADbRef, 'users', CUSTOMER_A), {
          status: 'suspended',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(custADbRef, 'users', CUSTOMER_A), {
          accountType: 'provider',
          updatedAt: serverTimestamp(),
        })
      );

      // 4. Negative: IDOR (Customer A cannot update Customer B profile) and unverified user cannot update own profile
      await assertFails(
        updateDoc(doc(custADbRef, 'users', CUSTOMER_B), {
          name: 'Tampered Bob',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(
        updateDoc(doc(unverifiedDb, 'users', 'unverified_spoof'), {
          name: 'Unverified Edit',
          district: 'Entebbe',
          updatedAt: serverTimestamp(),
        })
      );
    });
  });
});
