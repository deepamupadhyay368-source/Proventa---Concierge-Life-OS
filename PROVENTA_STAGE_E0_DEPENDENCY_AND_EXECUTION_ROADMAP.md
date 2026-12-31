# PROVENTA — STAGE E.0: DEPENDENCY AND EXECUTION ROADMAP

**Date:** 2026-12-29  
**Baseline:** `feat/proventa-master-p1-foundation` @ `82d5eed2b134f87156cc48d903f6dddbba97a0bb`  
**Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e`  
**Policy:** Zero AWS · Zero unauthorised spending · Zero Production changes until explicit owner sign-off per gate.

---

## 1. Master Dependency Matrix

| ID | Dependency / Track | Type | Cost Impact | Owner Action Required | Prerequisite For |
|---|---|---|---|---|---|
| **DEP-01** | Legacy email template cleanup (`sender.ts`: replace `"Industrial Procurement"` / `"Wave 1"` / `"lifestyle arrangement"` copy) | Local Code (Stage E.1) | **₹0** | Approve Stage E.1 code patch | Email readiness (DEP-06) |
| **DEP-02** | Optional repo housekeeping (`tsconfig.json` `"typeRoots"`, `middleware`→`proxy`, `vitest.config.ts` ESM) | Local Code (Stage E.1) | **₹0** | Approve Stage E.1 code patch | Clean unmodified CI `tsc` |
| **DEP-03** | Native `pg_dump -Fc` / `pg_restore` disaster-recovery rehearsal | Tooling / Ops | **₹0** (Docker/CI or PG CLI tools) | Provide host with PG CLI or allow Docker startup | Production launch gate |
| **DEP-04** | Cloudflare R2 private bucket & scoped API tokens (`CLOUDFLARE_ACCOUNT_ID`, `R2_*`) | External Infra (Zero AWS) | Free tier / usage-based (needs approval before paid) | Create bucket & tokens; store in preview/prod secrets separately | Document storage (DEP-05) |
| **DEP-05** | External HTTPS antivirus scanner (`PROVENTA_AV_SCANNER_URL`, `PROVENTA_AV_WEBHOOK_SECRET`) | External Infra / Self-hosted ClamAV | Low / self-hosted (approval required) | Provision scanner, keep upload flags `false` until EICAR/clean/timeout tests pass | Enabling user uploads |
| **DEP-06** | Email DNS (SPF/DKIM/DMARC for `proventa.in`) + Resend/SMTP + Google OAuth callback URIs | External Accounts | Free tier / low (approval required) | Verify DNS, add exact callback URIs in Google Console | OAuth & email launch |
| **DEP-07** | Razorpay Test/Sandbox keys + webhook rehearsal (then live KYC keys separately) | External Payment Account | ₹0 sandbox; transaction fees when live | Share sandbox keys to staging env; approve live cutover separately | Paid membership checkout |
| **DEP-08** | Official Gujarat Gazette Jantri schedules + GujRERA / AUDA / AMC / GMRC public data onboarding | Data Operations (Lawful) | **₹0** (public statutory notices) | Approve pilot curation & human review workflow | Empirical Jantri & RERA/infra context |
| **DEP-09** | Gujarat IGR / gARVI institutional MoU (`PROVENTA-IGR-APP-1.0.0`) **OR** licensed deed aggregator (`AUTHORISED_FOR_ML`) | External Legal / Licensing | Commercial licence cost (separate approval) | Authorise formal submission / vendor evaluation | Empirical sales-comparison valuations |
| **DEP-10** | Legal, DPDP Act 2023, Gujarat Stamp Act & CA/GST sign-off | External Professional Review | Professional fee (separate approval) | Engage Indian legal/CA counsel | Production launch gate |
| **DEP-11** | Independent grey-box VAPT against staging/preview + remediation re-test | External Security Review | Professional fee (separate approval) | Engage independent VAPT team | Production launch gate |

---

## 2. Recommended Phased Execution Sequence

### Phase E.1 — Zero-Cost Local Hardening & Preparation (**₹0**, no external credentials)
1. **DEP-01:** Update email templates in `src/lib/email/sender.ts` to clean PROVENTA Real Estate Value Intelligence copy (remove legacy procurement/concierge/Wave 1 wording; verify `EMAIL_FROM` handling).
2. **DEP-02:** Optionally pin `"typeRoots": ["./node_modules/@types"]` in `tsconfig.json` so plain `npx tsc --noEmit` exits `0` everywhere; address `vitest.config.ts` warning.
3. **DEP-03:** Execute native `pg_dump --format=custom` + `pg_restore` rehearsal on a disposable PostgreSQL clone (via PG CLI tools or local Docker once started) and document RPO/RTO timings.
4. **DEP-08 (prep):** Prepare manual curation intake sheets/review packets for Ahmedabad & Gandhinagar public Gujarat Gazette Jantri editions, GujRERA registrations, and GMRC/AUDA/AMC/GIDC stage-tagged notices (no bypassing CAPTCHA/OTP).

### Phase E.2 — Staging External Integration Activation (Sandbox / Free-Tier Only, Owner Approval Required)
1. **DEP-06:** Configure `proventa.in` SPF/DKIM/DMARC, test Resend/SMTP delivery of verification & password-reset emails, and verify Google OAuth callback URIs on isolated preview/staging.
2. **DEP-07:** Run full Razorpay **Test Mode** rehearsal (order → checkout → webhook HMAC → duplicate webhook idempotency → `CustomerProfile` upgrade & expiry → refund).
3. **DEP-04:** Provision private Cloudflare R2 bucket (zero AWS) and verify presigned PUT/HEAD/GET/DELETE + anonymous `403`.
4. **DEP-05:** Provision external HTTPS AV scanner (self-hosted ClamAV bridge or managed AV webhook); pass clean PDF, EICAR, exe-as-PDF, `/JavaScript` PDF, bad HMAC, and timeout fail-closed tests *before* toggling `VALUATION_UPLOADS_ENABLED` / `RISK_UPLOADS_ENABLED`.

### Phase E.3 — Lawful Data Licensing & Compliance Gates (Separate Budget Approval Required)
1. **DEP-09:** Submit `PROVENTA-IGR-APP-1.0.0` to IGR Gujarat / NIC or contract a licensed aggregator granting `AUTHORISED_FOR_ML` rights; run pilot ingestion for Wave 1 Ahmedabad/Gandhinagar micro-markets through the 9-stage human-review pipeline with DPDP PII stripping.
2. **DEP-10:** Obtain written legal & CA sign-off covering non-certified valuation disclaimers, DPDP Act 2023 notice/consent/grievance officer, Gujarat Stamp Act / AMC tax schedules, GujRERA attribution, refund policy, and GST invoicing.
3. **DEP-11:** Execute independent grey-box VAPT against staging/preview; close all Critical & High findings and capture re-test attestation.

### Phase E.4 — Controlled Production Release Gate (Explicit Owner Authorisation Required)
- All chosen launch-scope gates from E.1–E.3 verified **PASS**.
- Fresh Production DB backup taken & checksum verified before any additive migration.
- Staged rollout decision:
  - **Option A — Controlled Free-Beta Launch (lower risk, no uploads/payments yet):** Requires DEP-01, DEP-03, DEP-06, DEP-10, DEP-11. Keeps binary uploads `503` (until DEP-04/05), paid checkout disabled (until DEP-07), and localities without `>=3` deeds honestly abstaining (`INSUFFICIENT_EVIDENCE` until DEP-09).
  - **Option B — Full Commercial Production Launch:** Requires **all** gates DEP-01 through DEP-11 verified **PASS**.

---

## 3. Measurable Pre-Launch Blocker Checklist

- [ ] **DR:** Native `pg_dump -Fc` / `pg_restore` succeeds with 100% row-count, SHA-256, and custom-index parity.
- [ ] **Storage (if enabled):** R2 private bucket rejects anonymous GET (`403`), passes presigned lifecycle, zero AWS references.
- [ ] **AV (if enabled):** Clean passes; EICAR, active-script PDF, bad HMAC, and timeout quarantine cleanly.
- [ ] **Data:** Zero fabricated records; every published locality with `<3` verified deeds abstains (`INSUFFICIENT_EVIDENCE`).
- [ ] **Payments (if enabled):** Razorpay sandbox order/webhook/idempotency/expiry/refund pass before live keys.
- [ ] **Comms & Auth:** Real-estate email copy live; SPF/DKIM/DMARC pass; Google OAuth callback & admin auto-link block verified.
- [ ] **Security:** Independent VAPT complete with `0` open Critical/High findings.
- [ ] **Legal:** Written counsel + CA sign-off archived with effective dates & named Grievance Officer.

---

## 4. Safety Attestation
- No Stage E.1 work started.
- No code modified, no builds/tests re-run, no infrastructure provisioned, no money spent (**₹0**).
- Stage D HEAD `82d5eed2b134f87156cc48d903f6dddbba97a0bb` and Production `main` `d97d777400f5a9c691c8343f6f81b9b29ec0751e` remain unchanged.
