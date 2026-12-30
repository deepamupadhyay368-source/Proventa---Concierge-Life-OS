# PROVENTA — Master Backend Completion Report (Prompt 1 of 2)

**Date:** 2026-12-30  
**Worktree:** `C:\Users\Deepam\.gemini\antigravity\scratch\proventa-wt-stage2d-p1`  
**Branch:** `feat/proventa-master-p1-foundation`  
**HEAD (Unchanged — No Commit Created):** `537f9c51c46fb1ee5a7302fd8cd0ddfa39aa20b3`  
**Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (**UNTOUCHED**)  
**Final Verdict:** **`PASS WITH CONDITIONS`**  
*(Backend core, security fixes, Property Intelligence, and operational adapters are implemented and verified locally for controlled staging/free-beta. The platform is **NOT** declared Production-ready: live external integrations, native PostgreSQL 18 DR rehearsal, remaining npm advisories, 2 pre-existing test-mock drift failures, licensed Gujarat datasets, VAPT, and legal/DPDP/CA sign-off remain open.)*

---

## 1. Existing Backend Modules Reused (Not Rebuilt)
- **Authentication & Identity (`src/lib/auth/*`, `src/app/api/auth/*`):** Credentials, Pass Key (rate-limited, timing-safe bcrypt), session management, password/auth-key recovery, Google/Apple/Entra OIDC (`PKCE`, `state`, `email_verified`, admin auto-link block).
- **Authorisation & RBAC (`src/lib/auth/session.ts`):** `requireSuperAdmin`, `requireAnyRole`, `requireModerator`, `requireAuth`, and explicit role checks verified across **all** `src/app/api/admin/**` routes (zero unguarded admin routes found).
- **Membership, Entitlements & Payments (`src/lib/membership/*`, `src/lib/entitlements.ts`, `src/app/api/membership/*`, `src/app/api/webhooks/razorpay/route.ts`):** Canonical `Essential`/`Family`/`Premium` pricing, order/ownership/signature verification, amount-mismatch rejection (`400`), renewal replay guard, and refund idempotency/`409` conflict guard.
- **Property OS & Reports (`src/app/api/real-estate/property-os/*`, `src/app/api/real-estate/reports/*`):** Passport CRUD, soft-delete, expenses/leases/maintenance/timeline, linked `valuationHistory`, path-traversal protection, hydrated PDF generation & ownership-isolated downloads.
- **Property & Data Intelligence (`src/lib/valuation-intelligence/*`, `src/lib/risk-intelligence/*`, `src/lib/data-intelligence/*`):** 12-factor framework (omitted → `INSUFFICIENT_DATA`/`null`, `PROPOSED` infra capped at `50`, Legal separated as risk gate, Factor 11 indicative), 5 valuation methodologies + reconciliation, `AVM_ELIGIBLE_TRANSACTION_WHERE`, canonical deed identity/dedup/amendment chains, Jantri statutory-floor separation, GujRERA statewide-ready foundation, human-review workflow.
- **Storage, AV, Email & Health (`src/lib/storage/r2.ts`, `src/lib/security/malware-scanner-adapter.ts`, `src/lib/email/sender.ts`, `src/app/api/health/route.ts`):** Zero-AWS R2 client (`amazonaws.com` blocked), fail-closed HTTPS/HMAC AV adapter, XSS-escaped PROVENTA email templates, non-secret degraded health probe (`503` on DB loss).
- **Stage F.1.2 DR Tooling (Preserved Uncommitted):** `scripts/db-backup.sh`, `scripts/db-restore.sh`, `scripts/verify-backup.ts`, `tests/stage-f/backup-verification.test.ts`, `PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md`, `PROVENTA_STAGE_F_POSTGRESQL_DR_QUALIFICATION_REPORT.md`.

---

## 2. New Implementation & Defects Fixed in This Run
1. **P0 — Closed Membership Self-Upgrade / Entitlement Bypass (`PATCH /api/customer/profile`):**
   - Previously accepted `membershipPlan` (`SELECT`/`PRIVATE`/`RESERVE`) directly from authenticated customers and even created profiles with `membershipStatus: 'ACTIVE'` without payment verification.
   - Removed `membershipPlan` from `updateProfileSchema`, enabled `.strict()` (returns **`422`** on unexpected/privileged fields), and set profile-creation defaults to `membershipPlan: 'SELECT', membershipStatus: 'PENDING'`.
2. **P1 — Fixed Unauthenticated `500` → `401` & Raw Error Leaks on 6 Customer Routes:**
   - Added `isAppError(error)` handling returning `error.statusCode` (`401` when unauthenticated) and safe generic `500` messages on:
     - `src/app/api/customer/data-export/route.ts`
     - `src/app/api/customer/delete/route.ts`
     - `src/app/api/customer/export/route.ts`
     - `src/app/api/customer/payments/route.ts`
     - `src/app/api/customer/support/route.ts`
     - `src/app/api/customer/preferences/route.ts` (`POST`/`DELETE`)
3. **P1 — Atomic DPDP Account Erasure (`POST /api/customer/delete`):**
   - Wrapped `auditLog.create`, `securityEvent.create`, `user.update`, and `session.deleteMany` inside a single `db.$transaction([...])`.
4. **P1 — Unified Fail-Closed External AV Readiness Gate Across All 4 Upload Routes:**
   - `src/app/api/storage/upload-url/route.ts` and `src/app/api/real-estate/property-os/documents/route.ts` already enforced `getMalwareScannerReadiness(process.env).scannerOperational`.
   - Upgraded `src/app/api/real-estate/valuation/cases/[id]/documents/route.ts` and `src/app/api/real-estate/risk/investigations/[id]/documents/route.ts` to enforce the exact same `scannerOperational` check (HTTPS endpoint + ≥16-char HMAC webhook secret) alongside their feature flags (`HTTP 503` otherwise).
5. **New Automated Test Suite:** Added `tests/master/master-backend-closure.test.ts` (6 tests covering P0 self-upgrade block, `PENDING` default, `401` on all 6 customer endpoints, atomic `$transaction` erasure, and unified AV `503` gates on Valuation & Risk routes).

---

## 3. Complete Modified & New File List (All Uncommitted)

**Preserved from Stage F.1.2 (6 tracked files):**
- `scripts/db-backup.sh`
- `scripts/db-restore.sh`
- `scripts/verify-backup.ts`
- `tests/stage-f/backup-verification.test.ts`
- `PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md`
- `PROVENTA_STAGE_F_POSTGRESQL_DR_QUALIFICATION_REPORT.md`

**Modified in Master Backend Completion (9 tracked files):**
- `src/app/api/customer/profile/route.ts`
- `src/app/api/customer/delete/route.ts`
- `src/app/api/customer/data-export/route.ts`
- `src/app/api/customer/export/route.ts`
- `src/app/api/customer/payments/route.ts`
- `src/app/api/customer/support/route.ts`
- `src/app/api/customer/preferences/route.ts`
- `src/app/api/real-estate/valuation/cases/[id]/documents/route.ts`
- `src/app/api/real-estate/risk/investigations/[id]/documents/route.ts`

**Total diff stat:** `15 files changed, 413 insertions(+), 254 deletions(-)`

**New untracked files added in this run:**
- `tests/master/master-backend-closure.test.ts`
- `PROVENTA_MASTER_BACKEND_COMPLETION_REPORT.md`

*(Pre-existing untracked E.0 / consolidated E.1 / F.1 / F.1.2 reports preserved untouched.)*

---

## 4. Database & Migration Status
- **Committed Prisma migrations:** **18** additive migrations (`20260916000000_init` through `20261229_stageb_reconcile_historical_drift` + `20261229_stage_e1_gujrera_intelligence_foundation`).
- **New migrations added in this run:** **0** (no schema changes required).
- **Zero Production DB access/migrations.** Staging DB was not re-queried during this local audit.
- **Last verified staging counts (reused from Stage E.1):** `sources: 3`, `projectsGJ: 0`, `developersGJ: 0`, `disclosures: 0`, `batches: 0`, `regulatoryEvents: 0`, `eligibleDeeds: 0`.

---

## 5. API Completion Matrix (265 Inventoried `route.ts` Files)

| API Group | Auth / RBAC | Validation & Error Handling | Operational State |
|---|---|---|---|
| `/api/admin/**` (incl. `avm`, `evidence`, `gujrera`, `research`, `research-lab`, `marketplace`, `system`, `overview`, `analytics`) | **PASS** — all routes verified to invoke `requireSuperAdmin`, `requireAnyRole`, `requireModerator`, or `getSession` + explicit role check | Zod + audit logging (prior Stage D/E.1 verified) | **PASS** (RBAC live-verified in Stage D; unit-verified in Stage E.1) |
| `/api/auth/**` (credentials, Pass Key, recovery, email/phone OTP, OAuth status) | **PASS** — rate-limited Pass Key, PKCE/state/verified-email OIDC | Zod + security events | **PASS WITH CONDITIONS** (live OAuth callbacks pending target env) |
| `/api/customer/**` (`profile`, `delete`, `data-export`, `export`, `payments`, `preferences`, `support`, `notifications`, `valuations`) | **PASS** — P0 `membershipPlan` self-upgrade blocked (`422`); all 6 routes now return `401` on unauth | Atomic `$transaction` DPDP erasure; safe `500` responses | **PASS** |
| `/api/membership/**` & `/api/webhooks/razorpay` | **PASS** — order existence (`404`), ownership (`403`), HMAC (`400`) | Amount mismatch (`400`), renewal replay guard, refund idempotency/`409` | **PASS WITH CONDITIONS** (live Razorpay Test→Live keys pending) |
| `/api/real-estate/property-os/**` | **PASS** — owner-isolated (`403`), path traversal blocked (`400`) | Full CRUD + `valuationHistory` | **PASS WITH CONDITIONS** (uploads fail-closed `503` pending AV) |
| `/api/real-estate/valuation/**` & `/api/real-estate/risk/**` | **PASS** — owner-isolated (`403`/`401`) | 12-factor, 5 methodologies, 3-deed threshold, asking-only abstention, unified AV `503` gate | **PASS WITH CONDITIONS** (licensed deeds/Jantri + AV pending) |
| `/api/real-estate/reports/**` & `/api/price/**` | **PASS** — owner-isolated (`403`/`401`) | Hydrated PDF (`%PDF-`, `SHA-256`) | **PASS** (Stage D live PDF `14,501` B reused) |
| `/api/real-estate/market`, `/api/projects`, `/api/real-estate/projects/compare` | Public read, visibility-gated (`isPubliclyVisible: true`) | `INSUFFICIENT_DATA` / `'UNSPECIFIED'` honesty rules | **PASS WITH CONDITIONS** (data density limited on staging) |
| `/api/storage/**` (`upload-url`, `download-url`, `delete`) | **PASS** — `requireAuth` + `assertKeyAccess` | `upload-url` fail-closed `503` on AV; zero-AWS R2 client | **PASS WITH CONDITIONS** (R2 + AV credentials pending) |
| `/api/health` | Public non-secret probe | DB timeout `3000ms`, degrades to `503` | **PASS** |

---

## 6. Integration Completion Matrix

| Integration | Code Status | Live Status | Reason / Prerequisite |
|---|---|---|---|
| Google OAuth (OIDC) | Complete (PKCE, `state`, `email_verified`, no admin auto-link) | **BLOCKED (External)** | Target-env client credentials & callback URIs |
| Email (SMTP / Resend) | Complete (`escapeHtml()` XSS fix, PROVENTA branding) | **BLOCKED (External)** | `proventa.in` SPF/DKIM/DMARC & provider creds |
| Razorpay Payments & Webhooks | Complete (HMAC, amount check, replay & refund guards) | **TEST_MODE_ONLY** | Sandbox Test Mode rehearsal → live KYC approval |
| Cloudflare R2 Storage | Complete (zero-AWS `r2.ts`, blocks `amazonaws.com`) | **BLOCKED (External)** | `CLOUDFLARE_ACCOUNT_ID`, `R2_*` bucket/tokens |
| External Antivirus Adapter | Complete (unified `503` across **all 4** upload routes) | **FAIL_CLOSED_DISABLED** | HTTPS scanner URL + `>=16`-char HMAC secret |
| Health & Monitoring | Complete (`GET /api/health` flags + `503` degradation) | **PASS** | Ready for uptime monitor attachment |
| PostgreSQL Backup / Restore | Complete & hardened (Stage F.1.2, `bash -n` exit `0`) | **BLOCKED (Environment)** | Missing PG 18 client tools / Docker daemon stopped / no empty disposable DB |

---

## 7. Exact Test & Verification Results (This Run)

| Check | Exact Command | Result | Exit Code |
|---|---|---|---|
| Master + Stage D + E.1 + F suites | `.\node_modules\.bin\vitest.cmd run tests/master/ tests/stage-f/ tests/stage-e1/ tests/stage-d/ tests/stage-a1/ tests/stage-b/` | **5/5 files matched, 42/42 tests PASSED** (`8.30s`; `stage-d` 12/12, `stage-f` 9/9, `stage-e1` 8/8, `master-backend-closure` 6/6, `master-security-and-integration` 7/7) | **`0`** |
| TypeScript check | `.\node_modules\.bin\tsc.cmd --noEmit` | **0 errors** (`16s`) | **`0`** |
| Affected upload/verification tests | `.\node_modules\.bin\vitest.cmd run tests/data-intelligence/stage4e-live-connectors.test.ts tests/integration/unified-intelligence-integration.test.ts tests/security/launch-readiness-independent-audit.test.ts` | **2/3 files passed** (`unified-intelligence` **4/4**, `launch-readiness` **21/21**); **`stage4e-live-connectors` 12/14 — 2 pre-existing mock-drift failures** (see §8) | `1` |
| Static API scan (AWS / TODO / admin auth) | `git grep` + PowerShell route audit | **0** AWS runtime imports, **0** `TODO`/`FIXME`/stubs in core APIs, **0** unguarded `/api/admin/**` routes | **`0`** |
| Reused (unchanged code; **not re-run**) | Stage F.1.2 Git Bash `bash -n`, `verify-backup.ts` CLI smoke test, `d467996` `next build --webpack` (`331/331` pages), Stage D E2E (`40/40`), Stage E.1 DB round-trip (`9/9`) | Previously PASSED | *(prior)* |

*(Note: `tests/stage-a1/` and `tests/stage-b/` directories did not match glob paths in this checkout. Non-fatal Vite CJS/ESM config warning on `vitest.config.ts` persists.)*

---

## 8. Remaining Defects
1. **Pre-existing test-mock drift (`tests/data-intelligence/stage4e-live-connectors.test.ts`, 2/14 failed):**
   - `applyHumanReviewDecision` (`src/lib/data-intelligence/connectors/live-extraction-runner.ts:553`) queries `db.projectCandidate.findUnique(...)` (added in Stage 2C.2), which is missing from the older test file's Prisma mock (`TypeError: Cannot read properties of undefined (reading 'findUnique')`). Also caused the subsequent `FLAG -> APPROVE` route test to return `400` instead of `200`. **Not caused by this run's edits**; should be updated in a targeted test-mock fix.
2. **Remaining Production npm advisories (from `d467996`):** `0 critical`, `5 high` (`zod` 3→4 migration across 64 files; unused `@react-email/render` chain), `8 moderate`.
3. **DPDP export completeness (low):** `GET /api/customer/data-export` exports account, profile, tasks, policy acceptances, and privacy requests; consider adding `PropertyPassport`, `ValuationCase`, and `RealEstateReport` metadata in Prompt 2 / pre-launch DPDP review.

---

## 9. External Dependencies
- PostgreSQL 18.x client tooling (`pg_dump`, `pg_restore`, `psql`) or started Docker Engine + isolated empty disposable database.
- Cloudflare R2 bucket & API tokens (zero AWS).
- External antivirus scanning endpoint (HTTPS + ≥16-char HMAC secret; e.g., self-hosted ClamAV bridge or managed AV).
- Google OAuth client credentials & exact redirect URIs; SMTP/Resend credentials & `proventa.in` SPF/DKIM/DMARC DNS records.
- Razorpay Test Mode → Live KYC credentials; `NEON_API_KEY` + `NEON_STAGING_PROJECT_ID` (optional Neon branching drill).
- Lawful Gujarat property datasets (IGR Gujarat MoU / licensed aggregator + official Jantri Gazette schedules + authorised GujRERA feeds).
- Independent external grey-box VAPT & legal/DPDP/CA sign-off.

---

## 10. Database DR Qualification Status (Phase E)
- **Local host tooling verified (read-only):** `winget` present (`C:\Users\Deepam\AppData\Local\Microsoft\WindowsApps\winget.exe`), `docker.exe` present (daemon stopped, untouched), `pg_dump` / `pg_restore` / `psql` **absent**.
- **Safe path to PostgreSQL 18 client tools (requires explicit approval — NOT executed):**
  1. **Option A (Recommended, minimal footprint):** Run the hardened scripts (`scripts/db-backup.sh`, `scripts/db-restore.sh`, `scripts/verify-backup.ts`) on a Linux CI runner or WSL/container with `postgresql-client-18` (and `age`, `sha256sum`) targeting an isolated empty disposable Neon staging branch or ephemeral `postgres:18-alpine` DB. *(Best matches POSIX `PGPASSFILE` `0600` permission checks.)*
  2. **Option B (Local Windows + Docker):** With approval, start Docker Desktop, run an ephemeral `postgres:18-alpine` container solely for `pg_dump`/`pg_restore` + empty disposable target DB (zero AWS, ₹0).
  3. **Option C (Native Windows client):** With approval, install PostgreSQL 18 client tools via `winget` (note POSIX `stat` mode `600`/`400` check in `.sh` scripts requires running inside Git Bash/WSL/Linux).
- **Status:** Hardened scripts ready & unit-tested; **live native rehearsal BLOCKED; RPO/RTO NOT YET MEASURED.**

---

## 11. Production-Readiness Limitations
- Do **not** declare full commercial Production readiness yet: live native DR rehearsal, external AV + R2, Zod 3→4 & Resend/unused `@react-email/render` remediation, VAPT, live OAuth/email/Razorpay rehearsals, lawful Gujarat datasets, and legal/DPDP/CA approvals remain open.

---

## 12. Recommended Next Actions (Before Master Prompt 2 / Release)
1. Review and approve committing the 15 modified tracked files + new test/reports (do not commit automatically).
2. Fix the 2 pre-existing `db.projectCandidate` mock-drift failures in `tests/data-intelligence/stage4e-live-connectors.test.ts`.
3. Run a fresh `next build --webpack` after the 9 API route edits prior to staging release.
4. Approve Option A or B for PostgreSQL 18 client tools + empty disposable DB to complete live Stage F DR rehearsal and measure actual RPO/RTO.
5. Schedule the Zod 3→4 + unused `@react-email/render` cleanup pass and obtain external AV/R2/OAuth/email/Razorpay credentials.
6. Await explicit approval before starting **Master Prompt 2**.

---

## Safety Confirmation
- Zero AWS · **₹0** spend · Zero software installed · Zero Docker started · Zero DB connections/created branches/Production access.
- Zero pushes, merges, deployments, env/DNS changes, or commits created.
- All 6 Stage F.1.2 modified tracked files and all prior untracked reports preserved.
- Single primary agent only; Master Prompt 2 has **not** been started.
