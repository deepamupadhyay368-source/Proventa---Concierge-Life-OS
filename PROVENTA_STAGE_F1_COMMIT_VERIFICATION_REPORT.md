# PROVENTA — Stage F.1 Commit Verification Report (Read-Only)

**Date:** 2026-12-30  
**Mode:** Read-only verification (no tracked files modified, no commit created, no DB connections, no software installed, Docker not started, zero AWS, ₹0 spend)  
**Worktree:** `C:\Users\Deepam\.gemini\antigravity\scratch\proventa-wt-stage2d-p1`  
**Branch:** `feat/proventa-master-p1-foundation`  
**Verified Commit (HEAD):** `537f9c51c46fb1ee5a7302fd8cd0ddfa39aa20b3`  
**Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (unchanged)  
**Final Verdict:** **`PASS WITH CONDITIONS`**

---

## Executive Summary

Commit `537f9c51c46fb1ee5a7302fd8cd0ddfa39aa20b3` implements the Stage F.1 PostgreSQL native backup, restore, and archive verification hardening across the exact 6 expected files. All safety guards (unpooled host enforcement, Production host protection, fail-closed `.sha256` validation, non-empty target DB rejection, `--exit-on-error --single-transaction`, no destructive `--clean`, honest `TOOL_UNAVAILABLE` reporting, and accurate encryption logging) passed inspection, and the targeted test suite passed `7/7` (exit `0`).

The verdict is **`PASS WITH CONDITIONS`** due to non-blocking documentation drift, CLI verification strictness defaults, `DIRECT_URL` argv fallback hygiene, and the continuing external blocker for live native DR rehearsal (PostgreSQL client utilities absent, Docker stopped, no empty disposable database provisioned).

---

## A. Git Verification — PASS

- **Branch:** `feat/proventa-master-p1-foundation`
- **HEAD:** `537f9c51c46fb1ee5a7302fd8cd0ddfa39aa20b3` (`chore(stage-f): harden native backup/restore/verify scripts and add DR runbook`, `Wed Dec 30 12:19:16 2026 +0530`)
- **Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (unchanged)
- **Commit Diff (`6 files changed, 736 insertions(+), 70 deletions(-)`):**
  - `PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md` (+170)
  - `PROVENTA_STAGE_F_POSTGRESQL_DR_QUALIFICATION_REPORT.md` (+74)
  - `scripts/db-backup.sh` (128±)
  - `scripts/db-restore.sh` (125±)
  - `scripts/verify-backup.ts` (169±)
  - `tests/stage-f/backup-verification.test.ts` (+140)
- **Working Tree Status (`git status --short`):** All tracked files clean. Pre-existing untracked report files preserved untouched:
  - `PROVENTA_STAGE_E0_DEPENDENCY_AND_EXECUTION_ROADMAP.md`
  - `PROVENTA_STAGE_E0_PRE_PRODUCTION_READINESS_AUDIT.md`
  - `PROVENTA_STAGE_E1_CONSOLIDATED_ALL_7_REPORTS.md`
  - *(Plus this uncommitted report: `PROVENTA_STAGE_F1_COMMIT_VERIFICATION_REPORT.md`)*

---

## B. `scripts/db-backup.sh` (125 lines) — PASS (with minor note)

| Requirement | Result | Evidence |
|---|---|---|
| Required tool check | PASS | Requires `pg_dump`, `pg_restore`, `sha256sum`; exits `2` if missing. |
| Direct unpooled connection | PASS | Rejects `*-pooler*` hosts with exit `2`. |
| Production-host protection | PASS | Requires `PROVENTA_ALLOW_PROD_BACKUP=YES` for `ep-gentle-butterfly-b3rhjylc` / `neon-aqua-coin`; exits `2` otherwise. |
| `PGPASSFILE` permissions | PASS | When `PGPASSFILE` is set, verifies file exists and enforces mode `600` or `400` via `stat`; exits `2` otherwise. |
| Custom-format `pg_dump` | PASS | Uses `pg_dump --format=custom --compress=9 --no-owner --no-privileges --file="${BACKUP_FILE}"` with `PGSSLMODE=require`. |
| SHA-256 & TOC verification | PASS | Runs `pg_restore --list "${BACKUP_FILE}" > "${TOC_FILE}"`, writes `sha256sum`, sets `chmod 600`. |
| Accurate encryption claims | PASS | Encrypts via `age -r "${PROVENTA_BACKUP_AGE_PUBKEY}"` and removes plaintext `.dump`/`.sha256` when set; otherwise logs explicit `UNENCRYPTED_LOCAL_ARCHIVE` warning. |
| Retention / observability | PASS | Logs duration in ms, applies 30-day local rotation, notes off-host R2 archival is externally gated. |

**Minor Notes (non-blocking):**
- Fallback branch (lines 83–91) passes `--dbname="${DIRECT_URL}"` on CLI argv when `PGHOST` is unset, which can expose the URL to process inspection (`ps`) on multi-user hosts. Prefer `PGHOST` + `PGPASSFILE`.
- `PGPASSFILE` validation runs only when non-empty (`if [ -n "${PGPASSFILE:-}" ]`).
- When `age` encryption succeeds, plaintext `.dump` and `.sha256` are removed leaving `.dump.age` and `.dump.age.sha256`; callers must decrypt before running `pg_restore` or `verify-backup.ts`.

---

## C. `scripts/db-restore.sh` (129 lines) — PASS (with minor note)

| Requirement | Result | Evidence |
|---|---|---|
| Required tool check | PASS | Requires `pg_restore`, `psql`, `sha256sum`; exits `2` if missing. |
| Missing archive / `.sha256` | PASS | Fails closed (exit `2`: `Required checksum file ... is missing. Restore aborted.`). |
| Checksum mismatch | PASS | Fails closed (exit `2` via `sha256sum -c`). |
| Pre-connect TOC check | PASS | Runs `pg_restore --list "${BACKUP_FILE}" >/dev/null`; exits `2` on failure. |
| Production & pooler rejection | PASS | Unconditionally aborts (exit `2`) on `ep-gentle-butterfly-b3rhjylc`, `neon-aqua-coin`, and `*-pooler*`. |
| Non-empty target DB rejection | PASS | Queries `information_schema.tables` base table count; aborts (exit `2`) if `!= "0"`. |
| Explicit confirmation | PASS | Requires `YES` interactively or via `PROVENTA_RESTORE_CONFIRM=YES`. |
| Atomic non-destructive restore | PASS | Uses `--no-owner --no-privileges --exit-on-error --single-transaction`. No `--clean` flag in any active command (referenced only in comment on line 10). |

**Minor Note (non-blocking):**
- Fallback branch (lines 82, 118) passes `DIRECT_URL` on CLI argv when `PGHOST` is unset. Prefer `PGHOST` + `PGPASSFILE`.

---

## D. `scripts/verify-backup.ts` (163 lines) — PASS (with condition)

| Requirement | Result | Evidence |
|---|---|---|
| Actual archive SHA-256 | PASS | Computes real on-disk SHA-256 of `archivePath`; rejects missing or 0-byte archive. |
| Fail-closed checksum validation | PASS | Parses `.sha256` via `parseExpectedSha256File` and compares with `crypto.timingSafeEqual` (`verifySnapshotIntegrity`); fails closed on missing, malformed, or mismatched checksums. |
| `pg_restore --list` validation | PASS | Executes `pg_restore --list` via `execFileSync`; parses non-comment entries; returns `INVALID_ARCHIVE` on error or 0 entries. |
| Missing utility honesty | PASS | On `ENOENT` / missing `pg_restore`, reports `tocStatus: 'TOOL_UNAVAILABLE'` rather than claiming TOC validation passed. |

**Condition / Caller Nuance:**
- When `requireTocVerification` (`PROVENTA_REQUIRE_TOC=true`) is false/unset (the default CLI behavior), `verified` evaluates to `true` whenever `checksumMatch === true && tocStatus !== 'INVALID_ARCHIVE'`. Strict workflows and CI gates must set `PROVENTA_REQUIRE_TOC=true` or explicitly check `tocStatus` to avoid treating `TOOL_UNAVAILABLE` as a full TOC-verified pass.

---

## E. Test Execution — PASS

- **Command:** `.\node_modules\.bin\vitest run tests/stage-f/backup-verification.test.ts 2>&1; Write-Host "VITEST EXIT: $LASTEXITCODE"`
- **Result:** `Test Files 1 passed (1)`, `Tests 7 passed (7)`, `Duration 570ms`, **`VITEST EXIT: 0`**
- **Note:** One non-fatal Vite ESM/CJS warning on `vitest.config.ts`. TypeScript typecheck was not re-run in this read-only pass because no source code changed after `tsc.cmd --noEmit` exited `0` in Stage F.

---

## F. Documentation Audit (`PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md`, 170 lines) — PASS WITH DRIFT

Core commands, flags (`-Fc -Z 9`, `--exit-on-error --single-transaction`, no `--clean`), host guards, `.sha256` fail-closed behavior, and RPO/RTO non-claim disclaimers match the hardened scripts.

**Identified Mismatches / Remaining Documentation Gaps:**
1. **Stale Section 7 (lines 167–170):** Still lists `scripts/db-backup.sh`, `scripts/db-restore.sh`, and `scripts/verify-backup.ts` as *"Known Gaps to Remediate (Requires Approval Before Editing)"*, even though commit `537f9c51` already implemented those remediations.
2. **Minor Runbook Snippet Drift:**
   - §2 example shows `pg_dump --verbose` and commented-out `age` encryption, and omits `PROVENTA_ALLOW_PROD_BACKUP` and `PGPASSFILE` permissions enforcement.
   - §3 snippet omits `PROVENTA_RESTORE_CONFIRM=YES`, the `*-pooler*` guard, and the pre-connect `pg_restore --list` check present in `scripts/db-restore.sh`.
3. **Pre-commit References in Stage F Report (`PROVENTA_STAGE_F_POSTGRESQL_DR_QUALIFICATION_REPORT.md`):** Header `HEAD` cites pre-commit `d4679965` and §4 item 4 still refers to *"Optional Script Hardening"*.
4. **Encrypted Restore Workflow:** Document decrypting `.dump.age` (and verifying `.dump.age.sha256`) before invoking `pg_restore` or `verify-backup.ts` when `PROVENTA_BACKUP_AGE_PUBKEY` is enabled.
5. **Off-Host R2 Archival:** `scripts/db-backup.sh` does not yet upload encrypted archives to Cloudflare R2 (remains externally gated on credentials).

---

## Conditions for Closing Stage F Verification

1. **Live Native DR Rehearsal (Externally Blocked):** Install/enable `pg_dump`, `pg_restore`, and `psql` (or start Docker / provide an isolated empty disposable PostgreSQL DB) to execute a real backup-and-restore rehearsal and measure actual RPO/RTO.
2. **Strict TOC Enforcement in Automation:** Require `PROVENTA_REQUIRE_TOC=true` (or inspect `tocStatus`) whenever invoking `scripts/verify-backup.ts` in automated pipelines.
3. **Documentation Sync (Next Docs Pass):** Update `PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md` §2, §3, and §7 (plus decrypt instructions for `.dump.age`) and refresh `PROVENTA_STAGE_F_POSTGRESQL_DR_QUALIFICATION_REPORT.md` references to match `537f9c51`.
4. **Credential Hygiene & Off-Host Durability:** Use `PGHOST` + `PGPASSFILE` (`chmod 600`) in preference to the `DIRECT_URL` CLI fallback, and integrate off-host encrypted Cloudflare R2 upload once credentials are approved.

---

## Boundary Confirmation

- No tracked files edited, formatted, staged, committed, reset, or reverted.
- This report is intentionally left **uncommitted**.
- No software installed; Docker not started; no database connections opened.
- Protected Production `main` remains at `d97d777400f5a9c691c8343f6f81b9b29ec0751e`.
- Zero AWS usage, zero paid services, **₹0 spend**.
- Stage F.2 has **not** been started.
