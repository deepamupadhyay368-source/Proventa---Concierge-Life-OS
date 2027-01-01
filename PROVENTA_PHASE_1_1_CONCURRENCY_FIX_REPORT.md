# PROVENTA — Phase 1.1: Backup Concurrency & Cleanup Safety Fix Report

**Date:** 2026-12-30  
**Worktree:** `C:\Users\Deepam\.gemini\antigravity\scratch\proventa-wt-stage2d-p1`  
**Branch:** `feat/proventa-master-p1-foundation`  
**Starting & Final HEAD (Unchanged — No Commit Created):** `ad86367da0ac3b58bc86540a2048a7f284d75548`  
**Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (**UNCHANGED**)  
**Final Verdict:** **`PASS WITH CONDITIONS`**  
*(Both approved fixes — exclusive `flock` concurrency protection + unique per-run filenames, and accurate ownership-tracked cleanup messaging — are implemented and mock-validated locally. Kernel-level Linux `flock` FD-release verification and live PostgreSQL / `age` execution remain deferred until an approved POSIX/Docker phase because stock Windows Git Bash does not bundle `flock` and Docker/DBs were excluded in Phase 1.1.)*

---

## 1. Starting & Final HEAD
- **Starting `HEAD`:** `ad86367da0ac3b58bc86540a2048a7f284d75548`
- **Final `HEAD`:** `ad86367da0ac3b58bc86540a2048a7f284d75548` (uncommitted edits awaiting owner review)
- **Protected `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (unchanged)

---

## 2. Exact Files Changed in Phase 1.1
- `scripts/db-backup.sh` — Implemented Fix A (`flock` exclusive lock + unique `_pid$$` filename + pre-existing artifact guard) and Fix B (`ARTIFACTS_ARMED`, exact `removed` count messaging, `INT`/`TERM` traps, FD 9 release).
- `PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md` — Documented `flock` dependency, `.proventa-backup.lock` behavior, unique per-run filename (`proventa_db_<UTC>_pid<PID>.dump*`), and accurate cleanup messaging.
- `tests/stage-f/backup-verification.test.ts` — Added static assertions for `flock`, `INT`/`TERM` traps, `ARTIFACTS_ARMED=1`, `_pid$$`, and conditional `if [ "${removed}" -gt 0 ]` messaging.
- `PROVENTA_PHASE_1_1_CONCURRENCY_FIX_REPORT.md` — This report.

*(All prior Phase 1 edits in `PROVENTA_DISASTER_RECOVERY_PLAN.md`, `scripts/db-restore.sh`, `scripts/verify-backup.ts`, `.gitattributes`, `scripts/dr-parity-check.sql`, and all 7 pre-existing untracked reports remain preserved untouched.)*

---

## 3. Fix A — Locking Design & Concurrency Behavior
- **Mandatory `flock` binary check:** Added `flock` to step 1's required-binary loop (`for bin in date flock pg_dump pg_restore sha256sum stat find; do`). Fails closed with exit `2` when `flock` is absent — **never** falls back to unsafe concurrency.
- **Exclusive non-blocking per-directory lock:** Opens `${BACKUP_DIR}/.proventa-backup.lock` on FD `9` (`exec 9>"${LOCK_FILE}"`) and runs `flock -n 9`. If another run holds the lock, aborts immediately with exit `2` **before** generating artifact filenames or setting `ARTIFACTS_ARMED=1`.
- **Automatic lock release & safe lockfile retention:** Explicit `exec 9>&-` closes FD `9` in `cleanup_partial()` on `EXIT`, and `INT`/`TERM` traps exit `130`/`143` so `EXIT` runs cleanly. The `.proventa-backup.lock` inode is intentionally **not** deleted (standard `flock` best practice) and is unaffected by the `proventa_db_*.dump*` 30-day rotation glob.
- **Unique per-run filenames + overwrite refusal:** Archive base changed to `proventa_db_${TIMESTAMP}_pid$$` (preserving `.dump*` naming, 30-day rotation glob, and `scripts/db-restore.sh` compatibility), and checks `[ -e "${existing}" ]` across all 5 candidate paths before arming cleanup or invoking `pg_dump`.

---

## 4. Fix B — Cleanup Ownership & Accurate Messaging
- Added `ARTIFACTS_ARMED=0` (flipped to `1` only *after* pre-flight checks, lock acquisition, and uniqueness checks pass).
- Inside `cleanup_partial()`, artifact deletion runs **only** when `COMPLETED -ne 1`, `rc -ne 0`, **and** `ARTIFACTS_ARMED -eq 1`.
- Counts each existing owned file removed (`removed=$((removed + 1))`) and prints `FAIL-CLOSED: Removed ${removed} incomplete backup artifact(s) for this failed run (exit=${rc}).` **only when `removed > 0`**.
- Pre-flight failures, lock contention, and normal completions emit **zero** cleanup messages and never touch completed or pre-existing backups.

---

## 5. Tests Executed, Commands, Results & Exit Codes

*(All bash scenario tests used **mocked** binaries inside an isolated temp directory — zero PostgreSQL, zero Docker, zero real `age` keys. Stock Windows Git Bash lacks native `flock`, so `T1`–`T6` and `T8` simulated exclusive locking with a `mkdir`-sentinel `flock` shim, while `T7` verified real missing-`flock` fail-closed rejection.)*

| Check | Result | Exit Code |
|---|---|---|
| `.\node_modules\.bin\vitest.cmd run tests/stage-f/backup-verification.test.ts` | **1/1 file, 10/10 tests PASSED** (`553ms`; non-fatal Vite CJS/ESM config warning) | **`0`** |
| `bash -n scripts/db-backup.sh` (Git Bash) | Clean shell syntax | **`0`** |
| `T1_NORMAL_SINGLE_RECIPIENT` (mocked) | Created `..._pid2042.dump.age`, `.dump.age.sha256`, `.dump.toc`; `CLEANUP_MSG=0` | **`0`** |
| `T2_PREFLIGHT_NO_MSG` (no `PGPASSFILE`, mocked) | Rejected fail-closed; **`CLEANUP_MSG=0`** (no false removal claim) | **`2`** |
| `T3_PARTIAL_DUMP_FAIL` (`MOCK_DUMP_RC=7`, mocked) | `LEFTOVER_FILES=0`; `Removed 1 incomplete backup artifact(s)` | **`7`** |
| `T4_ENCRYPT_FAIL` (`MOCK_AGE_RC=5`, mocked) | Pre-existing `..._pid1.dump.age` **untouched**; `Removed 3 incomplete backup artifact(s)` | **`5`** |
| `T5_CONCURRENT_P1` (simultaneous backup 1, mocked) | Completed cleanly (`..._pid2142.dump.age`, `.sha256`, `.toc`) | **`0`** |
| `T6_CONCURRENT_P2_BLOCKED` (simultaneous backup 2, mocked) | Blocked by lock; **`CLEANUP_MSG=0`**; process 1 artifacts untouched | **`2`** |
| `T7_MISSING_FLOCK` (real missing binary) | `Required binary 'flock' is not installed on PATH.`; `CLEANUP_MSG=0` | **`2`** |
| `T8_REACQUIRE_AFTER_FAIL` (fail → next run, mocked) | First failed (`7`), next succeeded (`0`) after lock release | **`7` → `0`** |

---

## 6. Backward Compatibility Assessment
- Existing single-recipient (`PROVENTA_BACKUP_AGE_PUBKEY`), multi-recipient (`PROVENTA_BACKUP_AGE_RECIPIENTS_FILE`), and unencrypted local backup configurations remain compatible.
- `scripts/db-restore.sh` and `scripts/verify-backup.ts` accept `proventa_db_<UTC>_pid<PID>.dump*` with zero changes.
- **Breaking environment requirement (intentional fail-closed safety):** `flock` must be present on `PATH` (standard on Debian/Ubuntu `util-linux` and Alpine BusyBox; **absent** in stock Windows Git Bash).

---

## 7. Remaining Limitations (Not Tested in Phase 1.1)
1. **Kernel-level Linux `flock` test:** Real OS FD-9 lock contention and signal (`SIGINT`/`SIGTERM`) release must be verified on a real Linux/Docker host in an approved future phase.
2. **Live PostgreSQL 18 + real `age -R` / `age -r` rehearsal** using the Phase 1.1 scripts remains pending.
3. **Note on `MOCK_LOCK_SENTINEL`:** Real kernel `flock` automatically unlocks on exit/crash; the mock harness manually removed its `mkdir` sentinel between sequential runs because Git Bash lacked `flock`.
4. **All prior Phase 1 / G.2 external dependencies remain open** (Cloudflare R2 backup bucket, scheduler/alerting, Neon staging copy, offline `age` key custody, CI decision, CA/legal retention sign-off).

---

## 8. Git Status & Diff Summary
- **Cumulative diff vs `ad86367da0ac3b58bc86540a2048a7f284d75548`:** `6 files changed, 398 insertions(+), 145 deletions(-)`
  - Modified tracked (`6`): `PROVENTA_DISASTER_RECOVERY_PLAN.md`, `PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md`, `scripts/db-backup.sh`, `scripts/db-restore.sh`, `scripts/verify-backup.ts`, `tests/stage-f/backup-verification.test.ts`
  - Untracked (`10` incl. this report): `.gitattributes`, `scripts/dr-parity-check.sql`, `PROVENTA_PHASE_1_NO_COST_DR_HARDENING_REPORT.md`, `PROVENTA_PHASE_1_1_CONCURRENCY_FIX_REPORT.md`, plus the 6 preserved E.0/E.1/G.1/G.2 reports.
- **Branch / `HEAD`:** `feat/proventa-master-p1-foundation` @ `ad86367da0ac3b58bc86540a2048a7f284d75548`
- **Protected `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e`

---

## 9. Confirmation of Excluded Actions
- Zero Docker startup or container execution.
- Zero database connections (local, Neon, staging, or Production).
- Zero Cloudflare R2, AWS, external credentials, cloud services, paid provisioning, or spending (**₹0**).
- Zero CI workflow or unrelated file modifications.
- Zero commits, pushes, merges, or deployments.
- Single primary agent only. **STOP — Phase 2 has NOT been started. Awaiting owner review.**
