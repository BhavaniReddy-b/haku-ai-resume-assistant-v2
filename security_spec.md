# Haku AI Resume Assistant — Security Specification

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/users/{userId}` belongs exclusively to `userId == request.auth.uid`. Every document in `/resumes/{resumeId}` and `/analyses/{analysisId}` must have `ownerId == request.auth.uid`.
2. **Verified Email Mandate**: Standard reads and writes require an authenticated user with `request.auth.token.email_verified == true`.
3. **Immutable Ownership & Creation Time**: `uid`, `ownerId`, and `createdAt` cannot be modified after document creation.
4. **Temporal Integrity**: `createdAt` and `updatedAt` must strictly equal `request.time` on creation, and `updatedAt` must equal `request.time` on updates.
5. **Bounded Payloads**: All strings and arrays have explicit upper bounds to prevent storage exhaustion and ensure consistent schema shape.
6. **Zero Ghost Fields**: `keys().hasAll(...)` and `keys().hasOnly(...)` on creation, plus `affectedKeys().hasOnly(...)` on updates, prevent shadow/extra fields.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Resume Read**: `GET /resumes/res_1` with `auth: null` -> `PERMISSION_DENIED`.
2. **Cross-User Profile Spoof**: `CREATE /users/victim_uid` with `auth.uid == 'attacker_uid'` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: `CREATE /resumes/res_1` with `email_verified: false` -> `PERMISSION_DENIED`.
4. **Owner Spoofing on Resume Create**: `CREATE /resumes/res_1` with `ownerId: 'other_uid'` -> `PERMISSION_DENIED`.
5. **Ghost Field Injection (Shadow Update)**: `UPDATE /users/u1` adding `{ isAdmin: true }` -> `PERMISSION_DENIED`.
6. **Oversized Document ID Poisoning**: `CREATE /resumes/` with 300-char ID or invalid chars (`../`) -> `PERMISSION_DENIED`.
7. **Timestamp Forgery on Create**: `CREATE /analyses/a1` with client-supplied past `createdAt` -> `PERMISSION_DENIED`.
8. **Immutable Owner Tampering**: `UPDATE /resumes/res_1` attempting to change `ownerId` -> `PERMISSION_DENIED`.
9. **Blanket List Query Bypass**: `LIST /resumes` without `where('ownerId', '==', auth.uid)` -> `PERMISSION_DENIED`.
10. **Out-of-Range ATS Score**: `CREATE /analyses/a1` with `atsScore: 150` or `atsScore: "high"` -> `PERMISSION_DENIED`.
11. **Array Type Poisoning**: `CREATE /resumes/res_1` with `technicalSkills: [12345]` -> `PERMISSION_DENIED`.
12. **Immutable Analysis Tampering**: `UPDATE /analyses/a1` (analyses are append-only historical records; only create/read/delete by owner) -> `PERMISSION_DENIED`.

## 3. Test Runner
See `/firestore.rules.test.ts` for the automated verification suite covering all 12 adversarial payloads.
