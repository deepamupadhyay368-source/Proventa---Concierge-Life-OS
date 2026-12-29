# PROVENTA — STAGE D EXTERNAL DEPENDENCY REGISTER

**Date:** 2026-12-29 · **Zero AWS · Zero Paid Provisioning (₹0 spend)**

| # | Dependency | Current Safe State | Required to Activate |
|---|---|---|---|
| 1 | Native `pg_dump` / `pg_restore` rehearsal | Logical recovery & empty-DB bootstrap verified previously; local PG CLI binaries absent, Docker stopped, WSL unavailable | Run `pg_dump --format=custom` + `pg_restore` on a tooling-equipped host against a disposable clone |
| 2 | External malware scanner (`PROVENTA_AV_SCANNER_URL`, `PROVENTA_AV_WEBHOOK_SECRET`) | **Fail-closed (`HTTP 503`)** on `/api/real-estate/property-os/documents`; zero files persisted | Provision external AV service, set env vars, verify clean/EICAR detection |
| 3 | Cloudflare R2 object storage (`R2_*`) | CSP allow-listed; zero AWS used | Provision R2 bucket & scoped tokens, verify private signed upload/download |
| 4 | Licensed Gujarat registered deed & Jantri datasets | Pipeline/review/AVM-eligibility ready; honest `INSUFFICIENT_DATA` / `tx=0` / `jantri=0` reporting | Onboard lawfully licensed datasets (never bypass gARVI CAPTCHA/OTP) |
| 5 | Razorpay sandbox/live credentials & webhook callbacks | Server-side canonical plans, `404`/`403`/signature/idempotency/tx guards active; mock-order test mode only | Configure target-env keys & webhook secret, run sandbox end-to-end callback rehearsal |
| 6 | OAuth & outbound email target-environment credentials | Disabled/isolated in preview/staging | Configure redirect URIs & SMTP/Resend credentials for target environment |
| 7 | Independent VAPT & legal/regulatory sign-off | Pending | Complete external VAPT, IGR Gujarat stamp-duty legal confirmation, and statutory disclaimer review |
| 8 | Optional host/repo housekeeping | Non-blocking | Pin `"typeRoots": ["./node_modules/@types"]` in `tsconfig.json`, migrate `middleware` → `proxy`, address `vitest.config.ts` warning |
