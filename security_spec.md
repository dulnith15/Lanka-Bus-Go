# LankaBus Go Firestore Security Specification

## 1. Data Invariants
1. **Unique Identity & Zero-Spoofing**: Every `/users/{userId}` and `/user_presence/{userId}` document ID must strictly equal `request.auth.uid`, match `'^[a-zA-Z0-9_\\-]+$'`, and bind `incoming().uid == userId`.
2. **PII Isolation**: Email addresses and profile metadata live exclusively in `/users/{userId}` and are readable only by the document owner (`request.auth.uid == userId`) or a verified administrator (`isAdmin()`). `/user_presence/{userId}` holds zero PII (only `uid`, `isOnline`, `lastActiveAt`, `registeredAt`, `schemaVersion`).
3. **Self-Assigned Privilege Prevention**: Standard users creating or updating `/users/{userId}` must strictly keep `role == 'user'` and cannot self-grant `'admin'`. `/admins/{userId}` is read/write locked to existing verified admins only.
4. **Immutable Audit & Temporal Integrity**: `createdAt`, `registeredAt`, and `uid` remain immutable on updates; timestamps (`createdAt`, `lastLoginAt`, `lastActiveAt`, `updatedAt`) are strictly validated against `request.time` (server timestamps).
5. **Unverified AI Isolation**: `/pending_ai_records/{recordId}` and `/uploaded_documents/{docId}` are strictly restricted to verified administrators (`isAdmin()`); normal users can never read, list, create, update, or delete pending AI records.
6. **Approved Database Integrity**: `/approved_routes/{routeId}` can only be written or deleted by verified administrators (`isAdmin()`), while passengers may read approved routes whose `status == 'APPROVED'`.
7. **Advertisement Integrity & Active-Only Public Visibility**: `/advertisements/{adId}` allows public `get` and `list` ONLY when `existing().isActive == true` (or `isAdmin()`), preventing unauthenticated scraping of draft/paused advertisements. Only verified administrators (`isAdmin()`) can create, update, or delete advertisements, with strict key allowlists, bounded `imageUrls`/`mobileImageUrls` (`1..10` items), `createdByUid == request.auth.uid`, immutable `createdAt`, and server timestamps (`request.time`).

## 2. Adversarial "Dirty Dozen" Payloads (All Expected: PERMISSION_DENIED)
1. **Privilege Escalation on Signup**: User creates `/users/uid_1` with `{ uid: 'uid_1', email: 'a@b.com', role: 'admin', ... }`.
2. **Role Mutation Update**: User updates `/users/uid_1` changing `role` from `'user'` to `'admin'`.
3. **Shadow Field Injection**: User updates `/user_presence/uid_1` adding `{ isVerified: true }` or `{ bonus: 99 }`.
4. **Cross-User Presence Hijack**: `uid_1` attempts to write `/user_presence/uid_2` or spoof `uid: 'uid_2'`.
5. **PII Blanket Read**: Signed-in non-admin user attempts `get` or `list` on `/users`.
6. **Email Spoofing Admin Bypass**: Token has `email: 'dulnithsejan@gmail.com'` with `email_verified: false` attempting admin write on `/approved_routes/ROUTE_999`.
7. **ID Poisoning**: Attempt to write `/approved_routes/../../../etc/passwd` or a 200-char ID string.
8. **Value Poisoning / Resource Exhaustion**: User writes a 10KB string into `/user_presence/uid_1.uid` or invalid boolean type into `isOnline`.
9. **Client Timestamp Forgery**: User submits a custom future `lastActiveAt` timestamp instead of `request.time`.
10. **Immutable Field Overwrite**: User updates `/users/uid_1` changing `createdAt` or `uid`.
11. **Unverified AI Data Leak**: Normal user tries to read `/pending_ai_records/REC_1` or `list` `/pending_ai_records`.
12. **Unauthorized Approved Route & Advertisement Tampering**: Normal user tries to create, update, or delete `/approved_routes/ROUTE_001` or `/advertisements/AD_1`, or scrape `list /advertisements` without `where('isActive', '==', true)`.
13. **Advertisement Resource Poisoning**: Admin payload attempts `imageUrls` with 25 entries, >1000-char URLs, or missing server `request.time` on `createdAt`/`updatedAt`.
