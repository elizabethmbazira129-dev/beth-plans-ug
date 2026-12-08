/**
 * Phase 0 Dirty Dozen Security Assertion Matrix for Beth Events UG Normalized Firestore Rules.
 * Matches security_spec.md and firestore.rules across all 9 collection/subcollection paths.
 */

export interface SecurityTestCase {
  id: string;
  title: string;
  actor: 'visitor' | 'customer' | 'pending_provider' | 'approved_provider' | 'spoofed_admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByPillar: string;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 'D01',
    title: 'Logged-out visitor attempts to read requests or reviews',
    actor: 'visitor',
    operation: 'list',
    path: '/reviews',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'isVerifiedUser() gate on every collection',
  },
  {
    id: 'D02',
    title: 'Customer attempts to self-assign admin role or approved status on /users/{uid}',
    actor: 'customer',
    operation: 'create',
    path: '/users/attacker_uid',
    payload: { uid: 'attacker_uid', role: 'admin', status: 'approved' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Validation Blueprint role enum + status enforcement',
  },
  {
    id: 'D03',
    title: 'Unverified token spoofing admin email attempts to read /providerPrivate or /auditLogs',
    actor: 'spoofed_admin',
    operation: 'list',
    path: '/providerPrivate',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'isAdmin() requires request.auth.token.email_verified == true',
  },
  {
    id: 'D04',
    title: 'Customer attempts to read provider profile or providerPrivate PII',
    actor: 'customer',
    operation: 'get',
    path: '/providers/provider_uid_1',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'PII Isolation: /providers owner/admin only; /providerPrivate admin-only',
  },
  {
    id: 'D05',
    title: 'Pending provider attempts to self-approve or forge approvedAt timestamp',
    actor: 'pending_provider',
    operation: 'update',
    path: '/providers/provider_uid_1',
    payload: { status: 'approved' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Tiered Identity Logic + affectedKeys().hasOnly() excludes status/approvedAt',
  },
  {
    id: 'D06',
    title: 'Approved or pending provider attempts to browse open REQUESTED jobs',
    actor: 'approved_provider',
    operation: 'list',
    path: '/requests',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Secure List Queries: resource.data.assignedProviderId == request.auth.uid',
  },
  {
    id: 'D07',
    title: 'Provider attempts to read admin-only /providerPrivate or unshared customer contact',
    actor: 'approved_provider',
    operation: 'get',
    path: '/providerPrivate/provider_uid_1',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Strict Admin-Only Read on /providerPrivate & Master Gate on /requests/shared',
  },
  {
    id: 'D08',
    title: 'Customer creates /requests/{id} without atomic /private/contact document',
    actor: 'customer',
    operation: 'create',
    path: '/requests/REQ_102',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Atomicity Guarantee via existsAfter(/requests/{id}/private/contact)',
  },
  {
    id: 'D09',
    title: 'Customer injects ghost or duplicated field catalogName into /requests create',
    actor: 'customer',
    operation: 'create',
    path: '/requests/REQ_103',
    payload: { catalogName: 'Food & Catering', isVerifiedOverride: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Validation Blueprint keys().hasAll() && keys().hasOnly()',
  },
  {
    id: 'D10',
    title: 'Customer attempts to read another customer request or escrow payment',
    actor: 'customer',
    operation: 'get',
    path: '/payments/PAY_OTHER_REQ',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Owner-only read on /payments via existing().customerId == request.auth.uid',
  },
  {
    id: 'D11',
    title: 'Non-admin attempts to read, update, delete, or impersonate actor in /auditLogs',
    actor: 'customer',
    operation: 'list',
    path: '/auditLogs',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Admin-only read, immutable no-update/no-delete, who == request.auth.uid',
  },
  {
    id: 'D12',
    title: 'Customer attempts to release escrow or post review linked to another customer requestId',
    actor: 'customer',
    operation: 'update',
    path: '/payments/PAY_REQ_101',
    payload: { status: 'released' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Admin-only update on /payments + get(/requests/{requestId}) ownership on /reviews',
  },
];
