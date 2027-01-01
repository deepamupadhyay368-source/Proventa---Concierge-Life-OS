# PROVENTA — Stage F.1.2 Final DR Script & Documentation Closure Report

**Date:** 2026-12-30  
**Worktree:** `C:\Users\Deepam\.gemini\antigravity\scratch\proventa-wt-stage2d-p1`  
**Branch:** `feat/proventa-master-p1-foundation`  
**Baseline HEAD (Unchanged — No Commit Created):** `537f9c51c46fb1ee5a7302fd8cd0ddfa39aa20b3`  
**Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (unchanged)  
**Final Verdict:** **`PASS WITH CONDITIONS`** *(All Stage F.1.2 script, test, and documentation conditions closed locally; live native backup/restore rehearsal and RPO/RTO measurement remain externally blocked.)*

---

## Executive Summary

All actionable script, verification, test, and documentation conditions from [PROVENTA_STAGE_F1_COMMIT_VERIFICATION_REPORT.md](file:///C:/Users/Deepam/.gemini/antigravity/scratch/proventa-wt-stage2d-p1/PROVENTA_STAGE_F1_COMMIT_VERIFICATION_REPORT.md) have been resolved in the working tree (uncommitted, awaiting explicit approval). `scripts/db-backup.sh` and `scripts/db-restore.sh` no longer accept or pass `DIRECT_URL` on CLI process arguments, require `PGHOST`/`PGDATABASE`/`PGUSER`/`PGPASSFILE` (`0600`/`0400`), check `age` before dumping, and reject encrypted archives before restore. `scripts/verify-backup.ts` is now strict-by-default and never marks `TOOL_UNAVAILABLE` as `verified: true`.

---

## Changes Applied (`6 files changed, 319 insertions(+), 183 deletions(-)`)

### Task 1 — Backup & Restore Credential Hygiene
- **`scripts/db-backup.sh`:**
  - Requires `PGHOST`, `PGDATABASE`, `PGUSER`, and `PGPASSFILE` (exits `2` if missing).
  - Removed `DIRECT_URL` CLI argument fallback completely (zero URLs in process argv; credentials never echoed).
  - Enforces `PGPASSFILE` permissions strictly `600` or `400` (fails closed if permissions cannot be read or are broader).
  - Preserves unpooled host guard (`*-pooler*` refused) and Production opt-in (`PROVENTA_ALLOW_PROD_BACKUP=YES`).
  - Checks `age` binary presence **before** invoking `pg_dump` when `PROVENTA_BACKUP_AGE_PUBKEY` is set so an unencrypted `.dump` is not left on disk.
  - Exports `PGPORT="${PGPORT:-5432}"` and `PGSSLMODE="${PGSSLMODE:-require}"`; clearly notes off-host Cloudflare R2 archival is not yet wired.
- **`scripts/db-restore.sh`:**
  - Requires `PGHOST`, `PGDATABASE`, `PGUSER`, and `PGPASSFILE` (`600`/`400`); removed `DIRECT_URL` CLI argument fallback completely.
  - Explicitly rejects encrypted archives (`*.age`, `*.gpg`) with exit `2` until decrypted and checksum-verified.
  - Preserves all prior safety guards: missing/mismatched `.sha256` fail-closed, pre-connect `pg_restore --list`, unconditional Production and `*-pooler*` rejection, empty-DB (`0` base tables) guard, `YES` confirmation, and atomic `--no-owner --no-privileges --exit-on-error --single-transaction` (zero `--clean`).

### Task 2 — Strict Archive Verification (`scripts/verify-backup.ts`)
- Added `verificationStatus: 'FULLY_VERIFIED' | 'CHECKSUM_ONLY_UNVERIFIED_TOC' | 'FAILED'` and `warnings: string[]`.
- Defaulted `requireTocVerification` to **`true`** (strict / fail-closed by default in both API and CLI: `process.env.PROVENTA_REQUIRE_TOC !== 'false'`).
- Changed `verified` condition to `errors.length === 0 && checksumMatch && tocStatus === 'VERIFIED'` so **`TOOL_UNAVAILABLE` can never be returned as `verified: true`** (even in explicit `requireTocVerification: false` checksum-only mode).
- Preserved honest `tocStatus: 'TOOL_UNAVAILABLE'` reporting and CLI exit code `1` whenever `!result.verified`.

### Task 3 — Documentation Closure
- **`PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md` (v1.1):**
  - Updated header, §1, §2, §3 (with new **§3A Decrypting & Verifying an Encrypted Archive (`.dump.age`)** and **§3B Hardened Restore Script**), and replaced obsolete §7 (*"Known Gaps to Remediate"*) with **Completed Local Hardening** vs **Proposed Future Infrastructure / Externally Gated Items**.
  - Documented exact credential requirements (`PGHOST`/`PGDATABASE`/`PGUSER`/`PGPASSFILE` mode `0600`/`0400`, zero `DIRECT_URL` argv), `verify-backup.ts` strict/checksum-only statuses, restore safeguards, and explicit RPO/RTO non-claim status.
- **`PROVENTA_STAGE_F_POSTGRESQL_DR_QUALIFICATION_REPORT.md`:**
  - Updated baseline/commit references (`d4679965` → committed `537f9c51`, uncommitted Stage F.1.2 closure edits pending approval).
  - Updated §2 hardening table and §4 item 4 (marked script hardening completed locally, removing obsolete *"Optional Script Hardening"* wording).
  - Retained explicit **`BLOCKED`** status for native backup/restore rehearsal and confirmed **RPO/RTO are NOT YET MEASURED**.

### Tests (`tests/stage-f/backup-verification.test.ts`)
- Updated `TOOL_UNAVAILABLE` assertions and added coverage for:
  - Default (omitted `requireTocVerification`) strict fail-closed behavior (`verified: false`, `verificationStatus: 'FAILED'`).
  - Explicit `requireTocVerification: true` strict failure.
  - Explicit `requireTocVerification: false` checksum-only mode (`tocStatus: 'TOOL_UNAVAILABLE'`, `verificationStatus: 'CHECKSUM_ONLY_UNVERIFIED_TOC'`, `verified: false`, warning logged).
  - Checksum mismatch with readable TOC (`verified: false`, `verificationStatus: 'FAILED'`).
  - Missing archive (`verified: false`, `tocStatus: 'INVALID_ARCHIVE'`).
  - Shell-script assertions verifying zero active `DIRECT_URL` variable expansion / CLI URL args, required `PGHOST`/`PGDATABASE`/`PGUSER`/`PGPASSFILE` + `600`/`400` checks in both scripts, pre-dump `age` check, and encrypted-archive rejection (`*.age|*.gpg`).

---

## Task 4 — Verification Results (Exact Commands & Exit Codes)

| Check | Command | Result | Exit Code |
|---|---|---|---|
| Focused Vitest suite | `.\node_modules\.bin\vitest.cmd run tests/stage-f/backup-verification.test.ts` | **1 file passed, 9/9 tests passed** (`1.05s`; non-fatal Vite CJS/ESM config warning on `vitest.config.ts`) | **`0`** |
| TypeScript check | `.\node_modules\.bin\tsc.cmd --noEmit` | Passed with zero errors (`23s`) | **`0`** |
| Shell syntax (sandboxed WSL `bash`) | `bash -n scripts/db-backup.sh` / `scripts/db-restore.sh` | WSL `Bash/E_ACCESSDENIED` in sandbox (environment limitation) | `1` |
| Shell syntax (sandboxed Git Bash) | `& "C:\Program Files\Git\bin\bash.exe" -n ...` | MSYS `0xC0000022` in sandbox (known sandbox restriction) | `-1073741502` |
| Shell syntax (Git Bash) | `& "C:\Program Files\Git\bin\bash.exe" -n scripts/db-backup.sh` | Passed cleanly | **`0`** |
| Shell syntax (Git Bash) | `& "C:\Program Files\Git\bin\bash.exe" -n scripts/db-restore.sh` | Passed cleanly | **`0`** |
| CLI smoke test (default strict) | `npx.cmd tsx scripts/verify-backup.ts <temp.dump>` | `verified: false`, `verificationStatus: "FAILED"`, `tocStatus: "TOOL_UNAVAILABLE"`, `checksumMatch: true` | **`1`** (expected fail-closed) |
| CLI smoke test (`PROVENTA_REQUIRE_TOC=false`) | `PROVENTA_REQUIRE_TOC=false npx.cmd tsx scripts/verify-backup.ts <temp.dump>` | `verified: false`, `verificationStatus: "CHECKSUM_ONLY_UNVERIFIED_TOC"`, `tocStatus: "TOOL_UNAVAILABLE"`, `checksumMatch: true` | **`1`** (expected fail-closed) |

---

## Remaining External Conditions (Not Closable Locally)

1. **Live Native Backup/Restore Rehearsal (`BLOCKED`):** PostgreSQL 18.x client tools (`pg_dump`, `pg_restore`, `psql`) are absent, Docker is not running, and no isolated empty disposable database is provisioned. **RPO/RTO remain NOT YET MEASURED.**
2. **Off-Host Storage & Key Management (Proposed Future Infrastructure):** Cloudflare R2 encrypted archive upload and `age` private-key storage/rotation are not yet wired and await explicit approval/credentials.
3. **Commit Approval:** All 6 modified files and this report remain uncommitted awaiting explicit owner approval.

---

## Safety & Baseline Confirmation

- **Modified tracked files (uncommitted):** `scripts/db-backup.sh`, `scripts/db-restore.sh`, `scripts/verify-backup.ts`, `tests/stage-f/backup-verification.test.ts`, `PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md`, `PROVENTA_STAGE_F_POSTGRESQL_DR_QUALIFICATION_REPORT.md`
- **Preserved untracked files:** `PROVENTA_STAGE_E0_DEPENDENCY_AND_EXECUTION_ROADMAP.md`, `PROVENTA_STAGE_E0_PRE_PRODUCTION_READINESS_AUDIT.md`, `PROVENTA_STAGE_E1_CONSOLIDATED_ALL_7_REPORTS.md`, `PROVENTA_STAGE_F1_COMMIT_VERIFICATION_REPORT.md`, and this report (`PROVENTA_STAGE_F1_2_CLOSURE_REPORT.md`).
- **HEAD / `main` unchanged:** `537f9c51c46fb1ee5a7302fd8cd0ddfa39aa20b3` / `d97d777400f5a9c691c8343f6f81b9b29ec0751e`.
- Zero Production DB access, zero DB connections, zero software installs, zero Docker startup, zero pushes/merges/deployments/env changes, zero AWS, **₹0 spend**.
- Stage F.2 has **not** been started.
