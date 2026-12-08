# Beth Events UG Security Specification (Hardened Least-Privilege & Mass-Assignment Protection)

## 1. Security Principles & Data Invariants
1. **Default-Deny Catch-All & Visitor Zero-Access**: `firestore.rules` starts with `match /{document=**} { allow read, write: if false; }`. Unauthenticated users (`request.auth == null`) and unverified accounts (`email_verified != true`) are denied across all collections (`users`, `providers`, `providerPrivate`, `requests`, `requests/private`, `requests/shared`, `payments`, `reviews`, `auditLogs`).
2. **Never Trust Client-Supplied Roles (Custom Claim / Admin Verification)**:
   - Admin identity is resolved strictly from verified auth tokens (`request.auth.token.admin == true`, `request.auth.token.role == 'admin'`, or verified `request.auth.token.email == 'elizabethmbazira129@gmail.com'`), never from client-written `role` or `isAdmin` fields.
   - Provider approval (`isApprovedProvider()`) reads `/providers/$(request.auth.uid).data.status == 'approved'` which only Admin can write.
3. **Block Mass Assignment on Signup & Profile Updates**:
   - On `/users/{userId}` `create`: authenticated self-signup (`request.auth.uid == userId && incoming().email.lower() == request.auth.token.email.lower()`) may ONLY write allowed fields (`uid`, `name`, `email`, `phone`, `district`, `accountType`, `role`, `status`, `createdAt`, `updatedAt`) with validated Uganda `+256` format (`+256[347]XXXXXXXX`) and MUST satisfy either `(accountType == 'customer' && role == 'customer' && status == 'active')` or `(accountType == 'provider' && role == 'provider' && status == 'pending')`. Setting `role: 'admin'`, `status: 'approved'`, `status: 'suspended'`, or `isAdmin` is **DENIED**. Unverified users remain blocked from all `get`/`list`/`update`/`delete` reads and writes until email verification completes (`email_verified == true`).
   - On `/users/{userId}` `update`: verified owners (`email_verified == true`) may ONLY mutate `['name', 'phone', 'district', 'updatedAt']` and cannot alter `accountType`, `role`, or `status`.
   - On `/providers/{providerId}` `create`: authenticated self-signup (`request.auth.uid == providerId`) may ONLY write `['uid', 'businessName', 'catalog', 'district', 'phone', 'yearsExperience', 'description', 'status', 'createdAt', 'updatedAt']` with `status == 'pending'` (atomically with `users/{uid}` and `providerPrivate/{uid}`). Setting `approved`, `suspended`, `approvedAt`, `role`, or `isAdmin` is **DENIED**.
   - On `/providers/{providerId}` `update`: verified owners may ONLY mutate `['businessName', 'district', 'phone', 'yearsExperience', 'description', 'updatedAt']`.
4. **Least Privilege & Resource-Level Ownership**:
   - **`providerPrivate/{providerId}`**: `get`, `list`, `update`, and `delete` are Admin-only; initial `create` requires `request.auth.uid == providerId` atomically during provider signup (`!exists(providers/uid) && existsAfter(providers/uid)`).
   - **`requests/{requestId}`**:
     - `get` & `list`: Admin, owning customer (`customerId == request.auth.uid`), or approved assigned provider (`isApprovedProvider() && assignedProviderId == request.auth.uid`). Pending/suspended providers are denied.
     - `create`: Verified non-provider customer (`customerId == uid`, `status == 'REQUESTED'`, `quoteAmount == 0`, `depositAmount == 0`, `assignedProviderId == ''`, `contactSharedWithProvider == false`, with `private/contact`) or Admin.
     - `update`: Owning customer can ONLY edit brief details (`['brief', 'guestCount', 'date', 'district', 'landmark', 'updatedAt']`) while `status == 'REQUESTED'`. **Providers cannot edit `requests`.** Admin can manage all transitions, assignments, and quotes.
     - `delete`: Admin-only.
   - **`requests/{requestId}/private/contact`**: Read/update strictly owning customer & Admin; `list: if false`; `delete`: Admin-only.
   - **`requests/{requestId}/shared/contact`**: `get` ONLY by Admin or assigned approved provider when `contactSharedWithProvider == true`; `list: if false`; writes Admin-only.
   - **`payments/{paymentId}`**: `get` & `list` by Admin or owning customer (`customerId == request.auth.uid`). **`create`, `update`, and `delete` strictly Admin-only** (or server-side Cloud Function), never writable from customer/provider clients.
   - **`reviews/{reviewId}`**: `get` & `list` Published reviews (or own reviews) for verified users, all for Admin; `create` **exclusively by Platform/Admin** and strictly after the linked `requestId` has `status == 'COMPLETED'` and an assigned `providerId`; `update` & `delete` Admin-only.
   - **`auditLogs/{logId}`**: `get` & `list` Admin-only; `create` append-only by verified user with `who == request.auth.uid && when == request.time`; `update, delete: if false`.
   - **`portfolios/{providerId}` & `/portfolios/{providerId}/viewerGrants/{customerId}`**:
     - `create` & `update`: Only `isApprovedProvider()` matching `providerId` (cannot set or toggle `verified`/`verifiedAt`) or Admin. Pending/suspended providers and customers are denied. Enforces 5–10 `workPhotos`, valid Storage URLs under `portfolios/{providerId}/...`, bounded `samplePackages` (0–6), positive UGX range, registration/licence fields, and strict exclusion of phone/email/WhatsApp fields or embedded contact strings.
     - `get`: Admin, owning approved provider, or verified customer holding an Admin-issued `viewerGrants/{customerId}` record for an assigned request.
     - `list`: Admin-only (customers never list arbitrary portfolios).
     - `viewerGrants`: Admin-only create/update/delete; owning customer may `get` their own grant only.
   - **Firebase Storage (`storage.rules` `/portfolios/{providerId}/{folder}/{fileName}`)**:
     - Default deny catch-all.
     - `create` / `update` / `delete` confined to verified owning `providerId` (or Admin), strictly under `logo` or `work`, `.jpg`/`.jpeg`/`.png`/`.webp` extension + MIME type (`image/jpeg`, `image/png`, `image/webp`), max 5 MB (`5 * 1024 * 1024` bytes).
     - `list` Admin & owning provider only; `get` verified signed-in users only.
