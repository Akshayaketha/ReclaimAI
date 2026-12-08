/**
 * Security Rule Verification Matrix for RECLAIM AI
 * Maps each of the Dirty Dozen attack payloads from security_spec.md
 * to the Firestore rule expression that denies it.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Report',
    collection: '/reports/{reportId}',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isValidReport() keys().hasOnly([...])'
  },
  {
    id: 2,
    name: 'Identity Spoofing on Report',
    collection: '/reports/{reportId}',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().reporterId == request.auth.uid'
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    collection: '/reports/{reportId}',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isVerifiedUser() -> request.auth.token.email_verified == true'
  },
  {
    id: 4,
    name: 'Finder Reading Private Secret',
    collection: '/reports/{reportId}/private/{secretDoc}',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isAdmin() || existing().ownerId == request.auth.uid; allow list: if false;'
  },
  {
    id: 5,
    name: 'Unbounded Array / Denial of Wallet',
    collection: '/matches/{matchId}',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'matchingAttributes.size() <= 10 && verificationQuestions.size() <= 5'
  },
  {
    id: 6,
    name: 'Path ID Poisoning',
    collection: '/reports/{reportId}',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(reportId) -> ^[a-zA-Z0-9_\\-]+$ and size <= 128'
  },
  {
    id: 7,
    name: 'Orphaned Match Creation',
    collection: '/matches/{matchId}',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'exists(/reports/$(incoming().lostReportId)) && exists(/reports/$(incoming().foundReportId))'
  },
  {
    id: 8,
    name: 'Terminal State Bypass',
    collection: '/matches/{matchId}',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: "existing().status != 'recovered' on non-admin updates"
  },
  {
    id: 9,
    name: 'Immortal Timestamp Forgery',
    collection: '/reports/{reportId}',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time && incoming().updatedAt == request.time'
  },
  {
    id: 10,
    name: 'Cross-User Notification Scraping',
    collection: '/notifications/{notificationId}',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'allow list: if isVerifiedUser() && (isAdmin() || existing().userId == request.auth.uid)'
  },
  {
    id: 11,
    name: 'Self-Assigned Admin Privilege Escalation',
    collection: '/admins/{uid}',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'allow write: if false;'
  },
  {
    id: 12,
    name: 'Spoofed Admin Email without Verification',
    collection: '/reports/{reportId}',
    expectedOutcome: 'PERMISSION_DENIED',
    enforcedBy: 'isAdmin() requires isVerifiedUser()'
  }
];
