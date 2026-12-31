# PROVENTA — Phase 2: Full-Schema Synthetic PostgreSQL 18 DR Qualification Report

**Date:** 2026-12-30  
**Worktree:** `C:\Users\Deepam\.gemini\antigravity\scratch\proventa-wt-stage2d-p1`  
**Branch:** `feat/proventa-master-p1-foundation`  
**Starting & Final HEAD (Unchanged — Zero Commits Made):** `ad86367da0ac3b58bc86540a2048a7f284d75548`  
**Protected Production `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (**UNCHANGED**)  
**Final Verdict:** **`PASS WITH CONDITIONS`**  
*(Full **202-table / 775-index / 2,312-constraint / 247-FK / 100-ENUM** PROVENTA schema backup, single- and multi-recipient `age` independent recovery, real kernel-level Linux `flock` concurrency, full atomic restore, **0-byte parity diff across 1,537 lines** via `scripts/dr-parity-check.sql`, all 7 live empty-target guard scenarios, `scripts/verify-backup.ts`, failure-path tests, and complete cleanup **PASSED** against unmodified Phase 1/1.1 scripts. **This local rehearsal is NOT Production DR readiness**: off-host Cloudflare R2 archival, authorized Neon staging branch TLS rehearsal, governed `age` key custody, scheduled runner/alerting, and real Production RPO/RTO remain open.)*

---

## 1. Starting & Final HEAD and 2. Protected `main`
- **Branch:** `feat/proventa-master-p1-foundation`
- **Starting `HEAD`:** `ad86367da0ac3b58bc86540a2048a7f284d75548`
- **Final `HEAD`:** `ad86367da0ac3b58bc86540a2048a7f284d75548` (no commit created)
- **Protected `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (unchanged)

---

## 3. Docker Image & PostgreSQL Versions
- **Docker Engine:** `29.10.1` (`20.32 GB` free on `C:`)
- **Image:** `postgres:18-alpine` (`postgres@sha256:8b91ad9fee480dd9c050dd82285299bd6922db2a7cf19afb00fdb936ec561ce5`)
- **Network Isolation:** `pv-dr-p2-net` (`Internal=true`), **zero public ports exposed** (`src=[]`, `tgt=[]`)
- **Server Versions:** `PostgreSQL 18.7 on x86_64-pc-linux-musl, compiled by gcc (Alpine 15.2.0) 15.2.0, 64-bit` — **`TLS_ACTIVE=t`** (`PGSSLMODE=require` default)
- **Client Versions:** `pg_dump 18.7`, `pg_restore 18.7`, `psql 18.7`, `age v1.4.0`, **`flock from util-linux 2.42.4`**, `GNU bash 5.3.9(1)-release`

---

## 4. Migration Execution Results (All 18 Committed Migrations)
- **Zero external extensions required** in `prisma/` (`grep` for `CREATE EXTENSION`, `pgvector`, `postgis`, `uuid-ossp`, `pgcrypto`, `citext`, `pg_trgm` = `0` matches).
- **Raw sequential 18-migration replay** against empty throwaway DB `proventa_dr_migcheck`:
  - Applied **14** migrations cleanly, then stopped on migration #15:
  - `RAW_MIGRATION_FIRST_FAILURE=20261224_stage2a_canonical_data_foundation|EXIT=3|ERROR: relation "Locality" does not exist`
  - **Root cause:** Empirically confirms the documented Stage B.1 historical drift (`scripts/db/bootstrap-fresh-db.mjs:5-7`): historical migrations predate 38 legacy tables (such as `"Locality"` and `"PropertyTransaction"`).
- **Documented Fresh-DB Bootstrap** (`prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script` → `p2_baseline.sql` `6,922` lines, no BOM + 2 non-Prisma custom/partial indexes + Stage B idempotent migration SQL):
  - `BASELINE_DDL_EXIT=0`
  - `CUSTOM_INDEXES_EXIT=0`
  - `STAGEB_MIGRATION_IDEMPOTENT_EXIT=0`
  - *Note:* `prisma migrate status` CLI itself was not executed over the `--internal` Docker network (no Node/Prisma binary was installed in the DB client container); DDL matches `scripts/db/bootstrap-fresh-db.mjs` steps 1–3 verbatim.

---

## 5. Actual Full-Schema Database Object Counts (Source)
| Object Type | Count | Notes |
|---|---|---|
| User schemas | `1` (`public`) | Non-system |
| Base tables | **`202`** | **All 202 Prisma models represented** |
| Partitioned tables | `0` | — |
| Views / Matviews / Foreign tables | `0` / `0` / `0` | — |
| Sequences | `0` | Prisma schema uses string/UUID/CUID PKs |
| Indexes | **`775`** | `571` Prisma + PKs + `2` custom/partial (`registry_properties_active_normalizedAddressKey_uq`, `idx_property_tx_avm_eligibility`) |
| Constraints (total) | **`2,312`** | **`PK: 202`**, **`FK: 247`**, `UQ: 0` (Prisma uses unique indexes) |
| ENUM types | **`100`** | — |
| Routines | `0` | — |
| Extensions | `plpgsql:1.0` | Default PG extension only |

Synthetic rows seeded cleanly (`SEED_EXIT=0`) across `users` (2), `DataSource` (1), `Locality` (2), `PropertyTransaction` (3), `val_cases` (2), `val_cost_benchmarks` (1), and `gujrera_source_registry` (1).

---

## 6. Single-Recipient Encryption / Decryption Results (`age -r`)
- Command: `PROVENTA_BACKUP_AGE_PUBKEY=<ephemeral> bash /p2/scripts/db-backup.sh`
- Result: **`SINGLE_BK_EXIT=0`**, wall **`1,677 ms`** (`pg_dump`: **`1,526 ms`**)
- Permissions & hygiene: `SINGLE_PERMS=600`, `DIR_PERMS=700`, `PLAINTEXT_LEFT=0`
- Checksum: `sha256sum -c` → **`OK`**
- Decrypt & TOC: **`SINGLE_DECRYPT_EXIT=0`**, **`TOC_CNT=1,526`** entries

## 7. Multi-Recipient Independent Recovery Results (`age -R`)
- Two independent ephemeral keypairs (`r1`, `r2`) in `recipients.txt` (public `age1...` keys only).
- Command: `PROVENTA_BACKUP_AGE_RECIPIENTS_FILE=/p2/keys/recipients.txt bash /p2/scripts/db-backup.sh`
- Result: **`MULTI_BK_EXIT=0`**, wall **`1,700 ms`** (`pg_dump`: **`1,531 ms`**), size **`704,629` bytes**, `PERMS=600`, `PLAINTEXT_LEFT=0`, checksum **`OK`**.
- **Independent decryptions of the exact same archive:**
  - `R1_DECRYPT=PASS` (`SHA-256: b8ea78462ce4589a7b84247ae9de6a9e85d5e27980b8a065100c32e949cf3915`, `TOC=1,526`)
  - `R2_DECRYPT=PASS` (`SHA-256: b8ea78462ce4589a7b84247ae9de6a9e85d5e27980b8a065100c32e949cf3915`, `TOC=1,526`)
  - **`R1_R2_IDENTICAL=true`**

---

## 8. Real Kernel-Level Linux `flock` Results (`util-linux 2.42.4`)
*(Distinct from Phase 1.1 Git Bash `mkdir`-sentinel mocks — executed against real Linux kernel `flock`.)*

| Scenario | Observed Result | Status |
|---|---|---|
| Concurrent P1 holds lock, P2 targets same dir | `FLOCK_P1_EXIT=0`, **`FLOCK_P2_EXIT=2`** (`Another backup already holds lock`), P1 files untouched (`3` files) | **PASS** |
| Subsequent backup after success | **`FLOCK_AFTER_SUCCESS_EXIT=0`** | **PASS** |
| Lock release after failed `pg_dump` | `FAIL_EXIT=1` → **`NEXT_EXIT=0`** | **PASS** |
| Lock release after controlled **`SIGTERM`** | **`TERM_EXIT=143`** → **`NEXT_EXIT=0`** | **PASS** |
| Lock release after controlled **`SIGINT`** | `INT_EXIT=0` → **`NEXT_EXIT=0`** *(Note: non-interactive bash async child ignores `SIGINT` per POSIX job-control default, so P1 finished normally and released lock; interactive Ctrl-C invokes `trap 'exit 130' INT`)* | **PASS (Caveat Noted)** |
| Unique filenames & completed archive count | `FLOCK_TOTAL_ARCHIVES=6` distinct `_pid$$` `.dump.age` archives | **PASS** |

---

## 9. Backup & Restore Results (202-Table Full Schema)
- **Full-schema restore (`scripts/db-restore.sh`, unmodified Phase 1.1 script):**
  - `FULL_RESTORE_EXIT=0`
  - Wall time: **`7,514 ms`** (internal atomic `pg_restore --single-transaction --exit-on-error`: **`7,283 ms`**)
  - *Note: Local loopback synthetic timings only — NOT Production RPO/RTO SLAs.*

## 10. Full Source / Target Parity Results (`scripts/dr-parity-check.sql`)
- Executed the **exact committed Phase 1 `scripts/dr-parity-check.sql`** against both `proventa_dr_src` and `proventa_dr_tgt`:
  - **`PARITY_SRC_EXIT=0 | PARITY_TGT_EXIT=0 | SRC_LINES=1537 | DIFF_BYTES=0`**
  - **`PARITY_CONSTRAINT_SAMPLE=555`** (Stage G.1 `ORDER BY` bug **100% resolved**!)
  - **`PARITY_INDEX_SAMPLE=775`**
  - **`PARITY_ROW_SAMPLE=202`**
  - Zero stderr errors on source or target.
- **Domain integrity & FK orphans:**
  - `ORPHAN_TX_LOC=0`, `ORPHAN_TX_SRC=0`, `ORPHAN_VC_USER=0`
  - `SUM_TX_RUPEES=47700000`, `SUM_VC_PAISE=1250000000`, `CUSTOM_PARTIAL_IDX=2`
  - *Minor harness note:* `UNICODE_CHECK` returned `Synthetic 3BHK ? Bopal ?1.25 Cr` because our ASCII-encoded driver script converted `—`/`₹` to `?` before inserting; Postgres preserved the exact inserted bytes.

---

## 11. Restore Empty-Target Guard Results (Live PG 18.7)
*(Executed in clean standalone run `task-57322` after fixing `DROP DATABASE` single-statement invocation; fail-closed guard was NOT weakened.)*

| Disposable Target DB | Exit Code | Observed Output | Assessment |
|---|---|---|---|
| `truly_empty` | **`0`** | `Restore completed atomically in 161 ms.` | **PASS** |
| `view_only` | **`2`** | `NOT empty (1 user objects/schemas found)` | **PASS** |
| `seq_only` | **`2`** | `NOT empty (1 user objects/schemas found)` | **PASS** |
| `type_only` (`ENUM`) | **`2`** | `NOT empty (1 user objects/schemas found)` | **PASS** |
| `routine_only` (SQL function) | **`2`** | `NOT empty (1 user objects/schemas found)` | **PASS** |
| `schema_only` (custom schema) | **`2`** | `NOT empty (1 user objects/schemas found)` | **PASS** |
| **`ext_pgcrypto`** | **`2`** | `NOT empty (37 user objects/schemas found)` | **FAIL-CLOSED CONFIRMED** *(note for managed Postgres/Neon: pre-installed extensions trigger safe rejection unless explicitly reviewed/allowlisted)* |

---

## 12. Failure-Path Tests & `verify-backup.ts` Evidence
- **Real backup failure cleanup (`scripts/db-backup.sh`):**
  - `FAIL_DUMP_EXIT=1`: pre-existing `..._pid1.dump.age` untouched; **`Removed 1 incomplete backup artifact(s)`**.
  - `FAIL_ENCRYPT_EXIT=1` (invalid `age1invalidcorruptkey0000000`): pre-existing `..._pid1.dump.age` untouched; **`Removed 3 incomplete backup artifact(s)`**.
- **Other failure paths:** `FP_UNENC_WARN` (`exit 0`, warning printed), `FP_PRIVKEY_REC` (`exit 2`), `FP_CORRUPT_SHA` (`exit 2`), `FP_CORRUPT_ARC` (`exit 2`), `FP_PROD_HOST_RESTORE` (mocked host, zero network, `exit 2`), `FP_AMBIGUOUS_TARGET` (`exit 2`), `FP_MISSING_BIN` (`exit 2`).
- **Real `scripts/verify-backup.ts` on host against real 202-table archives:**
  - `real.dump` (host lacks `pg_restore`): `{"exit":1,"verified":false,"status":"FAILED","toc":"TOOL_UNAVAILABLE","sha":true}`
  - `real.dump.age` (valid checksum): `{"exit":1,"verified":false,"status":"ENCRYPTED_CHECKSUM_ONLY","toc":"ENCRYPTED_DECRYPT_REQUIRED","sha":true}` (**never** marked `verified: true` before decryption!)
  - `real.dump.age` (corrupt checksum): `{"exit":1,"verified":false,"status":"FAILED","toc":"ENCRYPTED_DECRYPT_REQUIRED","sha":false}`

---

## 13. Known Limitations & Unresolved Issues
1. **Managed-extension rejection (`ext_pgcrypto` → `37` objects):** Safe fail-closed behavior, **but** fresh Neon branches with default pre-installed extensions in `public` (e.g., `pgcrypto`, `pg_stat_statements`) will trip `EMPTY_CHECK_SQL` during staging rehearsal — needs an owner-reviewed extension allowlist policy if encountered.
2. **Historical migration drift (known, unchanged):** Raw sequential replay stops at migration #15 (`20261224_stage2a_canonical_data_foundation`) because 38 legacy tables predate migrations; fresh empty DBs must use `scripts/db/bootstrap-fresh-db.mjs` while populated DBs use `prisma migrate deploy`.
3. **Not tested in Phase 2:** Off-host Cloudflare R2 upload/delete-denial/download, Neon staging branch CA-signed TLS rehearsal, `prisma migrate status` CLI inside the Docker `--internal` network, interactive Ctrl-C `SIGINT` on foreground backup, large multi-GB data volumes, and real Production RPO/RTO measurement.
4. **ASCII driver note:** Seed heredoc encoding turned `—`/`₹` into `?` before insertion (`UNICODE_CHECK`); UTF-8 INR preservation was already live-verified in Stage G.1.

---

## 14. Git Status & No-Unauthorized-Edits Confirmation
- **Branch / `HEAD`:** `feat/proventa-master-p1-foundation` @ `ad86367da0ac3b58bc86540a2048a7f284d75548` (unchanged)
- **Protected `main`:** `d97d777400f5a9c691c8343f6f81b9b29ec0751e` (unchanged)
- **Zero edits** to application source, migrations, CI, deployment config, or Phase 1/1.1 files (only this report added).

## 15. Docker Resource & Temporary-Secret Cleanup Evidence
- Main run (`pv-dr-p2-*`): `CLEANUP_CONTAINERS_REMAINING=[]`, `CLEANUP_VOLUMES_REMAINING=[]`, `CLEANUP_NETWORKS_REMAINING=[]`, `CLEANUP_TEMP_SECRETS_EXISTS=False`
- Standalone Step 7D run (`pv-dr-p2d-*`): `CLEANUP_P2D_LEFT_C=[]`, `CLEANUP_P2D_LEFT_N=[]`
- Zero temporary credentials, private `age` keys, or `.dump`/`.dump.age` files remain in the repository.

## 16. Zero Cloud / Spending Confirmation
- Zero AWS · Zero Neon / cloud databases · Zero Cloudflare R2 · Zero Production access · **₹0 spend** · Zero commits/pushes/merges/deployments · Single primary agent only.

**STOP — Phase 3, staging qualification, R2 integration, and Production qualification have NOT been started. Awaiting explicit owner review.**
