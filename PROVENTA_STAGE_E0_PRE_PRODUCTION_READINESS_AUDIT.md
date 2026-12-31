# PROVENTA — STAGE E.0: PRE-PRODUCTION READINESS AUDIT

**Date:** 2026-12-29  
**Worktree:** `C:\Users\Deepam\.gemini\antigravity\scratch\proventa-wt-stage2d-p1`  
**Branch:** `feat/proventa-master-p1-foundation`  
**Immutable Stage D HEAD:** `82d5eed2b134f87156cc48d903f6dddbba97a0bb` (clean prior to E.0 report creation)  
**Immutable Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (untouched)  
**Audit Scope:** Read-only readiness audit of 8 pre-Production areas + Gujarat lawful data strategy.  
**Safety Compliance:** Single primary agent · Zero application code modified · Zero builds/tests re-run · Zero Production DB connections/migrations/writes · Zero pushes/merges/deploys/env/domain changes · Zero AWS (`package.json` scan returned 0 matches for `aws`, `@aws-sdk`, or `s3`) · **₹0** spend.

---

## Executive Readiness Summary

| # | Readiness Area | Operational State | Zero-Cost Local? | Blocks Controlled Pre-Prod? | Blocks Production Launch? |
|---|---|---|---|---|---|
| 1 | PostgreSQL native backup & restore (`pg_dump`/`pg_restore`) | **PARTIAL / UNREHEARSED NATIVELY** | **Yes** (once PG CLI tools or Docker running) | No | **YES** |
| 2 | Cloudflare R2 object storage | **CODE READY / UNCONFIGURED** | **No** (needs CF account & bucket; free tier available) | Conditional (only if binary storage tested) | **YES** (if document uploads enabled) |
| 3 | External antivirus & fail-closed uploads | **FAIL-CLOSED (`HTTP 503`) / UNPROVISIONED** | **Yes (self-hosted ClamAV bridge)** once Docker/host ready | No (uploads intentionally off) | **YES** (for enabling uploads; **No** if uploads stay disabled) |
| 4 | Gujarat registered deeds & Jantri data | **PIPELINE READY / `0` LIVE DEEDS** | **Partial** (public RERA/infra/gazette metadata only) | No (honest abstention works) | **YES** (for empirical market valuation claims) |
| 5 | Razorpay sandbox/live integration | **TEST-MODE HARDENED / UNVERIFIED LIVE** | **No** (requires Razorpay sandbox account/keys) | Conditional (free reports unaffected) | **YES** (for paid membership checkout) |
| 6 | OAuth, SMTP/Resend & outbound comms | **CODE READY / UNVERIFIED + LEGACY COPY** | **Partial** (template cleanup is zero-cost) | Conditional (credentials login works) | **YES** (for OAuth, password reset & transactional emails) |
| 7 | Independent VAPT & security assurance | **INTERNAL CONTROLS VERIFIED / NO EXTERNAL VAPT** | **No** (independent external engagement) | No | **YES** |
| 8 | Legal, statutory & business compliance | **DISCLAIMERS PRESENT / NO LEGAL SIGN-OFF** | **No** (counsel review required) | No | **YES** |

---

## Detailed Audit of All Eight Readiness Areas

### 1. PostgreSQL Native Backup & Restore Capability
- **Existing implementation:** `scripts/db/bootstrap-fresh-db.mjs` (126 lines, fail-closed guards against prod hosts `ep-gentle-butterfly-b3rhjylc`/`neon-aqua-coin` and non-empty DBs; creates both non-Prisma indexes `registry_properties_active_normalizedAddressKey_uq` and `idx_property_tx_avm_eligibility`).
- **Existing test evidence:** Prior Stage B.1 logical 7-table 17-row wipe-to-0 + topological restore (`SHA256_EXACT_MATCH: true`); Stage B.1 empty PG 18.7 bootstrap (`198` tables, `17` migrations aligned); Stage C.1 independent 17-migration audit (`0` data-mutation/routine side effects).
- **Current operational state:** Host machine check confirms `pg_dump: NOT FOUND`, `pg_restore: NOT FOUND`, `psql: NOT FOUND`; `docker.exe` is installed (`C:\Program Files\Docker\Docker\resources\bin\docker.exe`) but stopped/unavailable previously.
- **Missing:** Native `pg_dump --format=custom` / `pg_restore` binary backup-and-restore rehearsal on a disposable staging clone, plus written RPO/RTO runbook verification.
- **Zero-cost local?** Yes — once PostgreSQL client tools are installed or a CI runner/container runs `pg_dump`/`pg_restore` against a disposable database.
- **Required external action:** Run native binary dump/restore rehearsal against a disposable clone (e.g. Neon branch or ephemeral PG container) and record checksum + row-count + FK-integrity parity.
- **Risks:** Unverified binary restore timing, extension/role portability, or silent schema/index drift under real disaster recovery.
- **Acceptance criteria:** `pg_dump -Fc` exits `0`, restores cleanly via `pg_restore` into an empty disposable DB, row counts and SHA-256 checksums match 100%, both custom indexes exist, and RPO/RTO timings are logged.
- **Blocking:** Blocks **Production launch** (not controlled pre-prod).

### 2. Cloudflare R2 Object Storage Readiness
- **Existing implementation:** `src/lib/storage/r2.ts` (365 lines) implements standard SigV4 presigned `PUT`/`GET`, `HEAD`, and `DELETE` using **only Node.js built-in `node:crypto` and `fetch`**. Explicitly rejects any `amazonaws.com` endpoint (`PROHIBITED_AWS_ENDPOINT`). Zero AWS SDK/packages in `package.json`. CSP allows `r2.cloudflarestorage.com`.
- **Existing test evidence:** Verified in Stage C/D CSP checks (`r2.cloudflarestorage.com` allowed) and code inspection; no live R2 bucket upload/download test has been run.
- **Current operational state:** Unconfigured (`STORAGE_PROVIDER`, `CLOUDFLARE_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_ENDPOINT` present in `.env.example` only; `generatePresignedUploadUrl` fails closed with `HTTP 503 STORAGE_NOT_CONFIGURED`).
- **Missing:** Provisioned Cloudflare R2 private bucket, scoped API token, CORS policy (if direct browser PUT is used), and lifecycle/retention rules.
- **Zero-cost local?** No (requires Cloudflare account setup; R2 includes a free tier, no spend needed for initial verification if owner approves account activation).
- **Required external action:** Create private R2 bucket (zero public access), configure scoped preview/staging & prod tokens separately, test presigned PUT/HEAD/GET/DELETE round-trip and expiry.
- **Risks:** Misconfigured public bucket exposure, overly broad API tokens, or CORS failure on browser uploads.
- **Acceptance criteria:** Presigned PUT succeeds for allowed MIME types, anonymous direct GET returns `403`, authenticated presigned GET matches SHA-256, expired URL fails, DELETE removes object, and zero AWS endpoints exist.
- **Blocking:** Blocks Production launch **if file storage/uploads are enabled**.

### 3. External Antivirus Integration & Fail-Closed Upload Workflow
- **Existing implementation:** `src/lib/security/malware-scanner-adapter.ts` (275 lines) supports `CLAMAV_BRIDGE` or `MANAGED_CLOUD_AV`. Enforces HTTPS-only endpoint, `>=16`-char `PROVENTA_AV_WEBHOOK_SECRET`, HMAC-SHA256 `X-Proventa-Signature` (`timingSafeEqual`), 15 MB cap, MIME allow-list (`pdf`, `png`, `jpeg`, `webp`), PDF magic bytes + active-script rejection, EICAR pre-screen, retry/timeout quarantine, and explicit upload feature flags (`VALUATION_UPLOADS_ENABLED`, `RISK_UPLOADS_ENABLED`).
- **Existing test evidence:** Stage A/B/C/C.1/D unit tests (`property-os-document-av.test.ts` `6/6 PASS`) and live E2E (`POST /api/real-estate/property-os/documents` → `HTTP 503 UPLOADS_DISABLED_PENDING_EXTERNAL_AV`, `docsAfter=0`; legacy `ADD_DOCUMENT` rejects path traversal with `400`).
- **Current operational state:** Fail-closed (`HTTP 503`). `clamscan` and `clamd` are **NOT FOUND** locally.
- **Missing:** Operational HTTPS external AV service (`PROVENTA_AV_SCANNER_URL`, `PROVENTA_AV_WEBHOOK_SECRET`), signature-verified test harness, and quarantine storage/alert workflow.
- **Zero-cost local?** Yes for **design/testing** via a self-hosted ClamAV HTTP bridge container (when Docker/Linux host is available); external HTTPS hosting is needed for Vercel serverless environments.
- **Required external action:** Deploy/provision an approved AV scanner (self-hosted ClamAV HTTPS bridge or managed AV webhook), set secrets, keep flags `false` until clean + EICAR + timeout + invalid-HMAC tests all pass.
- **Risks:** Prematurely enabling upload flags without verified scanning exposes users/admins to malware and malicious PDFs.
- **Acceptance criteria:** Clean PDF returns `CLEAN`; EICAR string, exe-masquerading PDF, and `/JavaScript` PDF return `INFECTED_QUARANTINED` / `INVALID_FILE_BLOCKED`; scanner timeout and bad HMAC fail closed (`503`/quarantine); zero infected files persist in DB or R2.
- **Blocking:** Blocks **enabling uploads** in Production (uploads may remain safely disabled at `HTTP 503` for launch if owner approves).

### 4. Gujarat Registered Deed & Jantri Lawful Data Acquisition
- **Existing implementation:** `gujarat-source-catalog.ts` (6 official sources + SSRF allow-list), `gujarat-onboarding-spec.ts`, `gujarat-igr-application-package.ts` (`PROVENTA-IGR-APP-1.0.0`), canonical ingestion/duplicate/amendment/human-review pipeline (`canonical-ingestion.ts`, `AVM_ELIGIBLE_TRANSACTION_WHERE`), and `GET /api/real-estate/market` (`transactionCoverage` + separated `jantriCoverage`).
- **Existing test evidence:** Stage 2A–2C.2, B/B.1, C/C.1, and Stage D live tests verify strict 3-deed threshold, duplicate/unresolved/superseded/`CITY_MACRO`/asking exclusion, and honest abstention (`INSUFFICIENT_DATA`, `tx=0`, `jantri=0` for Bopal on `proventa-staging`).
- **Current operational state:** **0** live licensed registered deed records and **0** active Jantri rows on `proventa-staging` Bopal check; **all 6 source connectors await licences/MoUs or manual certified extracts**.
- **Missing:** Formal IGR Gujarat/NIC data-access MoU or licensed commercial aggregator agreement with explicit analytical/ML rights (`AUTHORISED_FOR_ML`), official Gujarat Gazette Jantri schedules, and lawful GujRERA/AUDA/AMC/GMRC operational feeds.
- **Zero-cost local?** Partial — public GujRERA/AUDA/AMC/GMRC statutory documents and official Jantri gazette metadata can be reviewed manually without paid fees, subject to portal terms and robots/rate limits. Licensed bulk deed feeds require agreements/licensing.
- **Required external action:** See dedicated **Gujarat Data Strategy** section below.
- **Risks:** Empirical valuation abstains for most localities until verified deeds exist; never fabricate or scrape CAPTCHA/OTP-gated portals.
- **Acceptance criteria:** At least target pilot localities (e.g., core Ahmedabad/Gandhinagar micro-markets) have `>= 3` human-reviewed, `RESOLVED`, non-duplicate registered deeds each with full provenance, SHA-256 lineage, and DPDP PII stripping — plus separate official Jantri edition rows.
- **Blocking:** Blocks **empirical automated market valuation claims** in Production (platform can still launch honestly with explicit `INSUFFICIENT_EVIDENCE` abstention where data is absent).

### 5. Razorpay Sandbox/Live Integration Readiness
- **Existing implementation:** `src/lib/payments/razorpay.ts`, `/api/membership/create-order`, `/api/membership/verify`, `/api/membership/checkout`, `/api/webhooks/razorpay`, and `src/lib/real-estate-intelligence/entitlements.ts`. Canonical plans: `Essential` (`₹349`), `Family` (`₹699`), `Premium` (`₹1,199`).
- **Existing test evidence:** Stage D Vitest (`12/12 PASS`) verifies active/expired `CustomerProfile` entitlement mapping, `404` missing order, `403` cross-user replay, and idempotent `alreadyVerified: true`. Stage D live E2E verifies invalid plan `400`, Family order `200`/`69900` paise, and bad signature `400`.
- **Current operational state:** Dev/mock-order mode only; live/sandbox Razorpay credentials and webhook endpoint callbacks have **not** been tested end-to-end against Razorpay servers.
- **Missing:** Dedicated Razorpay Test/Sandbox keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), live KYC-approved merchant keys (for Production only), registered webhook URL, and end-to-end refund/webhook replay rehearsal.
- **Zero-cost local?** No (requires owner's Razorpay account for sandbox keys; test mode itself costs ₹0).
- **Required external action:** Enable Razorpay Test Mode, run full order → test checkout → webhook → capture → entitlement → refund cycle on staging/preview; approve live keys separately before Production.
- **Risks:** Unverified webhook timing/duplication, missing merchant KYC, or refund state desync.
- **Acceptance criteria:** Sandbox checkout captures payment once, webhook HMAC verifies cleanly, duplicate webhook is idempotent, `CustomerProfile` upgrades and expires accurately, and refund reverses status cleanly with audit log.
- **Blocking:** Blocks **paid membership checkout** in Production (free valuation reports remain unaffected).

### 6. OAuth, SMTP/Resend & Outbound Communication Readiness
- **Existing implementation:**
  - Auth: `src/lib/auth/config.ts` — Credentials, Pass Key, Phone OTP (`123456` dev-only guard), Google OIDC (`pkce`, `state`, `email_verified`, blocks admin auto-link), conditional Apple & Microsoft Entra ID. Note `trustHost: true`.
  - Email: `src/lib/email/sender.ts` — Gmail SMTP primary (`SMTP_USER`, `SMTP_PASS`), Resend fallback (`RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`).
- **Existing test evidence:** Credentials login verified live for User A, User B, Admin (`true/true/true`). OAuth callbacks and real outbound email dispatch have **not** been verified in target environments.
- **Current operational state:** Isolated/disabled in Preview/Staging. **Defect noted during E.0 read-only inspection:** `src/lib/email/sender.ts` lines 196, 198, 231, 481 contain **legacy branding/copy** (`"PROVENTA — Industrial Procurement Platform"`, `"Wave 1 waitlist"`, `"lifestyle arrangement"`, `"Proventa Concierge"`), and line 51 substitutes `onboarding@resend.dev` if `EMAIL_FROM` contains `@gmail.com`.
- **Missing:** Verified custom sending domain (SPF/DKIM/DMARC for `proventa.in`), target-env Google OAuth redirect URIs & authorized origins, Resend/SMTP credentials, and real-estate-aligned email template review/cleanup (in a future Stage E.1 commit).
- **Zero-cost local?** Partial — email template branding cleanup is zero-cost code work; DNS/SPF/DKIM, Google OAuth Console URIs, and Resend/SMTP verification require external accounts.
- **Required external action:** Verify `proventa.in` DNS records (SPF/DKIM/DMARC) for email deliverability; register exact OAuth callback URLs (`https://www.proventa.in/api/auth/callback/google`, etc.); test verification & password-reset emails end-to-end.
- **Risks:** Legacy email text confuses real-estate users; missing SPF/DKIM causes spam/bounce on verification and password-reset emails; OAuth mismatch breaks login.
- **Acceptance criteria:** Email templates reflect Real Estate Value Intelligence accurately; test verification & reset emails land in inbox with SPF/DKIM pass; Google OAuth round-trip succeeds for non-admin customer and refuses unverified email / admin auto-link.
- **Blocking:** Blocks **Production launch** for OAuth & email-based flows.

### 7. Independent VAPT & Application Security Assurance
- **Existing implementation:** Internal security controls verified across Stages A–D: Auth/session, server-side admin RBAC (`403×5`/`200×5`), cross-tenant IDOR protection (`403`), fail-closed AV (`503`), path-traversal rejection (`400`), CSP omitting `'unsafe-eval'` with `frame-ancestors 'none'`, payment replay/idempotency guards, SSRF allow-list (`validatePermittedSourceUrl`), and rate limiting.
- **Existing test evidence:** Stage D Security & Tenant Isolation Report (`10/10` internal checks `PASS`); zero external penetration test performed.
- **Current operational state:** No independent third-party VAPT report exists.
- **Missing:** Independent external VAPT engagement (web + API + auth + payment + RBAC + OWASP Top 10 / API Top 10), findings triage, remediation, and re-test sign-off.
- **Zero-cost local?** No (requires independent security assessor; CERT-In empanelled or qualified independent firm recommended before broad public launch).
- **Required external action:** Commission scoped grey-box VAPT against staging/preview (NEVER unapproved Production probing); remediate any Critical/High findings; verify re-test pass.
- **Risks:** Undiscovered business-logic flaws, session edge cases, rate-limit bypasses, or dependency vulnerabilities.
- **Acceptance criteria:** Zero open Critical or High findings; written re-test sign-off; dependency audit clean or risk-accepted.
- **Blocking:** Blocks **Production launch** (recommended before accepting paying public customers).

### 8. Legal, Statutory & Business Compliance Requirements
- **Existing implementation:** Non-certified statutory disclaimer (`VALUATION_STATUTORY_DISCLAIMER`) in UI & PDF reports; separation of Jantri statutory floor vs market transactions; Factor 11 (`factor-11-financial-ownership-costs.ts`) updated in Stage D to mark stamp-duty & AMC tax schedules indicative (`verified: false`); legal pages exist (`/legal/*`, `/privacy`, `/terms`, `/data-rights`, `/legal/grievance`, `/legal/payments`, `/legal/refunds`); DPDP PII exclusion list documented in `GUJARAT_IGR_APPLICATION_PACKAGE`.
- **Existing test evidence:** Legal routes compile and render; no formal legal-counsel review or IGR Gujarat statutory rate certification completed.
- **Current operational state:** Drafted/engineering-implemented only; **pending formal legal sign-off**.
- **Missing:** Qualified Indian legal counsel review of: (a) valuation non-certification / IBBI-registered-valuer boundaries, (b) DPDP Act 2023 privacy notice, consent, retention, erasure & grievance officer details, (c) Gujarat Stamp Act / IGR notification verification for male/female/joint rates and AMC property tax formulas, (d) GujRERA attribution & consumer/payment refund terms, (e) GST/invoicing/corporate entity disclosures, and (f) data-licensing terms for every ingested dataset.
- **Zero-cost local?** No (requires qualified Indian legal/CA counsel).
- **Required external action:** Submit legal pages, disclaimers, `GUJARAT_IGR_APPLICATION_PACKAGE`, and membership terms to counsel; publish verified updates and record approval date.
- **Risks:** Regulatory misrepresentation, DPDP compliance exposure, outdated tax/stamp-duty disclosures, or breach of data-source terms.
- **Acceptance criteria:** Written sign-off from legal counsel (plus CA/tax sign-off for GST/invoices) covering all 6 compliance items above, with published effective dates and named Grievance Officer.
- **Blocking:** Blocks **Production launch**.

---

## Special Priority: Gujarat Lawful Data Acquisition Strategy (Ahmedabad & Gandhinagar)

All collection must respect CAPTCHA, OTP, paywalls, licensing terms, robots policies, and DPDP Act 2023. **Zero automated bypass, zero unauthorized scraping, zero fabricated records.**

| Data Category | Evidence Tier | Lawful Acquisition Channel | Current State | Priority |
|---|---|---|---|---|
| **Registered Property Transactions** (Index-II / Sale Deeds) | `VERIFIED_REGISTERED` (Government Evidence) | (1) Submit `PROVENTA-IGR-APP-1.0.0` to IGR Gujarat / NIC for institutional bulk access / MoU; **or** (2) Contract a licensed Indian registration data aggregator with explicit `AUTHORISED_FOR_ML` rights. Zero buyer/seller PII stored. | Interface ready; `0` live deeds | **P0** (core valuation accuracy) |
| **Gujarat Jantri (ASR) Schedules** | `OFFICIAL_GUIDANCE_DATA` (Statutory Floor ONLY) | Official Revenue Dept / Gujarat Gazette PDF/table schedules; manual review & effective-year attribution; **strictly separated** from market prices. | Schema + ingestion ready; `0` active Bopal entries | **P0** (statutory reference & outlier check) |
| **RERA Project & Developer Records** | `OFFICIAL_RERA_DISCLOSURE` (Public Statutory) | GujRERA published project disclosures, quarterly Form 1/2/3/5 filings & orders, respecting `<=12 req/min` and attribution. Never claim live escrow bank balance. | Connector interface ready; `0` public compare projects on staging | **P1** (high-value public data, no CAPTCHA) |
| **Locality, TP Scheme & Planning Context** | `OFFICIAL_RERA_DISCLOSURE` / Public Contextual | AUDA, AMC, GUDA, GIDC published TP Scheme notifications, GDCR zoning schedules, and BU permission notices. | Connector interface ready | **P1** |
| **Infrastructure & Development Records** | Public Contextual (Stage-Tagged) | GMRC (Ahmedabad Metro), NHAI, GIFTCL, GIDC official bulletins — strictly tagged `ANNOUNCED` / `APPROVED` / `UNDER_CONSTRUCTION` / `OPERATIONAL`. Never imply proposed = operational. | Connector interface ready + `PROPOSED` cap (`50`) verified | **P2** |
| **Rental & Asking-Price Observations** | `PUBLIC_MARKET_LISTING` (Contextual Benchmark ONLY) | Lawfully licensed market feeds or manual research observations with source URL & retrieval date; **never** enter verified registered-deed pool. | Pipeline + strict separation verified | **P2** |
| **User-Submitted Property Records** | `USER_PROVIDED_DOCUMENT` (Unverified Until Reviewed) | Certified VF 7/12, Property Card, sale deed copies uploaded by property owner **only after external AV scanner + R2 are live**. | Intentionally gated (`HTTP 503`) | **P3** (depends on AV + R2) |

### Ahmedabad & Gandhinagar Pilot Sequencing Recommendation
1. **Wave 1 (Core Residential & Commercial Micro-Markets):** Bopal, South Bopal, Ambli, Bodakdev, Thaltej, Prahlad Nagar, SG Highway, Shela, Gota, Science City, Satellite.
2. **Wave 2 (Growth & Financial / Industrial Corridors):** GIFT City (Gandhinagar), Sanand, Changodar.
3. **Strict Rule:** Keep every locality without `>= 3` human-verified, `RESOLVED`, non-duplicate registered deeds explicitly labelled `INSUFFICIENT_EVIDENCE` / `NO_VERIFIED_RECORDS` — never fill gaps with estimates or asking listings.

---

## Safety & Baseline Attestation
- Stage D HEAD remains **`82d5eed2b134f87156cc48d903f6dddbba97a0bb`**.
- Production `main` remains **`d97d777400f5a9c691c8343f6f81b9b29ec0751e`**.
- Zero AWS services/packages/credentials. Zero paid provisioning (**₹0** spend). No application code edited. No Stage E.1 started.
