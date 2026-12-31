# PROVENTA — Phase 1: No-Cost DR Hardening & Documentation Cleanup Report

**Date:** 2026-12-30  
**Worktree:** `C:\Users\Deepam\.gemini\antigravity\scratch\proventa-wt-stage2d-p1`  
**Branch:** `feat/proventa-master-p1-foundation`  
**Starting & Final HEAD (Unchanged — No Commit Created):** `ad86367da0ac3b58bc86540a2048a7f284d75548`  
**Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (**UNCHANGED**)  
**Final Verdict:** **`PASS WITH CONDITIONS`**  
*(All approved Phase 1 no-cost repository hardening, tests, and documentation cleanup passed locally. Phase 2 full-schema rehearsal, staging copy qualification, off-host Cloudflare R2 archival, key-custody execution, and Production DR sign-off remain deferred/pending owner approval.)*

---

## 1. Starting & Final HEAD
- **Starting `HEAD`:** `ad86367da0ac3b58bc86540a2048a7f284d75548`
- **Final `HEAD`:** `ad86367da0ac3b58bc86540a2048a7f284d75548` (uncommitted edits awaiting review)
- **Protected `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (untouched)

---

## 2. Files Changed & Reasons

### Modified Tracked Files (`6 files changed, 349 insertions(+), 145 deletions(-)`)
| File | Reason |
|---|---|
| `scripts/db-backup.sh` | Added `umask 077`, `trap cleanup_partial EXIT` removing only incomplete artifacts from the current failed run, moved binary checks (`date`, `pg_dump`, `pg_restore`, `sha256sum`, `stat`, `find`, `age`) before timestamps/disk writes, added multi-recipient `age -R` (`PROVENTA_BACKUP_AGE_RECIPIENTS_FILE`) with `AGE-SECRET-KEY-` rejection and mutual-exclusion check against `PROVENTA_BACKUP_AGE_PUBKEY`. |
| `scripts/db-restore.sh` | Moved credential (`PGHOST`/`PGDATABASE`/`PGUSER`/`PGPASSFILE` `0600`/`0400`), Production-host, and `-pooler` guards **before** `sha256sum -c` and `pg_restore --list`; expanded emptiness check across all non-system schemas, tables, partitioned tables, views, materialized views, foreign tables, sequences, user-defined types/enums/domains, and routines; added fail-closed rejection on ambiguous/non-numeric emptiness output; preserved `--single-transaction --exit-on-error` (zero `--clean`). |
| `scripts/verify-backup.ts` | Added backward-compatible encrypted-archive awareness (`*.age`/`*.gpg`): validates `.sha256` via `timingSafeEqual`, skips `pg_restore --list`, sets `tocStatus: 'ENCRYPTED_DECRYPT_REQUIRED'`, `verificationStatus: 'ENCRYPTED_CHECKSUM_ONLY'` (or `'FAILED'`), and keeps `verified: false` until decrypted and TOC-verified. |
| `tests/stage-f/backup-verification.test.ts` | Expanded from 9 to **10** tests covering encrypted-archive verifier handling, Phase 1 `db-backup.sh` / `db-restore.sh` guards, read-only parity SQL assertions, and `.gitattributes`. |
| `PROVENTA_DISASTER_RECOVERY_PLAN.md` | Replaced stale v1 claims (`FINANCIAL INTELLIGENCE`, `AWS ECS`, `PostgreSQL 16+`, unverified `< 1 hr` / `< 30 min` RPO/RTO, 6-hr cron mismatch, obsolete JSON verifier stub, unconfirmed Companies Act §128 claim) with accurate v2.0 status clearly separating Stage G.1 local synthetic qualification, Phase 1 hardening, remaining staging qualification, and Production DR dependencies. |
| `PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md` | Updated to v1.2 matching actual Phase 1 scripts, added multi-recipient `age -R` key custody & break-glass recovery SOP, noted `ENCRYPTED_DECRYPT_REQUIRED` in `verify-backup.ts`, referenced `scripts/dr-parity-check.sql`, and marked tiered retention periods as pending CA/legal confirmation. |

### New Untracked Files Added in Phase 1
| File | Reason |
|---|---|
| `.gitattributes` | Enforces POSIX LF (`text eol=lf`) for `*.sh` and `*.sql` files. |
| `scripts/dr-parity-check.sql` | Strictly read-only reusable parity SQL fixing the Stage G.1 `pg_constraint` positional `ORDER BY` bug; checks tables, indexes (with `md5(indexdef)`), constraint groupings, views, types, routines, sequences + `last_value`, exact per-table row counts, and migration table presence. |
| `PROVENTA_PHASE_1_NO_COST_DR_HARDENING_REPORT.md` | This completion report. |

---

## 3. Stage G.2 Gap Disposition Matrix

| G.2 ID | Gap | Phase 1 Status | Notes |
|---|---|---|---|
| DR-01 | Off-host encrypted R2 backup storage | **Deferred (External)** | Requires approved Cloudflare R2 bucket, append-only token, lifecycle/object-lock. |
| DR-02 | Full `202`-model / `18`-migration rehearsal | **Partially Addressed** | Reusable `scripts/dr-parity-check.sql` created; live rehearsal deferred to Phase 2+ (Docker/staging excluded in Phase 1). |
| DR-03 | Backup scheduler, lockfile & alerting | **Deferred (External)** | Always-on runner & alerting require separate approval. |
| DR-04 | Multi-recipient `age` & key-custody SOP | **Addressed (Scaffolding + SOP)** | `age -R` implemented with private-key rejection; offline break-glass keys must be created manually by named custodians. |
| DR-05 | Stale legacy DR plan & unverified RPO/RTO | **Addressed** | `PROVENTA_DISASTER_RECOVERY_PLAN.md` updated to v2.0; AWS ECS & unverified SLAs removed. |
| DR-06 | `umask 077`, `trap` cleanup, `date` order | **Addressed** | Implemented & mock-verified (`T5_PARTIAL_TRAP_EXIT=9 | LEFTOVER_FILES=0`). |
| DR-07 | Broader empty-DB check & earlier guard order | **Addressed** | Implemented & mock-verified (`T4`, `T6`, `T7`). |
| DR-08 | Retention contradiction (local 30d vs 12w/7y) | **Partially Addressed** | Docs clarify local 30-day rotation vs proposed off-host policy pending CA/legal sign-off. |
| DR-09 | `.github/workflows/ci-cd.yml` (`postgres:16-alpine` / `db push`) | **Deferred (Owner Decision)** | Intentionally **left unchanged** to avoid altering CI/migration/deployment semantics without explicit approval. |
| DR-10 | Reusable parity SQL & `.dump.age` verifier handling | **Addressed** | `scripts/dr-parity-check.sql` created; `verify-backup.ts` handles `*.age`/`*.gpg` honestly. |
| DR-11 | Missing `.gitattributes` | **Addressed** | Added `*.sh text eol=lf` and `*.sql text eol=lf`. |
| DR-12 | Unencrypted `.toc` & stale `"AWS/Cloudflare"` privacy prose | **Deferred (Minor / Legal)** | `.toc` remains `chmod 600`; privacy page prose remains queued for legal review. |

---

## 4. Tests Executed & Actual Results

| Check | Exact Command / Scope | Result | Exit Code |
|---|---|---|---|
| Vitest DR suite | `.\node_modules\.bin\vitest.cmd run tests/stage-f/backup-verification.test.ts` | **1/1 file, 10/10 tests PASSED** (`678ms`; non-fatal Vite CJS/ESM config warning) | **`0`** |
| TypeScript type check | `.\node_modules\.bin\tsc.cmd --noEmit` | **0 errors** (`16s`) | **`0`** |
| Shell syntax (Git Bash) | `bash -n scripts/db-backup.sh` / `scripts/db-restore.sh` | Clean syntax on both scripts | **`0` / `0`** |
| Functional mock `T1` | Both `PROVENTA_BACKUP_AGE_PUBKEY` & `RECIPIENTS_FILE` set | Rejected mutually exclusive vars | **`2`** |
| Functional mock `T2` | `AGE-SECRET-KEY-` inside recipients file | Rejected private key inside recipients file | **`2`** |
| Functional mock `T3` | Comment-only empty recipients file | Rejected zero valid `age1` recipients | **`2`** |
| Functional mock `T4` | Production host on `db-restore.sh` (with bad `.sha256`) | Aborted **before** `sha256sum` ran | **`2`** |
| Functional mock `T5` | Partial dump followed by `pg_restore` failure (`exit 9`) | `trap` cleaned up partial file (**`LEFTOVER_FILES=0`**) | **`9`** |
| Functional mock `T6` | Ambiguous/non-numeric emptiness query output (`not-a-number`) | Aborted fail-closed (`ambiguous or non-numeric`) | **`2`** |
| Functional mock `T7` | Non-empty target (`1` user object/schema) | Aborted fail-closed (`Target database is NOT empty`) | **`2`** |

*(Note: `scripts/dr-parity-check.sql` was verified statically for syntax/read-only safety; live PostgreSQL execution awaits authorized Phase 2 / staging rehearsal since Docker & DB connections were excluded in Phase 1.)*

---

## 5. Backward Compatibility Assessment
- **Existing single-recipient backups (`PROVENTA_BACKUP_AGE_PUBKEY`):** Fully preserved (mutually exclusive with `PROVENTA_BACKUP_AGE_RECIPIENTS_FILE`).
- **Existing unencrypted local test backups:** Preserved with explicit `UNENCRYPTED_LOCAL_ARCHIVE` warning.
- **`verify-backup.ts` existing callers (`launch-readiness-independent-audit.test.ts` imports `verifySnapshotIntegrity`):** Unchanged signature & behavior.
- **No schema, migration, `package.json`, or CI workflow changes.**

---

## 6. Security & Recovery Implications
- Eliminates the brief default-umask exposure window (`umask 077` before dump/TOC/checksum) and prevents leaked plaintext partial dumps on failure (`trap EXIT`).
- Prevents accidental commits/injection of `AGE-SECRET-KEY-` private keys inside recipients files and removes single-operator lockout risk once the owner configures primary + offline break-glass public keys.
- Blocks unsafe restores against Production/pooler hosts **before** touching checksum files or opening connections, and rejects non-empty databases even when only views, sequences, types, routines, or custom schemas exist.
- Note: No real `age` keys exist yet — operators must generate and store them securely outside the repository before Production use.

---

## 7. Remaining External Dependencies & Manual Owner Actions
1. Create primary + offline break-glass `age` keypairs manually and populate an out-of-repo `age-recipients.txt` (public keys only).
2. Decide on `.github/workflows/ci-cd.yml` (`postgres:16-alpine` → `18-alpine`, `prisma db push` → `migrate deploy` evaluation).
3. Approve Phase 2 (local ephemeral Docker **202-model / 18-migration** synthetic rehearsal using `scripts/dr-parity-check.sql`).
4. Approve Cloudflare R2 backup bucket, append-only upload token, object-lock/lifecycle rules, scheduled backup runner + alerting, Neon staging branch TLS rehearsal, and CA/legal retention sign-off.
5. Legal review of stale `"AWS/Cloudflare"` prose in `src/app/(public)/legal/privacy/page.tsx:155`.

---

## 8. Safety & Exclusion Confirmation
- Zero Docker startup or container/volume/network creation.
- Zero database connections (Neon, staging, or Production); zero migrations or writes.
- Zero Cloudflare R2 setup, external accounts, tokens, credentials, AWS, or spending (**₹0**).
- Zero env/secret/domain/alias/Vercel changes; zero pushes, merges, rebases, commits, or `main` edits.
- Zero unrelated project (e.g., MEDICLIQ) changes; Stage G.1 rehearsal was **not** repeated.
- Single primary agent only.

---

## 9. Final Git Status & Diff Summary
- **Branch / `HEAD`:** `feat/proventa-master-p1-foundation` @ `ad86367da0ac3b58bc86540a2048a7f284d75548`
- **Protected `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e`
- **Modified tracked (`6`):** `PROVENTA_DISASTER_RECOVERY_PLAN.md`, `PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md`, `scripts/db-backup.sh`, `scripts/db-restore.sh`, `scripts/verify-backup.ts`, `tests/stage-f/backup-verification.test.ts` (`349 insertions, 145 deletions`)
- **New untracked (`3`):** `.gitattributes`, `scripts/dr-parity-check.sql`, `PROVENTA_PHASE_1_NO_COST_DR_HARDENING_REPORT.md`
- **Preserved pre-existing untracked (`6`):** `PROVENTA_STAGE_E0_DEPENDENCY_AND_EXECUTION_ROADMAP.md`, `PROVENTA_STAGE_E0_PRE_PRODUCTION_READINESS_AUDIT.md`, `PROVENTA_STAGE_E1_CONSOLIDATED_ALL_7_REPORTS.md`, `PROVENTA_STAGE_G1_FINAL_CLOSURE_REPORT.md`, `PROVENTA_STAGE_G1_POSTGRESQL_DR_QUALIFICATION_REPORT.md`, `PROVENTA_STAGE_G2_READ_ONLY_DR_ARCHITECTURE_AUDIT.md`
- *(Notice: `.gitattributes` cleanly removed CRLF warnings on `scripts/db-backup.sh` and `scripts/db-restore.sh`.)*

**STOP — Phase 2 has NOT been started. Awaiting project-owner review and explicit authorization.**
