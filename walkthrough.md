# Security Summary

**Reviewed Files**: 18 (backend routes, multi-agent modules, Firestore rules, and React components)
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Path Traversal & File Serving | `server/agents/imageIntelligenceAgent.ts` & `server.ts` | 29, 69 | Image asset and upload path lookups needed strict filename allowlists and root directory confinement checks. | High | Fixed | Enforced strict hex/alphanumeric regex checks, `path.basename`, `path.resolve` prefix confinement (`root + path.sep`), and `X-Content-Type-Options: nosniff`. |
| Client-Side Verification Secrets | `src/data/demoData.ts` & `src/services/store.tsx` | 82 | Private verification baseline notes were previously stored in the client bundle and `localStorage`, where finders could inspect expected answers. | High | Fixed | Moved private verification secrets exclusively to a write-only server vault (`server/agents/ownershipVerificationAgent.ts`) and removed secret persistence from `localStorage`. |
| Firestore Rules Verification Block | `firestore.rules` | 286 | Signed-in owners passing verification wrote 6 match fields (`requiresAdminReview`, `verificationFeedback`, etc.) that were blocked by `affectedKeys()` rules, while handover approval boundaries needed tightening. | High | Fixed | Updated `matches/{matchId}` update rules to explicitly permit the 6 verification update fields on `'pending' -> 'verified'` and restrict non-admin `'recovered'` transitions strictly to `existing().status == 'awaiting_handover'`. |
| Unvalidated Image URL Schemes | `src/components/ItemVisual.tsx` | 19 | Image `src` strings rendered directly into `<img>` without validating allowed URL schemes. | Medium | Fixed | Added `isSafeImageSrc` allowlisting relative `/`, `http(s)://`, and safe base64 `image/(jpeg|jpg|png|webp)` data URLs only. |
| Missing Request Schema Validation | `server.ts` | 181, 301 | Multi-agent intake and verification API routes did not strictly reject malformed or oversized candidate/question arrays before invoking Gemini. | Medium | Fixed | Added explicit server-side type, length, and bounds validation returning `400 Bad Request` on invalid payloads. |
| Agent Execution Ordering | `server/agents/orchestrator.ts` | — | Recovery Coordinator emitted running status in parallel with Ownership Verification during intake streams. | Medium | Fixed | Enforced strict sequential execution (`Agent 1 + 2` -> `Agent 3` -> `Agent 4 Ownership Verification` -> `Agent 5 Recovery Coordinator`). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server/agents/geminiClient.ts` | Loads `GEMINI_API_KEY` solely from server environment variables (`process.env.GEMINI_API_KEY`); no keys or secrets are exposed in client source or UI. |
| Private Owner Vault | `server/agents/ownershipVerificationAgent.ts` & `firestore.rules` | Owner secrets are isolated in `/reports/{reportId}/private/secret` (readable only by the verified owner or admin) and the server-only vault (`/tmp/reclaim_private_vault.json`). |
| Human-in-the-Loop Handover | `firestore.rules` & `server/agents/ownershipVerificationAgent.ts` | High AI match confidence never auto-approves ownership or jumps to recovery; verification requires `>= 70` factual recall and handover requires `awaiting_handover` approval. |
| Database Queries & Rules | `src/services/store.tsx` & `firestore.rules` | Uses parameterized Firebase SDK queries and strict Firestore schema/type/ownership validation rules deployed cleanly with zero ESLint warnings. |
| Dependency Check (`bun audit`) | `package.json` & `bun.lock` | `bun audit` flagged 2 advisories inside transitive `@grpc/grpc-js@1.9.16` (pulled in by `@firebase/firestore` for Node gRPC transport); the browser React SPA and Express JSON routes do not expose a gRPC server. |

## PoC Verification

### 1. Path Traversal on Uploaded & Sample Asset Images
#### Summary
| Field | Value |
|---|---|
| Issue Type | Path Traversal / Arbitrary File Read |
| Impact | High |
| Affected File | `server.ts:69` & `server/agents/imageIntelligenceAgent.ts:29` |
| Test Scenario | Request `GET /api/uploads/..%2Fpackage.json` or pass `imageUrl: "/src/assets/images/../../.env"` to `POST /api/ai/analyze-item`. |

#### How It Was Fixed
Both the upload download handler and the server-side image analyzer normalize filenames with `path.basename`, validate against strict allowlist regexes (`/^[a-f0-9]+\.(jpg|png|webp)$/` for uploads and `/^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/` for sample assets), and verify that `path.resolve(...)` starts with the target directory plus `path.sep`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `GET /api/uploads/..%2Fpackage.json` arrives at `server.ts:69`. | `req.params.filename` decodes to `../package.json`. |
| 2 | `path.basename` extracts `package.json`; regex `/^[a-f0-9]+\.(jpg|png|webp)$/` at `server.ts:71` rejects non-hex/`.json` names. | HTTP `400 Invalid file name` returned immediately. |
| 3 | Similarly, `imageUrl: "/src/assets/images/../../.env"` at `server.ts:104` fails `/^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/` at `imageIntelligenceAgent.ts:44`. | `resolveImageToInlinePart` returns `null`; `.env` is never read. |

#### Conclusion
**Fix Verified** - Neither upload retrieval nor Agent 1 image inspection can read files outside the designated upload or image asset directories.

---

### 2. Bypassing Human Approval or Corrupting Match State via Direct Firestore Update
#### Summary
| Field | Value |
|---|---|
| Issue Type | Improper State Transition / Authorization Bypass |
| Impact | High |
| Affected File | `firestore.rules:286` |
| Test Scenario | A signed-in non-admin user attempts to directly update a `'pending'` match document in Firestore straight to `status: 'recovered'` without admin approval. |

#### How It Was Fixed
The `matches/{matchId}` update rule separates non-admin verification updates (`incoming().status in ['pending', 'verified']`) from handover completion (`existing().status == 'awaiting_handover' && incoming().status == 'recovered'`), while locking immutable identifiers (`id`, `lostReportId`, `foundReportId`, `ownerId`, `finderId`, `createdAt`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Non-admin user sends Firestore `updateDoc` setting `status: 'recovered'` on a `'pending'` or `'verified'` match. | Rule evaluates `allow update` at `firestore.rules:286`. |
| 2 | `isAdmin()` returns `false`; rule checks non-admin branches at lines 302–315. | `'recovered'` is not in `['pending', 'verified']`, and `existing().status == 'awaiting_handover'` is `false`. |
| 3 | Both branches fail. | Firestore rejects the write with `PERMISSION_DENIED`. |

#### Conclusion
**Fix Verified** - Unapproved matches cannot jump to `recovered` status directly from the client without a verified admin first moving the match to `awaiting_handover`.

---

### 3. Client-Side Secret Leakage During Blind Ownership Verification
#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Data Exposure |
| Impact | High |
| Affected File | `server/agents/ownershipVerificationAgent.ts:15` & `src/services/store.tsx:82` |
| Test Scenario | A claimant submits incorrect verification answers on a demo or newly reported lost item while inspecting browser `localStorage`, bundled JS, and the API response. |

#### How It Was Fixed
Demo secrets and user-submitted `privateDetails` were removed from `src/data/demoData.ts` and `localStorage` in `src/services/store.tsx`, and instead persist solely inside the server-side vault (`registerPrivateSecret` / `DEMO_PRIVATE_SECRETS`). Agent 4 (`evaluateOwnershipAnswers`) checks answers on the server and returns only pass/fail status, score, and non-disclosing feedback.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User opens DevTools `localStorage` or inspects client JS bundle. | No `secrets` map or demo secret strings exist in client code or storage. |
| 2 | Claimant sends wrong answers to `POST /api/ai/orchestrate-verification/stream`. | Server resolves expected secret internally via `resolvePrivateSecret` (`ownershipVerificationAgent.ts:60`). |
| 3 | `evaluateOwnershipAnswers` validates score `< 70`, sets `passed: false`, and redacts protected details (`ownershipVerificationAgent.ts:202`). | Response returns non-disclosing feedback without leaking expected answers. |

#### Conclusion
**Fix Verified** - Private ownership secrets never reach the browser bundle, `localStorage`, or failed verification responses.

---

### 4. Untrusted Image URI Scheme Injection in Item Cards
#### Summary
| Field | Value |
|---|---|
| Issue Type | Untrusted URI Scheme Rendering |
| Impact | Medium |
| Affected File | `src/components/ItemVisual.tsx:19` |
| Test Scenario | A report or cached state contains an untrusted `imageUrl` such as `javascript:alert(1)` or `data:text/html;base64,...`. |

#### How It Was Fixed
Added `isSafeImageSrc(url)` in `ItemVisual.tsx`, which permits only single-leading-slash relative URLs, `http://`/`https://` URLs, or strict raster image base64 URLs (`image/jpeg`, `image/jpg`, `image/png`, `image/webp`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `ItemVisual` receives `src="javascript:alert(1)"` or `src="data:text/html;base64,..."`. | Component runs `isSafeImageSrc(src)` at `ItemVisual.tsx:47`. |
| 2 | `isSafeImageSrc` returns `false`. | `<img>` tag is never mounted; fallback category icon card renders safely instead. |

#### Conclusion
**Fix Verified** - Untrusted URI schemes cannot be rendered into `<img>` elements anywhere in the dashboard or match cards.
