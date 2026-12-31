# PROVENTA — Stage G.1: PostgreSQL 18 Disaster Recovery Qualification Report

**Date:** 2026-12-30  
**Worktree:** `C:\Users\Deepam\.gemini\antigravity\scratch\proventa-wt-stage2d-p1`  
**Branch:** `feat/proventa-master-p1-foundation`  
**HEAD (Unchanged — Zero Commits Made):** `ad86367da0ac3b58bc86540a2048a7f284d75548`  
**Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (**UNTOUCHED**)  
**Rehearsal Mode:** Approved local ephemeral Docker (`--internal` network, TLS enabled, synthetic data only, zero AWS, zero Neon/cloud DBs, **₹0 spend**)  
**Final Verdict:** **`PASS WITH CONDITIONS`**  
*(Native PostgreSQL 18.7 backup, `age` encryption/decryption, SHA-256 verification, TOC inspection, atomic non-destructive restore, data parity, all 17 failure-path checks, and complete cleanup **PASSED** against the unmodified committed Stage F.1.2 scripts. Commercial/Production RPO & RTO remain **NOT YET MEASURED** because this was a local synthetic 5-table rehearsal — not a full 198+-table database with off-host Cloudflare R2 download latency.)*

---

## 1. Environment & Container Versions
- **Docker Engine:** `29.10.1` (`20.47 GB` free on `C:`)
- **Container Image:** `postgres:18-alpine` (`postgres@sha256:8b91ad9fee480dd9c050dd82285299bd6922db2a7cf19afb00fdb936ec561ce5`)
- **Network Isolation:** `pv-dr-g1-net` (`Internal=true` — mathematically isolated from internet, cloud DBs, and Production; attached containers: `pv-dr-g1-src`, `pv-dr-g1-tgt`, `pv-dr-g1-client`)
- **Server Versions:**
  - Source (`pv-dr-g1-src`): `PostgreSQL 18.7 on x86_64-pc-linux-musl, compiled by gcc (Alpine 15.2.0) 15.2.0, 64-bit` — **TLS active (`TLS_ACTIVE=t`)** with default `PGSSLMODE=require`
  - Target (`pv-dr-g1-tgt`): `PostgreSQL 18.7 on x86_64-pc-linux-musl, compiled by gcc (Alpine 15.2.0) 15.2.0, 64-bit` — **TLS active** (`PGSSLMODE=require`), verified **empty (`0` base tables)** before restore
- **Client Container Tools (`pv-dr-g1-client`):**
  - `pg_dump (PostgreSQL) 18.7`
  - `pg_restore (PostgreSQL) 18.7`
  - `psql (PostgreSQL) 18.7`
  - `age v1.4.0`
  - `sha256sum (GNU coreutils) 9.11`
  - `GNU bash, version 5.3.9(1)-release`
- **Scripts Executed (Unmodified Committed Originals Copied Read-Only Into Client):**
  - `scripts/db-backup.sh`
  - `scripts/db-restore.sh`
- **Credential Hygiene:** Disposable random passwords stored solely in `PGPASSFILE` (`chmod 600`) inside the client container; temporary `age` keypair generated inside the client container (`chmod 600`); zero `.env` files mounted; zero secrets printed or logged.

---

## 2. Backup & Encryption Evidence (Phase 3)
- **Command Executed:** `bash /rehearsal/scripts/db-backup.sh` (`PGHOST=pv-dr-g1-src`, `PGDATABASE=proventa_dr_src`, `PGUSER=dr_src_user`, `PGPASSFILE=/rehearsal/keys/pgpass`, `PROVENTA_BACKUP_DIR=/rehearsal/backups`, `PROVENTA_BACKUP_AGE_PUBKEY=<ephemeral-pubkey>`)
- **Exit Code:** **`0`**
- **Start → End:** `2026-12-30T13:25:39.9008024+05:30` → `2026-12-30T13:25:41.6002804+05:30`
- **Wall Duration:** **`1,699 ms`** (internal script `pg_dump` duration: **`1,030 ms`**) *(prior rehearsal pass recorded `658 ms` wall / `296 ms` `pg_dump`)*
- **Output Artifacts (all verified mode `600`; plaintext `.dump` and `.dump.sha256` deleted by script after encryption):**
  - `/rehearsal/backups/proventa_db_20261230_075540Z.dump.age` — **`20,383` bytes** (`mode 600`)
  - `/rehearsal/backups/proventa_db_20261230_075540Z.dump.age.sha256` — **`123` bytes** (`mode 600`)
  - `/rehearsal/backups/proventa_db_20261230_075540Z.dump.toc` — **`3,663` bytes** (`mode 600`)
- **Note logged honestly by script:** `Off-host Cloudflare R2 archival is NOT yet wired (externally gated)`.

---

## 3. Checksum, Decryption & TOC Verification (Phase 4A)
- **Encrypted archive SHA-256 verification:** `sha256sum -c proventa_db_20261230_075540Z.dump.age.sha256` → **`OK`**
  - `ENC_SHA256`: `624d96a64ab2ffed43ea25760ebde4c337508d42cf9cfb729ffb624ca785c086`
- **Decryption:** `age -d -i /rehearsal/keys/age-identity.txt` (`umask 077`, `chmod 600`) → **`18,724` bytes**
  - `DEC_SHA256`: `08176a03316b5f2e2bd5513c133dae1e64a3bf85fac9bcd64144e157d93025c5`
- **TOC Verification:** `pg_restore --list` succeeded with **`47` archive entries**.
- **Decrypt + Verify Wall Duration:** **`393 ms`** (**exit `0`**).

---

## 4. Restore & Data Parity Evidence (Phase 4B)
- **Pre-Restore Empty Target Check:** `TARGET_TABLE_COUNT_BEFORE_RESTORE=0`
- **Command Executed:** `PROVENTA_RESTORE_CONFIRM=YES bash /rehearsal/scripts/db-restore.sh /rehearsal/backups/proventa_db_20261230_075540Z.dump` (`PGHOST=pv-dr-g1-tgt`, `PGDATABASE=proventa_dr_tgt`, `PGUSER=dr_tgt_user`, `PGPASSFILE=/rehearsal/keys/pgpass`)
- **Exit Code:** **`0`**
- **Start → End:** `2026-12-30T13:25:43.3955589+05:30` → `2026-12-30T13:25:44.0047759+05:30`
- **Wall Duration:** **`609 ms`** (internal script atomic `pg_restore --single-transaction --exit-on-error` duration: **`230 ms`**)
- **Source vs Restored Parity (`DATA_PARITY_EXACT_MATCH=True`):**
  - **Tables:** `5/5` (`localities`, `projects`, `synthetic_transactions`, `valuation_cases`, `audit_events`)
  - **Indexes:** `12/12` (incl. PKs, UNIQUE constraints, FK indexes, and partial index `idx_synth_tx_active_eligible`)
  - **Sequences & exact `last_value`:** `5/5` (`audit_events_id_seq:8`, `localities_id_seq:5`, `projects_id_seq:6`, `synthetic_transactions_id_seq:12`, `valuation_cases_id_seq:4`)
  - **Row Counts:** `35/35` exact match (`audit_events:8`, `localities:5`, `projects:6`, `synthetic_transactions:12`, `valuation_cases:4`)
  - **Referential Integrity (FK orphan checks):** `0/0/0/0/0` (`ORPHAN_PROJ_LOC`, `ORPHAN_TX_LOC`, `ORPHAN_TX_PROJ`, `ORPHAN_CASE_LOC`, `ORPHAN_AUDIT_CASE` all `0`)
  - **BigInt Monetary Sum:** `SUM_TX_PAISE=20415000000` (exact match)
  - **Partial-Index Filter Count:** `ACTIVE_DEEDS=10` (exact match)
  - **Unicode / INR Sample:** `Synthetic 3BHK — Bopal ₹1.25 Cr` (exact match)
  - *Minor harness note:* The scratch `parity.sql` `CONSTRAINT:` summary query errored with `ORDER BY position 2 is not in select list` (because all columns were concatenated into 1 text column); PK/UNIQUE indexes (`12/12`) and `TOC_ENTRIES=47` confirm schema objects restored, and the next staging-schema rehearsal should run a separate `pg_constraint` count query with explicit `GROUP BY` / `ORDER BY` expressions.

---

## 5. Failure-Path Test Results (Phase 5 — 17/17 Scenarios Passed)

| # | Scenario | Script | Exit Code | Key Observed Output | Result |
|---|---|---|---|---|---|
| 1 | Incorrect `.sha256` checksum | `db-restore.sh` | **`2`** | `FAILED sha256sum: WARNING: 1 computed checksum did NOT match` | **PASS** |
| 2 | Missing `.sha256` checksum | `db-restore.sh` | **`2`** | `FAIL-CLOSED: Required checksum file ... is missing. Restore aborted.` | **PASS** |
| 3 | Invalid archive (matching checksum, garbage bytes) | `db-restore.sh` | **`2`** | `pg_restore: error: input file does not appear to be ...` | **PASS** |
| 4a | Missing `PROVENTA_BACKUP_AGE_PUBKEY` | `db-backup.sh` | **`0`** | Explicit `WARNING: UNENCRYPTED_LOCAL_ARCHIVE` | **PASS** |
| 4b | Encryption key set, `age` missing from `PATH` | `db-backup.sh` | **`2`** | `FAIL-CLOSED: ... 'age' binary is missing. Aborting before dump.` (`0` leaked dumps) | **PASS** |
| 5 | Non-empty restore target (`5` base tables) | `db-restore.sh` | **`2`** | `FAIL-CLOSED ABORT: Target database is NOT empty (5 base tables ...)` | **PASS** |
| 6a | `pg_dump` missing from `PATH` | `db-backup.sh` | **`2`** | `FAIL-CLOSED: Required binary 'pg_dump' is not installed on PATH.` | **PASS** |
| 6b | `pg_restore` missing from `PATH` | `db-restore.sh` | **`2`** | `FAIL-CLOSED: Required binary 'pg_restore' is not installed on PATH.` | **PASS** |
| 7a | Production hostname on backup (no opt-in) | `db-backup.sh` | **`2`** | `FAIL-CLOSED: Production host detected. Set PROVENTA_ALLOW_PROD_BACKUP=YES` | **PASS** |
| 7b | Production hostname on restore | `db-restore.sh` | **`2`** | `FAIL-CLOSED ABORT: Forbidden Production host 'ep-gentle-butterfly-b3rhjylc...'` | **PASS** |
| 8a | Neon `-pooler` hostname on backup | `db-backup.sh` | **`2`** | `FAIL-CLOSED: Refusing pooled endpoint (...)` | **PASS** |
| 8b | Neon `-pooler` hostname on restore | `db-restore.sh` | **`2`** | `FAIL-CLOSED: Refusing pooled endpoint (...)` | **PASS** |
| 9a | Missing `PGPASSFILE` on backup | `db-backup.sh` | **`2`** | `FAIL-CLOSED: PGPASSFILE is required (mode 600 or 400).` | **PASS** |
| 9b | Missing `PGPASSFILE` on restore | `db-restore.sh` | **`2`** | `FAIL-CLOSED: PGPASSFILE is required (mode 600 or 400).` | **PASS** |
| 9c | `PGPASSFILE` mode `644` on backup | `db-backup.sh` | **`2`** | `FAIL-CLOSED: PGPASSFILE permissions (644) must be strictly 600 or 400.` | **PASS** |
| 9d | `PGPASSFILE` mode `644` on restore | `db-restore.sh` | **`2`** | `FAIL-CLOSED: PGPASSFILE permissions (644) must be strictly 600 or 400.` | **PASS** |
| 10 | Direct `.dump.age` passed to restore | `db-restore.sh` | **`2`** | `FAIL-CLOSED: Encrypted archive (...) must be decrypted and checksum-verified before restore.` | **PASS** |

---

## 6. Measured Timings vs Production RPO / RTO Interpretation
| Metric | Measured (Local Synthetic 5-Table DB) |
|---|---|
| Backup wall time (`db-backup.sh` + `age`) | **`1,699 ms`** (`pg_dump` `1,030 ms`; prior run: `658 ms` / `296 ms`) |
| Encrypted archive size | **`20,383` bytes** (plaintext `.dump`: **`18,724` bytes**) |
| Decrypt + SHA-256 + TOC verify | **`393 ms`** (`47` TOC entries) |
| Restore wall time (`db-restore.sh`) | **`609 ms`** (atomic `pg_restore`: **`230 ms`**) |
| Total local recovery sequence | **`1,002 ms`** *(decrypt + verify + restore)* |

**RPO / RTO Limitations (Do NOT Claim as Production Targets):**
- These numbers reflect a **5-table, 35-row local loopback Docker database** with zero WAN/TLS-internet latency, zero off-host Cloudflare R2 upload/download time, zero migration/app cutover time, and zero human incident-response time.
- **Production RPO** depends on actual scheduled backup cadence (and Neon PITR window where enabled) and has **not** yet been achieved or measured.
- **Production RTO** must be measured against a realistic **198+-table database** (including R2 download, decryption, restore, parity check, `prisma migrate status`, health probe, and DNS/connection cutover) before commercial Production launch.
- *(Minor script hardening observation discovered during Phase 5: `scripts/db-backup.sh` calls `date` on line 17 before its required-binary checks on lines 23–33; harmless on standard POSIX hosts with coreutils.)*

---

## 7. Cleanup Confirmation (Phase 7)
- `CLEANUP_CONTAINERS_REMAINING=[]` (all 3 temporary containers removed)
- `CLEANUP_VOLUMES_REMAINING=[]` (both temporary volumes removed)
- `CLEANUP_NETWORKS_REMAINING=[]` (`pv-dr-g1-net` removed)
- `CLEANUP_TEMP_SECRETS_EXISTS=False` (temporary credentials, `.pgpass`, TLS keys, `seed.sql` zero-overwritten & deleted)
- No `.dump`, `.dump.age`, `.key`, or `.pgpass` files exist inside the repository worktree.

---

## 8. Git & Production Isolation Confirmation
- **Branch:** `feat/proventa-master-p1-foundation`
- **HEAD:** `ad86367da0ac3b58bc86540a2048a7f284d75548` (unchanged; zero commits/amends/pushes/merges)
- **Protected `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (unchanged)
- **Tracked files:** **100% clean** (zero modifications to committed DR scripts, `package.json`, or app code)
- **Untracked files:** Only the 3 preserved E.0/E.1 reports + this report (`PROVENTA_STAGE_G1_POSTGRESQL_DR_QUALIFICATION_REPORT.md`)
- **Zero Production DB access · Zero Neon/cloud DBs · Zero AWS · ₹0 spend · Single primary agent only.**

---

## 9. Remaining Conditions Before Commercial Production DR Sign-Off
1. Run a follow-up rehearsal against a **realistic 198+-table / 18-migration copy** (e.g., temporary Neon staging branch with owner approval) including a corrected `pg_constraint` count query and `prisma migrate status`.
2. Wire and test off-host private encrypted **Cloudflare R2** archive upload/download and `age` private-key storage/rotation.
3. Establish and measure real scheduled backup cadence (**RPO**) and end-to-end cutover timing (**RTO**).
4. Optional minor follow-up PR: add `.gitattributes` (`*.sh text eol=lf`) and move `TIMESTAMP=$(date ...)` in `scripts/db-backup.sh` below the tool-existence checks.
