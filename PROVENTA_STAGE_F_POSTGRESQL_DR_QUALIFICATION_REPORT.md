# PROVENTA — STAGE F: POSTGRESQL DR QUALIFICATION REPORT

**Date:** 2026-12-30  
**Worktree:** `C:\Users\Deepam\.gemini\antigravity\scratch\proventa-wt-stage2d-p1`  
**Branch:** `feat/proventa-master-p1-foundation`  
**Audit Baseline Commit (Stage F / F.1):** `d467996590906f8f066ec69d6c19b7453d93f719` → hardened & committed at `537f9c51c46fb1ee5a7302fd8cd0ddfa39aa20b3` *(Stage F.1.2 closure edits uncommitted, awaiting approval)*  
**Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (**UNTOUCHED**)  
**Final Verdict:** **`BLOCKED — ENVIRONMENT REQUIREMENT`** *(Native live backup/restore rehearsal still blocked; RPO/RTO NOT YET MEASURED)*

*(No Stage F.1.2 commit created; awaiting explicit approval. Zero Production DB access, zero AWS, zero software installed, zero Docker started, zero disposable DB provisioned, **₹0** spend.)*

---

## 1. Phase 1 — Environment Audit Findings

| Audit Item | Result | Evidence |
|---|---|---|
| Git branch & HEAD | **PASS** | `feat/proventa-master-p1-foundation` @ `d467996590906f8f066ec69d6c19b7453d93f719` |
| Production `main` isolation | **PASS** | `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (unchanged) |
| Working tree | **PASS** | Only 3 pre-existing untracked report files (`PROVENTA_STAGE_E0_*.md`, `PROVENTA_STAGE_E1_CONSOLIDATED_ALL_7_REPORTS.md`) |
| `pg_dump` | **BLOCKED** | `NOT FOUND` on `PATH` and absent from `C:\Program Files\PostgreSQL` |
| `pg_restore` | **BLOCKED** | `NOT FOUND` on `PATH` and absent from `C:\Program Files\PostgreSQL` |
| `psql` / `pg_isready` | **BLOCKED** | `NOT FOUND` on `PATH` and absent from `C:\Program Files\PostgreSQL` |
| Docker CLI / Daemon | **BLOCKED** | `docker.exe` present (`C:\Program Files\Docker\Docker\resources\bin\docker.exe`), but daemon is **NOT running** (`npipe:////./pipe/docker_engine` not found; access denied to `.docker/config.json`). Not started per Stage F rules. |
| Staging DB identity (masked) | **PASS** | Host `ep-raspy-cake-bitrl3yd-pooler.c-5.ap-southeast-1.aws.neon.tech` (`contains prod id: False`, `contains staging id: True`). *(Direct unpooled endpoint required for native `pg_dump` / `pg_restore`.)* |
| Existing empty disposable DB | **BLOCKED** | None verified as currently provisioned; Stage F prohibits creating/provisioning one without approval. |
| PostgreSQL server version (prior evidence) | **REUSED** | Stage B.1 previously recorded `proventa-staging` endpoint as **PostgreSQL 18.7**. Not re-queried in Stage F. |

---

## 2. Audit & Remediation of Existing Backup & Recovery Scripts

*(Completed locally per owner selection — zero software installs, zero Docker start, zero DB connections.)*

| Script | Status | Hardening Completed & Verified |
|---|---|---|
| `scripts/db-backup.sh` | **PASS (Hardened F.1.2; Live Run Pending Tools)** | Enforces required binaries (`pg_dump`/`pg_restore`/`sha256sum`) and checks `age` **before** dumping when `PROVENTA_BACKUP_AGE_PUBKEY` is set; requires `PGHOST`/`PGDATABASE`/`PGUSER`/`PGPASSFILE` (`600`/`400`) with zero `DIRECT_URL` CLI argv fallback; refuses Neon `-pooler` hosts; requires explicit `PROVENTA_ALLOW_PROD_BACKUP=YES` for prod hosts; emits `.toc` via `pg_restore --list`, logs duration, performs real `age` encryption when key is set (else warns `UNENCRYPTED_LOCAL_ARCHIVE`), never claims fake encryption. |
| `scripts/db-restore.sh` | **PASS (Hardened F.1.2; Live Run Pending Tools)** | Requires `PGHOST`/`PGDATABASE`/`PGUSER`/`PGPASSFILE` (`600`/`400`) with zero `DIRECT_URL` CLI argv fallback; rejects encrypted `*.age`/`*.gpg` archives until decrypted; always aborts on forbidden Production hosts (`ep-gentle-butterfly-b3rhjylc`, `neon-aqua-coin`) and `-pooler` hosts; **fails closed on missing/mismatched `.sha256`**; validates TOC before connect; **aborts if target DB has `>0` base tables**; removes `--clean`; executes `--exit-on-error --single-transaction`; logs duration. |
| `scripts/verify-backup.ts` | **PASS (Hardened F.1.2; Unit-Tested)** | Real on-disk SHA-256 (`timingSafeEqual`), fail-closed missing/corrupt `.sha256` rejection, and **strict-by-default** `pg_restore --list` TOC parsing. Honestly reports `TOOL_UNAVAILABLE` when `pg_restore` is absent and **never** represents `TOOL_UNAVAILABLE` as `verified: true` (returns `verificationStatus: 'FAILED'` in strict/default mode, or `'CHECKSUM_ONLY_UNVERIFIED_TOC'` with `verified: false` when `requireTocVerification: false`). |
| `tests/stage-f/backup-verification.test.ts` | **PASS (See F.1.2 Closure Report)** | Covers checksum validation, missing/corrupt archives, `TOOL_UNAVAILABLE` strict/default vs explicit checksum-only mode, full TOC pass, and shell-script guard assertions including absence of active `DIRECT_URL` argv usage. |
| `scripts/stage4b-neon-recovery-drill.mjs` | **BLOCKED** | Fail-closed Neon branching drill; requires `NEON_API_KEY` + `NEON_STAGING_PROJECT_ID` (absent). |
| `scripts/db/bootstrap-fresh-db.mjs` | **PASS (PRIOR)** | Stage B.1 verified empty-DB bootstrap (`198` tables, `17` migrations; updated to `18` migrations after Stage E.1) and fail-closed guards. Must **never** run on populated DBs. |

---

## 3. Phase 3 — Disposable Restore Rehearsal Status

| Qualification Check | Status | Notes |
|---|---|---|
| Create native `pg_dump -Fc` backup | **BLOCKED** | `pg_dump` not installed on host; Docker daemon not running |
| Restore via `pg_restore` into separate empty disposable DB | **BLOCKED** | `pg_restore` not installed; no disposable empty DB provisioned |
| Verify schemas, tables, sequences, indexes, constraints, FKs | **NOT TESTED** | Awaits native restore rehearsal |
| Compare source vs restored row counts (all 198+ tables) | **NOT TESTED** | Awaits native restore rehearsal |
| Verify critical PROVENTA data relationships | **NOT TESTED** | Prior Stage B.1 **logical** 7-table 17-row wipe-to-0 + restore passed (`SHA256_EXACT_MATCH: true`); **native binary** rehearsal remains pending |
| Record native backup & restore durations (RTO) | **NOT TESTED** | No measured RPO/RTO claimed |
| Verify `.dump` SHA-256 checksum integrity | **NOT TESTED** | Awaits native dump file |

---

## 4. Exact Prerequisites to Unblock Stage F

1. **Tooling Host:** Provide either (a) a machine/CI runner with PostgreSQL client tools (`pg_dump`, `pg_restore`, `psql` matching **PostgreSQL 18.x**), **or** (b) permission to start Docker Desktop and pull `postgres:18-alpine`.
2. **Disposable Empty Database:** Provide or approve creating an isolated empty disposable PostgreSQL DB (e.g., temporary Neon staging branch or ephemeral local container) strictly separate from `neondb` and Production.
3. **Unpooled Staging Credentials (`PGPASSFILE`):** Supply staging unpooled endpoint details via `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, and a `0600` `PGPASSFILE` (never pooler host, never `DIRECT_URL` on CLI argv, never Production).
4. **Script Hardening Status:** **COMPLETED locally (Stage F.1 commit `537f9c51` + Stage F.1.2 closure edits).** Remaining external infrastructure (private encrypted Cloudflare R2 upload automation, `age` key management, and scheduled backup runner) is not yet implemented and awaits explicit approval/credentials.

---

## 5. Safety Confirmation
- Zero Production DB access, migrations, or writes.
- Zero pushes, merges, deployments, or env changes.
- Zero software installed, zero Docker started, zero DB provisioned.
- Zero AWS · **₹0** spend · Zero credentials exposed.
- Single primary agent only.
