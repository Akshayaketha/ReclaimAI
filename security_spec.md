# RECLAIM AI Security Specification

## 1. Data Invariants
1. A public `Report` document must never contain private identifying details (`privateDetails`) or user PII (`email`, `phone`).
2. `reports/{reportId}/private/{secretDoc}` is readable ONLY by its `ownerId` (`request.auth.uid`) or a verified admin (`isAdmin()`). Finders and other campus users are strictly denied read access.
3. Every `Report` creation must bind `reporterId == request.auth.uid` and enforce `createdAt == request.time` and `updatedAt == request.time`.
4. Every `MatchRecord` creation must verify that both `lostReportId` and `foundReportId` exist in `/reports` (`exists(...)`), and enforce bounded arrays (`matchingAttributes.size() <= 10`, `verificationQuestions.size() <= 5`).
5. `MatchRecord` updates follow tiered action-based locking: once `status == 'recovered'`, non-admin updates are blocked (terminal state locking).
6. `VerificationAttempt` documents in `/matches/{matchId}/attempts/{attemptId}` require the parent `/matches/{matchId}` to exist (`get(...)`), bind `claimantId == request.auth.uid`, and cap `answers.size() <= 5`.
7. `notifications` and `agentLogs` are strictly scoped to `userId == request.auth.uid` on both single-document reads and `list` queries (`resource.data.userId == request.auth.uid`).
8. Admins cannot be self-assigned via client writes to `/admins/{uid}`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Shadow Field Injection on Report**: `{ ..., isAdmin: true, verifiedOwner: true }` -> Rejected by `hasOnly(...)` in `isValidReport`.
2. **Identity Spoofing on Report**: `{ ..., reporterId: "other-user-uid" }` -> Rejected by `data.reporterId == request.auth.uid`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a report -> Rejected by `isVerifiedUser()`.
4. **Finder Reading Private Secret**: Finder (`uid_finder`) calls `get` on `reports/lost_1/private/secret` -> Rejected because `existing().ownerId != request.auth.uid` and `!isAdmin()`.
5. **Unbounded Array / Denial of Wallet**: `MatchRecord` with `matchingAttributes` of 50 elements or 200KB string -> Rejected by `.size() <= 10` and string `.size() <= 1500`.
6. **Path ID Poisoning**: Creating `/reports/invalid$id!with*spaces` -> Rejected by `isValidId(reportId)`.
7. **Orphaned Match Creation**: Creating `/matches/m1` referencing non-existent `lostReportId` -> Rejected by `exists(/databases/$(database)/documents/reports/$(incoming().lostReportId))`.
8. **Terminal State Bypass**: Updating a `MatchRecord` whose `existing().status == 'recovered'` as non-admin -> Rejected by terminal state lock.
9. **Immortal Timestamp Forgery**: Creating a report with backdated `createdAt` (`"2020-01-01"`) instead of `request.time` -> Rejected by `data.createdAt == request.time`.
10. **Cross-User Notification Scraping**: Listing `/notifications` without `where('userId', '==', uid)` -> Rejected by `allow list: if isSignedIn() && resource.data.userId == request.auth.uid`.
11. **Self-Assigned Admin Privilege Escalation**: Writing `/admins/{myUid}` with `{ uid: myUid, role: "admin" }` -> Rejected by `allow write: if false;`.
12. **Spoofed Admin Email without Verification**: Request with `token.email == "akshuketha0408@gmail.com"` and `email_verified: false` -> Rejected by `request.auth.token.email_verified == true`.
