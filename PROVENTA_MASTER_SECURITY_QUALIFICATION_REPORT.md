# PROVENTA — MASTER SECURITY QUALIFICATION REPORT

**Date:** 2026-12-30 · **Branch:** `feat/proventa-master-p1-foundation`  
**Framework:** OWASP Top 10 & OWASP API Security Top 10 · **Zero AWS · Zero secrets exposed**

## 1. Hardening & Security Controls Verified

| Security Control | Classification | Evidence |
|---|---|---|
| Fail-closed AV Gate on **ALL** upload routes | **PASS** | Closed gap in `POST /api/storage/upload-url` (`HTTP 503`, `generatePresignedUploadUrl` never called). Property OS `/documents` verified `503` live. |
| Razorpay Webhook Signature, Amount, Replay & Refund Guards | **PASS** | Tampered HMAC → `400`; amount mismatch → `400`; duplicate `CAPTURED` skips renewal extension; duplicate `refund.processed` → `alreadyProcessed: true`; conflicting refund → `409`. |
| Email Template XSS Prevention | **PASS** | `escapeHtml()` neutralizes `&`, `<`, `>`, `"`, `'` across verification, reset, waitlist, invitation, and confirmation templates. |
| Authentication, RBAC & Tenant Isolation | **PASS** | Credentials login verified; admin governance APIs (`403` non-admin / `200` admin); GujRERA admin routes (`403×7` unit test); private report download (`403` User B / `401` unauth); Property OS cross-tenant (`403`). |
| Path Traversal & SSRF Protection | **PASS** | Legacy `ADD_DOCUMENT` rejects `../../etc/passwd` (`400`); `validatePermittedSourceUrl` blocks HTTP, private/loopback/metadata IPs, embedded credentials, and CAPTCHA-gated hosts. |
| CSP & Zero-AWS Storage Guard | **PASS** | CSP omits `'unsafe-eval'`, enforces `frame-ancestors 'none'`, allows `r2.cloudflarestorage.com`; `r2.ts` blocks `amazonaws.com` (`PROHIBITED_AWS_ENDPOINT`); `0` AWS deps in `package.json`. |
| Hardcoded Secret Scan (`src/**/*.ts`) | **PASS** | `0` matches for `sk_live_`, `rzp_live_`, `AKIA*`, `AIza*`, or private key headers. |
| Data Rights & Non-Fabrication Safeguards | **PASS** | `UNKNOWN`/`RESTRICTED` blocked fail-closed; `AVM_ELIGIBLE_TRANSACTION_WHERE` strictly unchanged; `neverInfersFraudOrDistress: true`. |
| Production Dependency Audit (`npm audit --omit=dev`) | **PASS WITH CONDITIONS** | **`2 critical`, `11 high`, `8 moderate` (`total: 21`)** identified read-only. **NOT blindly force-upgraded** to avoid breaking Next.js 16 / runtime stability. Requires scheduled dependency upgrade & regression pass prior to public Production launch. |
| Independent External Grey-Box VAPT | **BLOCKED BY EXTERNAL DEPENDENCY** | Not yet performed; mandatory pre-Production launch gate. |

## 2. Production Dependency Audit Breakdown (Critical & High)
- **Critical (2):** `next`, `cross-spawn`
- **High (11):** `axios`, `nodemailer`, `sharp`, `zod`, `follow-redirects`, `brace-expansion`, `source-map-js`, `@react-email/render`, `html-to-text`, `htmlparser2`, `domutils`
- **Moderate (8):** recorded in `npm audit --omit=dev` (zero info/low).
- **Action required:** Schedule controlled dependency remediation PR targeting Next.js/zod/nodemailer/axios/sharp upgrades in staging with full regression re-test — **do not run `npm audit fix --force` blindly**.
