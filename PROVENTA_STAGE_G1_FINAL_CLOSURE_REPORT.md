# PROVENTA — Stage G.1 Final Closure & DR Qualification Report

**Date:** 2026-12-30  
**Worktree:** `C:\Users\Deepam\.gemini\antigravity\scratch\proventa-wt-stage2d-p1`  
**Branch:** `feat/proventa-master-p1-foundation`  
**HEAD (Verified):** `ad86367da0ac3b58bc86540a2048a7f284d75548`  
**Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (**UNCHANGED**)  
**Primary Evidence Reconciled:** `PROVENTA_STAGE_G1_POSTGRESQL_DR_QUALIFICATION_REPORT.md` & `g1_rehearsal_evidence.log` (read-only reconciliation; zero tests or containers re-run)

---

## 1. Executive Verdict

**Verdict:** **`PASS WITH CONDITIONS`**

- **Local PostgreSQL 18.7 DR rehearsal:** **PASSED**
- **Committed backup and restore scripts (`scripts/db-backup.sh`, `scripts/db-restore.sh`):** **successfully exercised without modification**
- **Stage G.1 local qualification:** **COMPLETE**
- **Production DR qualification:** **NOT COMPLETE**
- **Commercial Production readiness:** **NOT CLEARED by this exercise**

---

## 2. Scope and Authorization Boundaries
- Consolidated documentation and evidence reconciliation across Stage G.1 Phase 1 (discovery), Phase 2 (authorization/isolation controls), and Phase 3 (local ephemeral Docker PostgreSQL 18.7 rehearsal).
- Strictly adhered to all safety boundaries: single primary agent only; zero Production/Neon/cloud DB connections; zero AWS services/SDKs/credentials/infrastructure; zero paid provisioning or spending (**₹0**); zero Docker startup or additional container runs during closure; zero modifications to application code, scripts, configuration, migrations, or workflows; zero commits, pushes, merges, deployments, or branch changes.
- All prior reports and untracked files preserved untouched.

---

## 3. Git and Production Isolation Baseline
- **Feature branch:** `feat/proventa-master-p1-foundation`
- **Verified `HEAD`:** `ad86367da0ac3b58bc86540a2048a7f284d75548` (matches expected)
- **Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (unchanged)
- **Tracked files (`git status --short`):** Clean (zero unexpected modifications)
- **Pre-existing untracked files preserved:**
  - `PROVENTA_STAGE_E0_DEPENDENCY_AND_EXECUTION_ROADMAP.md`
  - `PROVENTA_STAGE_E0_PRE_PRODUCTION_READINESS_AUDIT.md`
  - `PROVENTA_STAGE_E1_CONSOLIDATED_ALL_7_REPORTS.md`
  - `PROVENTA_STAGE_G1_POSTGRESQL_DR_QUALIFICATION_REPORT.md`
  - *(Plus this closure report: `PROVENTA_STAGE_G1_FINAL_CLOSURE_REPORT.md`)*

---

## 4. Phase 1 Discovery Summary
- Confirmed local Windows host lacked native PostgreSQL 18 client tools (`pg_dump`, `pg_restore`, `psql`), `age`, `sha256sum`, and `gh`, with `C:\Program Files\PostgreSQL` absent and Docker daemon stopped.
- Confirmed `.github/workflows/ci-cd.yml` runs on `ubuntu-latest` with **`postgres:16-alpine`** (version mismatch vs PG 18.x) and triggers only on `main` without `postgresql-client-18` or `age`.
- Confirmed zero local `.env` files (only `.env.example`), all 14 checked DB/DR/R2 environment variables `UNSET`, and clean LF line endings (`hasCR=False`) on both `scripts/db-backup.sh` and `scripts/db-restore.sh` (note: no `.gitattributes` file exists).
- Correctly **stopped at the Phase 2 Execution Gate** (`BLOCKED`) until explicit owner approval was granted for local ephemeral Docker execution.

---

## 5. Phase 2 Authorization and Safety Summary
- **Explicit owner approval granted** for Option A: temporary local Docker Desktop execution using two ephemeral `postgres:18-alpine` containers (source + empty target) and a temporary client container containing PostgreSQL 18 tools, `age`, `bash`, `coreutils`, and `openssl`.
- **Isolation controls enforced:**
  - Dedicated Docker network `pv-dr-g1-net` created with **`Internal=true`** (mathematically preventing outbound access to internet, Neon, cloud services, or Production).
  - Separate disposable random passwords stored solely inside container `PGPASSFILE` (`chmod 600`); temporary `age` keypair generated inside client container (`chmod 600`).
  - Zero `.env` files mounted; zero Production/cloud credentials accessed or printed.
  - Committed `scripts/db-backup.sh` and `scripts/db-restore.sh` copied read-only into the client container and executed unmodified.
  - Synthetic test records only (zero customer or real-world transaction data).

---

## 6. Phase 3 PostgreSQL 18.7 Execution Evidence
- **Docker Engine:** `29.10.1`
- **Image:** `postgres:18-alpine` (`postgres@sha256:8b91ad9fee480dd9c050dd82285299bd6922db2a7cf19afb00fdb936ec561ce5`)
- **Network:** `Internal=true Containers=pv-dr-g1-tgt pv-dr-g1-src pv-dr-g1-client`
- **Client Versions:** `pg_dump (PostgreSQL) 18.7`, `pg_restore (PostgreSQL) 18.7`, `psql (PostgreSQL) 18.7`, `age v1.4.0`, `sha256sum (GNU coreutils) 9.11`, `GNU bash, version 5.3.9(1)-release`
- **Source Server:** `PostgreSQL 18.7 on x86_64-pc-linux-musl, compiled by gcc (Alpine 15.2.0) 15.2.0, 64-bit` — **`TLS_ACTIVE=t`** (`PGSSLMODE=require` default)
- **Target Server:** `PostgreSQL 18.7 on x86_64-pc-linux-musl, compiled by gcc (Alpine 15.2.0) 15.2.0, 64-bit` — verified **empty (`TARGET_TABLE_COUNT_BEFORE_RESTORE=0`)** prior to restore
- **Rehearsal Window:** `2026-12-30T13:24:32.4353270+05:30` → `2026-12-30T13:25:45.8282893+05:30` (overall script exit `0`)

---

## 7. Backup, Encryption, Verification, and Restoration Results

*(All measured timings below are **LOCAL SYNTHETIC TEST RESULTS ONLY** on a 5-table, 35-row loopback Docker database — **NOT** Production RPO/RTO SLAs.)*

| Phase | Exit Code | Measured Duration (Local Synthetic Only) | Key Verified Evidence |
|---|---|---|---|
| Native Backup + `age` Encryption (`scripts/db-backup.sh`) | **`0`** | **`1,699 ms`** wall (`1,030 ms` internal `pg_dump`) *(prior run: `658 ms` wall / `296 ms` `pg_dump`)* | `proventa_db_20261230_075540Z.dump.age` (`20,383` B, mode `600`), `.dump.age.sha256` (`123` B, mode `600`), `.dump.toc` (`3,663` B, mode `600`); plaintext `.dump`/`.sha256` deleted by script; honest log noting R2 is not yet wired |
| Checksum + `age` Decryption + TOC Verify | **`0`** | **`393 ms`** wall | Encrypted `.dump.age` SHA-256 `OK` (`624d96a64ab2ffed43ea25760ebde4c337508d42cf9cfb729ffb624ca785c086`); decrypted `.dump` (`18,724` B, SHA-256 `08176a03316b5f2e2bd5513c133dae1e64a3bf85fac9bcd64144e157d93025c5`); **`47` TOC entries** |
| Atomic Non-Destructive Restore (`scripts/db-restore.sh`) | **`0`** | **`609 ms`** wall (`230 ms` internal `pg_restore`) | Target confirmed `0` base tables; restored via `--no-owner --no-privileges --exit-on-error --single-transaction` (zero `--clean`) |
| Combined Local Recovery Sequence (Decrypt + Verify + Restore) | **`0`** | **`1,002 ms`** wall | Local synthetic only; excludes WAN, R2 download, 198+-table scale, `prisma migrate status`, health probe, and cutover |

---

## 8. Data and Schema Parity (`DATA_PARITY_EXACT_MATCH=True`)

| Parity Check | Source | Restored Target | Result |
|---|---|---|---|
| Base tables (`public`) | `5` (`localities`, `projects`, `synthetic_transactions`, `valuation_cases`, `audit_events`) | `5` | **MATCH** |
| Indexes (incl. partial index `idx_synth_tx_active_eligible`) | `12` | `12` | **MATCH** |
| Sequences & exact `last_value` | `audit_events_id_seq:8`, `localities_id_seq:5`, `projects_id_seq:6`, `synthetic_transactions_id_seq:12`, `valuation_cases_id_seq:4` | Exact match | **MATCH** |
| Row counts (`35` total) | `audit_events:8`, `localities:5`, `projects:6`, `synthetic_transactions:12`, `valuation_cases:4` | Exact match | **MATCH** |
| Foreign-key orphan checks (`5` queries) | `0 / 0 / 0 / 0 / 0` | `0 / 0 / 0 / 0 / 0` | **MATCH** |
| BigInt monetary aggregate (`SUM_TX_PAISE`) | `20415000000` | `20415000000` | **MATCH** |
| Partial-index eligible deed count (`ACTIVE_DEEDS`) | `10` | `10` | **MATCH** |
| Unicode INR sample (`PV-DR-001`) | `Synthetic 3BHK — Bopal ₹1.25 Cr` | `Synthetic 3BHK — Bopal ₹1.25 Cr` | **MATCH** |
| Explicit `pg_constraint` grouping query | *Errored in scratch SQL* | *Errored in scratch SQL* | **NOT VERIFIED (see §11)** |

---

## 9. Failure-Path Qualification Matrix (`17/17 Passed`)

| # | Scenario | Script | Exit | Observed Behaviour | Result |
|---|---|---|---|---|---|
| 1 | Incorrect `.sha256` checksum | `db-restore.sh` | `2` | `FAILED sha256sum: WARNING: 1 computed checksum did NOT match` | **PASS** |
| 2 | Missing `.sha256` checksum | `db-restore.sh` | `2` | `FAIL-CLOSED: Required checksum file ... is missing. Restore aborted.` | **PASS** |
| 3 | Invalid archive (matching checksum, garbage bytes) | `db-restore.sh` | `2` | `pg_restore: error: input file does not appear to be ...` | **PASS** |
| 4a | Missing `PROVENTA_BACKUP_AGE_PUBKEY` | `db-backup.sh` | `0` | Explicit `WARNING: UNENCRYPTED_LOCAL_ARCHIVE` | **PASS** |
| 4b | Encryption key set, `age` missing from `PATH` | `db-backup.sh` | `2` | Aborted **before dump** (`'age' binary is missing`); `0` leaked dumps | **PASS** |
| 5 | Non-empty restore target (`5` base tables) | `db-restore.sh` | `2` | `FAIL-CLOSED ABORT: Target database is NOT empty (5 base tables ...)` | **PASS** |
| 6a | `pg_dump` missing from `PATH` | `db-backup.sh` | `2` | `FAIL-CLOSED: Required binary 'pg_dump' is not installed on PATH.` | **PASS** |
| 6b | `pg_restore` missing from `PATH` | `db-restore.sh` | `2` | `FAIL-CLOSED: Required binary 'pg_restore' is not installed on PATH.` | **PASS** |
| 7a | Production hostname on backup (no opt-in) | `db-backup.sh` | `2` | `FAIL-CLOSED: Production host detected. Set PROVENTA_ALLOW_PROD_BACKUP=YES` | **PASS** |
| 7b | Production hostname on restore | `db-restore.sh` | `2` | `FAIL-CLOSED ABORT: Forbidden Production host 'ep-gentle-butterfly-b3rhjylc...'` | **PASS** |
| 8a | Neon `-pooler` hostname on backup | `db-backup.sh` | `2` | `FAIL-CLOSED: Refusing pooled endpoint (...)` | **PASS** |
| 8b | Neon `-pooler` hostname on restore | `db-restore.sh` | `2` | `FAIL-CLOSED: Refusing pooled endpoint (...)` | **PASS** |
| 9a | Missing `PGPASSFILE` on backup | `db-backup.sh` | `2` | `FAIL-CLOSED: PGPASSFILE is required (mode 600 or 400).` | **PASS** |
| 9b | Missing `PGPASSFILE` on restore | `db-restore.sh` | `2` | `FAIL-CLOSED: PGPASSFILE is required (mode 600 or 400).` | **PASS** |
| 9c | `PGPASSFILE` mode `644` on backup | `db-backup.sh` | `2` | `FAIL-CLOSED: PGPASSFILE permissions (644) must be strictly 600 or 400.` | **PASS** |
| 9d | `PGPASSFILE` mode `644` on restore | `db-restore.sh` | `2` | `FAIL-CLOSED: PGPASSFILE permissions (644) must be strictly 600 or 400.` | **PASS** |
| 10 | Direct `.dump.age` passed to restore | `db-restore.sh` | `2` | `FAIL-CLOSED: Encrypted archive (...) must be decrypted and checksum-verified before restore.` | **PASS** |

---

## 10. Cleanup and Security Evidence
- `CLEANUP_CONTAINERS_REMAINING=[]` (all 3 temporary containers removed)
- `CLEANUP_VOLUMES_REMAINING=[]` (both temporary volumes removed)
- `CLEANUP_NETWORKS_REMAINING=[]` (`pv-dr-g1-net` removed)
- `CLEANUP_TEMP_SECRETS_EXISTS=False` (temporary credentials, `PGPASSFILE`, TLS keys, and SQL scripts zero-overwritten and deleted)
- Zero `.dump`, `.dump.age`, `.key`, or `.pgpass` artifacts remain in the repository worktree.
- Zero Production, Neon, or cloud database access; zero AWS; **₹0 spend**.

---

## 11. Deviations and Harness Limitations
1. **Constraint-grouping scratch SQL error (explicitly NOT counted as verified):** The `CONSTRAINT:` `GROUP BY 1,2 ORDER BY 1,2` statement in the scratch `parity.sql` errored with `ORDER BY position 2 is not in select list` because columns were concatenated into a single text column. PK/UNIQUE indexes (`12/12`) and archive `TOC_ENTRIES=47` were separately verified, **but that failed grouping query is NOT represented as a successful constraint-parity test**.
2. **Prior attempt notes (resolved in final Phase 3 run):**
   - Attempt 1 stopped cleanly on multi-statement `ALTER SYSTEM` inside an implicit transaction block (fixed in scratch harness via separate `-c` flags).
   - Attempt 2 hit `date: command not found` in minimal-`PATH` tests `4b`/`6a` (fixed in scratch harness by symlinking `date`). *Minor script observation:* `scripts/db-backup.sh` invokes `date` on line 17 before its required-binary checks on lines 23–33.
3. **Repository line-ending guard:** No `.gitattributes` file exists in the repository root; adding `*.sh text eol=lf` in a future PR is recommended.
4. **TLS certificates:** Self-signed ephemeral certificates were used strictly inside the local Docker network to validate default `PGSSLMODE=require`. Production Neon uses CA-signed TLS certificates.
5. **Local-only scope:** Rehearsal did not exercise `scripts/verify-backup.ts` directly against the live PG 18 container (its `pg_restore --list` & strict `TOOL_UNAVAILABLE` logic remains unit/CLI-verified from Stage F.1.2 `9/9 PASS`).

---

## 12. Outstanding Production DR Dependencies
1. **Production-scale rehearsal** against a realistic **198+-table / 18-migration** database (including a valid `pg_constraint` count parity query and `prisma migrate status`).
2. **Off-host encrypted backup & recovery qualification** using approved private **Cloudflare R2** infrastructure (zero AWS).
3. **Actual Production RPO / RTO measurement** (including scheduled cadence, Neon PITR window where applicable, R2 transfer time, decryption, restore, parity validation, health check, and cutover).
4. **Secure `age` private-key storage, rotation, recovery, and access governance.**
5. **Operational DR runbook & recovery-owner validation** (named owners, escalation steps, periodic scheduled drill cadence).
6. **Constraint-parity SQL query fix** in the next DR rehearsal harness (avoid positional `ORDER BY 1,2` on concatenated output).

---

## 13. Final Readiness Decision
- **Local PostgreSQL 18.7 DR Rehearsal:** **PASSED**
- **Committed DR Scripts (`db-backup.sh`, `db-restore.sh`):** **Verified unmodified**
- **Stage G.1 Local Qualification:** **COMPLETE**
- **Production DR Qualification:** **NOT COMPLETE**
- **Commercial Production Readiness:** **NOT CLEARED by this exercise** *(synthetic timings are not Production SLAs; broader external dependencies from `PROVENTA_MASTER_FINAL_SECURITY_AND_PRODUCTION_QUALIFICATION_REPORT.md` also remain open)*

---

## 14. Recommended Next Gated Milestone
When the owner chooses to authorise it, schedule a **Staging-Scale Off-Host DR Rehearsal** against an approved **198+-table non-Production staging copy** (with approved private encrypted **Cloudflare R2** bucket, governed `age` key storage, corrected `pg_constraint` parity SQL, `prisma migrate status`, and measured end-to-end RPO/RTO).

*(STOP — Stage G.2 or any subsequent engineering stage has **not** been started.)*
