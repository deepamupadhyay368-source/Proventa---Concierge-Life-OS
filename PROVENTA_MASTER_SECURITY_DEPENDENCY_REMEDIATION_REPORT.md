# PROVENTA — MASTER SECURITY DEPENDENCY REMEDIATION REPORT

**Date:** 2026-12-30  
**Worktree:** `C:\Users\Deepam\.gemini\antigravity\scratch\proventa-wt-stage2d-p1`  
**Branch:** `feat/proventa-master-p1-foundation`  
**Actual Starting HEAD (Uncommitted Remediation on Top):** `2b9c1f0deab80899eea45d0286fb688ea8bc714c` *(direct child of prompt-cited Stage E.1 commit `161c2fab2cda50061382b5c43888de8e50435cc7`)*  
**Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (**untouched**)  
**Commit Status:** **NOT committed** (awaiting explicit approval per Phase E instruction).  
**Safety Compliance:** Single primary agent · Zero `--force` upgrades · Zero audit suppression · Zero Production DB access/migrations/env/deploy/push/merge · Zero AWS in `package.json` / `package-lock.json` · **₹0** spend.

---

## 1. Executive Summary (`npm audit --omit=dev`)

| Severity | Before | After | Change |
|---|---:|---:|---:|
| **Critical** | **2** | **0** | **-2 (100% eliminated)** |
| **High** | **11** | **5** | **-6 (54.5% eliminated)** |
| **Moderate** | **8** | **8** | 0 (semver-major clusters) |
| **Total** | **21** | **13** | **-8** |

---

## 2. Remediated Critical & High Vulnerabilities (Exact Before → After)

| Package | Severity | Direct / Transitive | Advisory IDs | Before | After | Strategy & Rationale |
|---|---|---|---|---|---|---|
| `next` | **CRITICAL** | Direct | `GHSA-vcvr-r3jv-pc5j` (+ `GHSA-3w37-wq28-93x7`, `GHSA-4jqv-mc3x-m676`, `GHSA-39w2-rjm5-chcv`) | `16.3.4` | **`16.5.3`** | Same-major bump (`^16.5.3`), aligned with `eslint-config-next@^16.5.3`. |
| `cross-spawn` | **CRITICAL** | Transitive (`eslint` chain) | `GHSA-ghv9-86vm-4v8m`, `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f` | `7.0.6` | **`7.1.2`** | Targeted override `"cross-spawn": "^7.1.2"`; removable once parent pins `>=7.1.1`. |
| `nodemailer` | **HIGH** | Direct | `GHSA-v53p-9fqp-m79j` (+ 3 moderate) | `10.0.0` | **`10.6.11`** | Same-major bump (`^10.6.11`). Pre-existing optional peer mismatch vs `next-auth@5.0.0-beta.32` (`^7.0.7 \|\| ^8.0.5`) unchanged. |
| `sharp` | **HIGH** | Direct (`devDependencies`) | `GHSA-wq5f-xc86-pv6w` | `0.35.4` | **`0.35.6`** | Same-minor patch (`^0.35.6`). |
| `axios` | **HIGH** | Transitive (`razorpay`) | `GHSA-c29m-xwm3-cm6r`, `GHSA-mghh-pgcx-3jjj` (+ 2 moderate) | `1.18.1` | **`1.23.0`** | Targeted override `"axios": "^1.23.0"`; removable once `razorpay` pins `>=1.21.2`. |
| `follow-redirects` | **HIGH** | Transitive (`axios`) | `GHSA-q3jh-wrc6-jgq8`, `GHSA-8r9p-f939-6h3c`, `GHSA-mrwp-f3q8-3g9p` | `1.16.0` | **`1.16.3`** | Targeted override `"follow-redirects": "^1.16.3"`. |
| `source-map-js` | **HIGH** | Transitive (`postcss`) | `GHSA-68fv-2mgg-jv7q` | `1.2.1` | **`1.3.0`** | Targeted override `"source-map-js": "^1.3.0"`. |
| `brace-expansion` (`^2.0.0`) | **HIGH** | Transitive (`editorconfig`/`js-beautify`) | `GHSA-qhr7-859c-m2p7`, `GHSA-6j4f-fj2g-mc7p` (+ 1 moderate) | `2.1.4` | **`2.1.8`** | Scoped override `"brace-expansion@^2.0.0": "^2.1.8"` (preserves `1.x` & `5.x` branches untouched). |
| `bullmq` | Moderate (safe bump) | Direct | `cron-parser`/`semver` transitive | `5.81.4` | **`5.81.6`** | Same-major patch bump. |

> **Important Discovery:** This worktree previously used a Windows Directory Junction (`node_modules -> ..\proventa\node_modules`). Running `npm install` cleanly replaced the junction with an isolated worktree `node_modules` (`added 657 packages`), leaving the parent checkout untouched. Additionally, the dry-run `npm audit fix --omit=dev` attempted to remove all `devDependencies` (and revealed an extraneous `@aws-sdk/s3-request-presigner@3.1126.0` inside the old shared parent checkout — **not** in this repo's `package.json`/`package-lock.json`); we intentionally ran full `npm install` instead of `npm audit fix --omit=dev`.

---

## 3. Remaining Advisories & Risk Assessment (NOT Forced)

| Package(s) | Severity | Advisory / Range | Why Left Unchanged | Risk & Mitigation |
|---|---|---|---|---|
| `zod` (`3.25.76`) | **HIGH** | `GHSA-mrhx-c7xc-m3w5` (`<4.6.6` → major `4.6.7`) | Direct dependency imported in **`64` `src/` files**. No `3.x` patch exists; Zod 4 is a breaking major rewrite. | Schedule dedicated Zod 3→4 migration PR with full API/schema regression tests. |
| `@react-email/render` (`2.1.0` & nested `0.0.16`) → `html-to-text` → `htmlparser2` → `domutils` (`<=4.0.2`) | **HIGH** (4 entries) | `GHSA-42h4-gpjh-8xhf` (+ moderates) | **0 imports in `src/`**; `src/lib/email/templates` does not exist. npm's suggested fix is an unsafe downgrade to `0.0.3` (and `resend@3.5.0` pulls nested `0.0.16`). | Low runtime exposure (unused directly; email templates use `escapeHtml()`). Plan removal of unused `@react-email/render` + controlled `resend` v6 upgrade in a dedicated pass. |
| `resend` (`3.5.0`), `bullmq` (`5.81.6`), `cron-parser`, `semver`, `editorconfig`, `glob`, `js-beautify`, `minimatch` | Moderate (8 entries) | See `npm audit --omit=dev` output | Require semver-major upgrades (`resend@6.51.2` renames `reply_to` → `replyTo`; `cron-parser@5` via `bullmq@6`). | Tracked for dedicated staging-tested major-upgrade pass. |

---

## 4. Verification & Security Regression Results

| Check | Command | Result |
|---|---|---|
| Post-remediation audit | `npm audit --omit=dev` | **`0 critical`, `5 high`, `8 moderate` (`total: 13`)** |
| Prisma client generation | `.\node_modules\.bin\prisma generate` | **PASS** (`v5.22.0` in `1.85s`) |
| TypeScript check | `.\node_modules\.bin\tsc.cmd --noEmit` | **Exit `0`** (**0** errors) |
| Vitest Regression Suite (`11/11` files) | `vitest run tests/master/ tests/stage-e1/ tests/stage-d/ ...` | **`67/67 PASS, 0 FAIL, 0 SKIPPED`** (`12.03s`, `VITEST EXIT: 0`) |
| Next.js `16.5.3` Production Build | `next build --webpack` | **Exit `0`**, compiled `79s`, **`331/331` pages in `7.9s`** |
| Security regression covered in Vitest | AV fail-closed gate on `/api/storage/upload-url` (`503`) & Property OS `/documents` (`503`), Razorpay HMAC/amount/replay/refund (`400`/`409`), email `escapeHtml()` XSS, Admin RBAC (`403`), tenant isolation (`403`), GujRERA rights guard & non-defamation, `AVM_ELIGIBLE_TRANSACTION_WHERE` intact | **ALL PASS** |
| Zero-AWS check | `git grep -i "@aws-sdk\|amazonaws" -- package.json package-lock.json` | **`0` matches** (verified via command output) |

*(Non-fatal build notices from Next.js `16.5.3`: React 18 deprecation notice for future Next.js 17, `middleware` → `proxy` notice, and Edge-runtime import trace warnings on `bcryptjs`/`jose`.)*

---

## 5. Git & Production Isolation State
- **Modified (uncommitted, awaiting approval):** `package.json`, `package-lock.json`.
- **New report (uncommitted):** `PROVENTA_MASTER_SECURITY_DEPENDENCY_REMEDIATION_REPORT.md`.
- **Preserved untracked files:** `PROVENTA_STAGE_E0_DEPENDENCY_AND_EXECUTION_ROADMAP.md`, `PROVENTA_STAGE_E0_PRE_PRODUCTION_READINESS_AUDIT.md`, `PROVENTA_STAGE_E1_CONSOLIDATED_ALL_7_REPORTS.md`.
- **HEAD:** `2b9c1f0deab80899eea45d0286fb688ea8bc714c` (no commit created).
- **Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (untouched).
- **Outstanding external security requirements:** Dedicated Zod 4 & Resend/unused `@react-email/render` upgrade pass, independent external grey-box VAPT, external AV scanner + R2 credentials before enabling uploads, native `pg_dump`/`pg_restore` DR rehearsal, and legal/DPDP/CA sign-off.
