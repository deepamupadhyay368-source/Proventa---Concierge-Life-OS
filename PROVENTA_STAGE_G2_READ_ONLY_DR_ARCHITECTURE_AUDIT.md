# PROVENTA — Stage G.2: Read-Only DR Architecture & Dependency Audit

**Date:** 2026-12-30  
**Worktree:** `C:\Users\Deepam\.gemini\antigravity\scratch\proventa-wt-stage2d-p1`  
**Branch:** `feat/proventa-master-p1-foundation`  
**Verified HEAD:** `ad86367da0ac3b58bc86540a2048a7f284d75548`  
**Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (**UNCHANGED**)  
**Audit Mode:** Strictly read-only (zero code/script/config/migration/workflow/doc edits, zero Docker runs, zero DB connections, zero external calls, zero AWS, **₹0 spend**)  
**Explicit Verdict:** **`AUDIT ONLY — PASS WITH CONDITIONS`** *(Local PostgreSQL 18.7 DR mechanics are proven, but **Production DR is NOT ready**. Several no-cost hardening improvements can be completed before requesting any paid or external infrastructure.)*

---

## 1. Verified Repository Baseline
- **Branch:** `feat/proventa-master-p1-foundation`
- **HEAD:** `ad86367da0ac3b58bc86540a2048a7f284d75548` (matches expected)
- **Protected `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (unchanged)
- **Tracked files (`git status --short`):** Clean (zero unexpected modifications)
- **Schema scale (static inspection):** **`202`** Prisma `model` definitions in `prisma/schema.prisma`, **`18`** committed additive migrations in `prisma/migrations/`.
- **Preserved untracked reports:** `PROVENTA_STAGE_E0_DEPENDENCY_AND_EXECUTION_ROADMAP.md`, `PROVENTA_STAGE_E0_PRE_PRODUCTION_READINESS_AUDIT.md`, `PROVENTA_STAGE_E1_CONSOLIDATED_ALL_7_REPORTS.md`, `PROVENTA_STAGE_G1_POSTGRESQL_DR_QUALIFICATION_REPORT.md`, `PROVENTA_STAGE_G1_FINAL_CLOSURE_REPORT.md` (plus this audit report).

---

## 2. Current Implementation Inventory

| Component | Status | Evidence Summary |
|---|---|---|
| `scripts/db-backup.sh` (117 lines) | **Implemented & Locally Rehearsed (PG 18.7)** | Custom-format `-Fc -Z 9`, `--no-owner --no-privileges`, `PGPASSFILE` (`600`/`400`), zero `DIRECT_URL` argv, unpooled & Prod opt-in guards, pre-dump `age` check, `.toc` & `.sha256` output, local 30-day rotation. |
| `scripts/db-restore.sh` (139 lines) | **Implemented & Locally Rehearsed (PG 18.7)** | Rejects `*.age`/`*.gpg`, fail-closed `.sha256` & pre-connect `pg_restore --list`, `PGPASSFILE` (`600`/`400`), unconditional Prod & `-pooler` guards, `0` base-table check (`public`), `YES` confirmation, atomic `--exit-on-error --single-transaction` (zero `--clean`). |
| `scripts/verify-backup.ts` (181 lines) | **Implemented & Unit/CLI-Tested (9/9)** | Real on-disk SHA-256 (`timingSafeEqual`), strict-by-default `pg_restore --list`, honest `TOOL_UNAVAILABLE` (never returns `verified: true`). |
| `scripts/stage4b-neon-recovery-drill.mjs` (110 lines) | **Fail-Closed — Externally Blocked** | Neon branching drill strictly scoped to `proventa-staging`; exits `2` without `NEON_API_KEY` + `NEON_STAGING_PROJECT_ID`. |
| `src/lib/storage/r2.ts` (365 lines) | **App-Uploads Only (No DR Backup Ops)** | Zero-AWS SigV4 presigned `PUT`/`GET` + signed `HEAD`/`DELETE` targeting `*.r2.cloudflarestorage.com` (`amazonaws.com` blocked). Default bucket: `proventa-uploads`. |
| `PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md` | **Current (v1.1)** | Matches Stage F.1.2 scripts accurately; clearly distinguishes local hardening from proposed future infra. |
| `PROVENTA_DISASTER_RECOVERY_PLAN.md` (67 lines) | **STALE / CONTRADICTORY** | Still says `"PROVENTA — FINANCIAL INTELLIGENCE"`, unmeasured `< 1 hr` RPO / `< 30 min` RTO, `PostgreSQL 16+`, **`AWS ECS`** rollback, 6-hr cron (mathematically incompatible with `< 1 hr` RPO!), and obsolete `verify-backup.ts` JSON description. |
| `.github/workflows/ci-cd.yml` (69 lines) | **Not DR-Capable / Version Mismatch** | Uses `postgres:16-alpine` (not **18.x**), `prisma db push` (not `migrate deploy`), triggers on `main` only, zero DR script checks. |
| `.gitattributes` | **MISSING** | No `*.sh text eol=lf` guard against Windows CRLF checkouts. |

---

## 3. Technical Architecture Assessment (Areas A–F)

### A. Backup Architecture (`scripts/db-backup.sh`)
- **Strengths:** Portable custom format (`-Fc -Z 9`), consistent MVCC snapshot via `pg_dump`, real `age` encryption + plaintext `.dump`/`.sha256` deletion, explicit `UNENCRYPTED_LOCAL_ARCHIVE` warning, verified exit `0` on PG 18.7 (`TLS_ACTIVE=t`).
- **Gaps Identified:**
  1. **No `trap` cleanup for partial artifacts** (`lines 82–105`): if `pg_restore --list`, `sha256sum`, or `age` fails mid-run, the plaintext `.dump` remains on disk.
  2. **No `umask 077` before dump/TOC/checksum creation** (`lines 82–98`): files are created with process default umask and `chmod 600` afterward (brief TOCTOU exposure).
  3. **Unencrypted `.toc` metadata retained** (`line 105`): schema/table/object names stay plaintext after `.dump` is encrypted.
  4. **`date` called before binary checks** (`line 17` vs `lines 24–29`).
  5. **No lockfile (`flock`), no disk-space pre-flight, no scheduler.**
  6. **Retention policy contradiction** (`line 116`): `find ... -mtime +30 -delete` deletes **all** archives older than 30 days — contradicting the runbook's recommended 12-week weekly / 7-year monthly retention *(statutory claim under Companies Act §128 requires legal/CA confirmation)*.
  7. **Local-only storage:** single-host disk loss destroys both DB backups and checksums until off-host archival is wired.

### B. Restore Architecture (`scripts/db-restore.sh` & `scripts/verify-backup.ts`)
- **Strengths:** Fail-closed missing/mismatched `.sha256`, pre-connect `pg_restore --list`, unconditional Production & `-pooler` guards, `PGPASSFILE` (`600`/`400`), encrypted archive rejection (`*.age`/`*.gpg`), atomic `--single-transaction --exit-on-error` (zero `--clean`).
- **Gaps Identified:**
  1. **Empty-target check covers `public` base tables only** (`line 103`): ignores pre-existing views, sequences, custom enums/types, functions, or non-`public` schemas.
  2. **Guard ordering UX** (`lines 52–100`): runs `sha256sum -c` & `pg_restore --list` before checking `PGHOST`/`PGPASSFILE`/Production host (safe, but delays rejection on unsafe host).
  3. **No automated post-restore verification:** prints operator reminder (`line 139`) rather than executing structured `pg_constraint`, row-count, sequence, index, and `prisma migrate status` checks.
  4. **No PG major-version compatibility check** comparing archive/client version vs target server version before restore.
  5. **`verify-backup.ts` scope:** verifies `.dump` + `.dump.sha256` only; no manifest linking `.dump.age` ↔ `.dump` ↔ `.toc` ↔ source migration head, and no direct `.dump.age.sha256` verification mode.

### C. Encryption & Key Governance
- **Strengths:** Real `age v1.4.0` encryption verified live on PG 18.7; private identity never passed to backup script (`PROVENTA_BACKUP_AGE_PUBKEY` public key only).
- **Gaps Identified (All Designable at ₹0 Before Any Paid KMS):**
  1. **Single-recipient only** (`line 102`: `-r "${PROVENTA_BACKUP_AGE_PUBKEY}"`): single point of failure — if the primary operator loses the private key, **all** encrypted backups are permanently unrecoverable. Moving to `age -R recipients.txt` (multi-recipient: primary + offline break-glass recovery key) requires **zero paid services**.
  2. **No documented offline key-storage, split-custody, rotation, or recovery SOP** (e.g., encrypted password manager + sealed offline physical copy for break-glass key; periodic decryption drill).
  3. **No separation of duties** between backup execution role (encrypt-only public key) and recovery approver (decrypt identity access).

### D. Off-Host Storage (Cloudflare R2)
- **Actual status:** **NOT IMPLEMENTED for DR backups.** `src/lib/storage/r2.ts` supports only app-level presigned `PUT`/`GET` and `HEAD`/`DELETE` defaulting to `proventa-uploads`. Zero R2 backup credentials exist in this environment.
- **Missing capabilities & controls:**
  - Dedicated private backup bucket (`R2_BACKUP_BUCKET`, isolated from `proventa-uploads`).
  - Streaming server-side upload/download/list tool (`rclone` S3-compatible R2 endpoint or dedicated Node streaming helper — zero `@aws-sdk/*`).
  - Scoped write-only/append-only upload token for backup host (backup host **must not** hold delete permission on historical archives).
  - Bucket retention / object-lock / lifecycle rules (30-day daily, 12-week weekly, multi-year monthly after CA/legal sign-off) + deletion protection.
  - Mandatory post-download SHA-256 verification before decryption & restore.
  - Contingency if R2 account/bucket is unavailable (secondary non-AWS offline encrypted copy for critical monthly archives).

### E. Recovery Operations
- **No backup cadence or scheduler** exists yet (manual invocation only).
- **RPO / RTO:** **NOT YET DEFINED OR MEASURED** for Production. Legacy `PROVENTA_DISASTER_RECOVERY_PLAN.md` `< 1 hr` / `< 30 min` numbers are unverified targets contradicted by its own 6-hour cron text.
- **No named recovery owners, escalation matrix, or scheduled drill calendar.**
- **Cutover & rollback:** `GET /api/health` is ready (`503` on DB loss), but no automated end-to-end DB cutover checklist links restored DB → `prisma migrate status` → smoke tests → env cutover → rollback.

### F. Production-Scale Qualification (`202` Models / `18` Migrations)
| Work Category | What Can Be Done Here |
|---|---|
| **1. Static inspection (no cost, no DB)** | Fix stale `PROVENTA_DISASTER_RECOVERY_PLAN.md` (remove AWS ECS & unverified RPO/RTO), add `.gitattributes`, harden `db-backup.sh` (`umask 077`, `trap` cleanup, multi-recipient `age -R`, `flock`, `date` order), upgrade `ci-cd.yml` to `postgres:18-alpine` (plan only), write corrected `pg_constraint` parity SQL & manifest spec. |
| **2. Synthetic local Docker PG 18 (no cost, owner-approved)** | Bootstrap full **`202`-model / `18`-migration** schema via `scripts/db/bootstrap-fresh-db.mjs` into local `postgres:18-alpine`, populate synthetic rows across core tables, rehearse `db-backup.sh` → `age` multi-recipient → `verify-backup.ts` → `db-restore.sh` → fixed `pg_constraint` parity SQL → `prisma migrate status` → app `/api/health` smoke check! *(Zero cloud cost, zero Neon/Prod access!)* |
| **3. Authorized staging copy (requires Neon creds + approval)** | Rehearse direct unpooled TLS (`CA-signed`) against temporary non-Production Neon staging branch (`stage4b-neon-recovery-drill.mjs` + `db-backup.sh`/`db-restore.sh`). |
| **4. External storage (requires R2 bucket + approval)** | End-to-end encrypted upload → scoped delete-denial test → download → SHA-256 verify → decrypt → restore → measure real WAN-included RTO. |

---

## 4. Prioritized Gap & Dependency Register (`P0` / `P1` / `P2`)

| ID | Priority | Gap | Evidence | Risk | Required Resolution | External Dependency | Spend? | Approval? |
|---|---|---|---|---|---|---|---|---|
| DR-01 | **P0** | No off-host encrypted backup storage | `db-backup.sh:113`; `r2.ts` app-only | Total data loss on host failure | Separate private `R2_BACKUP_BUCKET`, append-only token, lifecycle/object-lock, upload/download + post-download SHA-256 verify | Cloudflare R2 account/bucket & tokens | Likely (free tier possible at small size; paid at scale) | **YES** |
| DR-02 | **P0** | Unqualified 202-model / 18-migration scale & partial parity SQL | Stage G.1 tested 5 tables only; `pg_constraint` SQL failed | Schema/extension/index/FK restore bugs at real scale | Rehearse full 18-migration schema locally (Docker) then on authorized staging copy with corrected `pg_constraint` SQL + `prisma migrate status` | Docker (local) / Neon branch (staging) | **₹0** local; staging branch per Neon plan | **YES** |
| DR-03 | **P0** | No backup scheduler, lockfile, or alerting | No cron/runner/alerting | Silent absence of recent backups (unbounded RPO) | Provision scheduled PG 18 backup runner with `flock`, disk check, and failure alerting | Runner host / alerting channel | Free/low (CI or host) | **YES** |
| DR-04 | **P0** | Single-recipient `age` key & missing custody/recovery SOP | `db-backup.sh:102` (`-r` single key) | Permanent backup lockout if operator loses key | Support `age -R recipients.txt` (primary + offline break-glass), document split custody, rotation & quarterly decrypt drill | None (no paid KMS needed initially) | **₹0** | **YES** (for custody policy) |
| DR-05 | **P0** | Unmeasured Production RPO/RTO & stale legacy DR plan | `PROVENTA_DISASTER_RECOVERY_PLAN.md` (AWS ECS, PG 16+, `<1h`/`<30m`) | Misleading SLAs & wrong incident steps during outage | Supersede/correct legacy DR plan, remove AWS ECS & unverified RPO/RTO, assign recovery owners & escalation | Owner/legal/CA input on retention | **₹0** | **YES** (to edit) |
| DR-06 | **P1** | Partial-dump `trap` cleanup & `umask 077` missing in `db-backup.sh` | `db-backup.sh:82–105` | Plaintext `.dump` leaked on mid-run failure / brief TOCTOU window | Add `umask 077`, `trap` cleanup of temp plaintext files, move `date` below tool checks | None | **₹0** | **YES** (to edit) |
| DR-07 | **P1** | Empty-DB check ignores non-`public` schemas / views / sequences | `db-restore.sh:103` | Restore could collide with non-table objects | Expand emptiness query across schemas/views/sequences/types + move host/cred checks earlier | None | **₹0** | **YES** (to edit) |
| DR-08 | **P1** | Retention contradiction (local 30-day delete vs 12w/7y policy) | `db-backup.sh:116` vs runbook §2 | Premature deletion of weekly/monthly archives | Separate local ephemeral rotation from remote tiered R2 lifecycle policies; confirm Companies Act §128 scope with CA/legal | R2 lifecycle + CA/legal sign-off | **₹0** doc / R2 storage cost | **YES** |
| DR-09 | **P1** | `ci-cd.yml` uses `postgres:16-alpine` & `db push` | `.github/workflows/ci-cd.yml:16,52` | Version drift masking PG 18 incompatibilities | Align CI service image to `postgres:18-alpine` and validate migrations via `migrate deploy` | None (existing GH Actions) | **₹0** | **YES** (to edit) |
| DR-10 | **P1** | Post-restore parity & `verify-backup.ts` `.dump.age` manifest missing | `db-restore.sh:139`; `verify-backup.ts` | Manual error-prone verification steps | Add reusable SQL parity script (with fixed `pg_constraint` SQL) and JSON manifest linking `.dump.age`↔`.dump`↔`.toc`↔migration head | None | **₹0** | **YES** (to edit) |
| DR-11 | **P2** | Missing `.gitattributes` (`*.sh text eol=lf`) | Root dir check | Windows CRLF breaks Linux bash scripts | Add `.gitattributes` enforcing LF for `*.sh` | None | **₹0** | **YES** (to edit) |
| DR-12 | **P2** | Unencrypted `.toc` metadata file retained & stale `"AWS/Cloudflare"` privacy prose | `db-backup.sh:105`; `privacy/page.tsx:155` | Minor schema-name exposure; prose mismatch vs Zero-AWS | Optionally encrypt `.toc` with `age`; update privacy prose under legal review | Legal review for privacy page | **₹0** | **YES** |

---

## 5. No-Cost vs Paid / External Dependency Classification
- **Can be completed at ₹0 with NO external cloud services (repo + optional local Docker):** `DR-04` (multi-recipient `age` + SOP), `DR-05` (fix stale DR plan), `DR-06` (`umask 077`, `trap`, `date` order), `DR-07` (broader empty-DB check + guard order), `DR-09` (`ci-cd.yml` → PG 18), `DR-10` (reusable parity SQL + manifest), `DR-11` (`.gitattributes`), plus **local 202-model / 18-migration synthetic rehearsal** (`DR-02` step 1).
- **Genuinely require external services / credentials / potential spend:** `DR-01` (Cloudflare R2 backup bucket, append-only token, object-lock/lifecycle), `DR-02` step 2 (temporary Neon staging branch TLS rehearsal), `DR-03` (always-on scheduled backup runner & alerting), `DR-08` (R2 tiered retention + CA/legal sign-off), and `DR-12` (legal review of privacy prose).

---

## 6. Recommended Safe Phased Roadmap *(Do Not Start Any Step Without Approval)*
1. **Phase 1 — No-Cost Hardening & Doc Cleanup (₹0):** Add `.gitattributes`, harden `db-backup.sh` (`umask 077`, `trap`, `date` order, `age -R`), tighten `db-restore.sh` (broader empty-DB check, host checks before checksum), add corrected reusable parity SQL (fixing `pg_constraint`), supersede stale `PROVENTA_DISASTER_RECOVERY_PLAN.md`, and align `ci-cd.yml` to `postgres:18-alpine`.
2. **Phase 2 — No-Cost Full-Schema Synthetic Rehearsal (₹0, Local Docker):** Bootstrap all **202** models / **18** migrations into ephemeral `postgres:18-alpine`, rehearse multi-recipient `age` backup → `verify-backup.ts` → restore → fixed parity SQL → `prisma migrate status` → `/api/health`.
3. **Phase 3 — Secure Key-Management Governance (₹0 Design):** Define primary vs offline break-glass `age` key custody, operator separation of duties, rotation cadence, and recovery-drill ownership.
4. **Phase 4 — Authorized Staging-Scale Qualification:** Execute direct unpooled CA-TLS backup/restore rehearsal on a temporary non-Production Neon staging branch (`proventa-staging` isolated).
5. **Phase 5 — Off-Host Cloudflare R2 Integration & Recovery Drill (Approval Required):** Provision isolated `R2_BACKUP_BUCKET` with append-only upload token and lifecycle/object-lock; test upload → delete-denial → download → SHA-256 verify → decrypt → restore; measure real end-to-end RTO/RPO.
6. **Phase 6 — Production DR Qualification & Operational Sign-Off:** Complete named recovery-owner sign-off, alert verification, CA/legal retention confirmation, and quarterly drill calendar before commercial launch.

---

## 7. Explicit List of Work NOT Performed
- Zero application code, script, config, migration, workflow, or existing doc modifications.
- Zero Docker startups or container executions; zero database connections (Production, Neon, or staging).
- Zero Cloudflare R2 configuration or external service access; zero AWS; **₹0 spend**.
- Zero credentials generated, displayed, or requested; zero tests re-run (Stage G.1 evidence reused).
- Zero commits, pushes, merges, deployments, or branch changes.
- Stage G.3 has **not** been started.
