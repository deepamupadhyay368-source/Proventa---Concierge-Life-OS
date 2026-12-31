# PROVENTA — POSTGRESQL NATIVE BACKUP & DISASTER RECOVERY RUNBOOK

**Version:** 1.2 (Phase 1 No-Cost DR Hardening — Local G.1 Synthetic Rehearsal PASSED · **Production DR NOT Complete**)  
**Status:** Local Script Hardening Complete · **Production RPO/RTO: NOT YET MEASURED**  
**Scope:** Native binary PostgreSQL 18.x backups (`pg_dump -Fc` / `pg_restore`) with zero AWS. *(Proposed future off-host archive: private encrypted Cloudflare R2 bucket — not yet wired in scripts.)*

---

## 1. Prerequisites & Status Distinction

| Component | Current Status | Requirement |
|---|---|---|
| `scripts/db-backup.sh`, `scripts/db-restore.sh`, `scripts/verify-backup.ts` | **Implemented & Unit-Tested (Local)** | Hardened fail-closed scripts in repository. |
| PostgreSQL 18.x client tools (`pg_dump`, `pg_restore`, `psql`) | **NOT INSTALLED (Blocker)** | Matching server major version (**PostgreSQL 18.x**) on runner/host. |
| `sha256sum` & `age` (encryption) | **Operator Host Prerequisite** | `sha256sum` required (`shasum -a 256` / `Get-FileHash` equivalents on other OSes); `age` required whenever `PROVENTA_BACKUP_AGE_PUBKEY` is set. |
| Direct unpooled PostgreSQL endpoint | **Operator Prerequisite** | Neon `-pooler` endpoints are **refused** by both backup and restore scripts. |
| Credential file (`PGPASSFILE`, mode `0600` or `0400`) | **Required by Hardened Scripts** | Export `PGHOST`, `PGPORT` (default `5432`), `PGDATABASE`, `PGUSER`, and `PGPASSFILE`. **`DIRECT_URL` CLI arguments are disabled** so credentials never appear in `ps`/process argv. |
| Private encrypted Cloudflare R2 bucket & upload automation | **Proposed Future Infrastructure** | Not yet wired in `scripts/db-backup.sh`; externally gated on approved R2 credentials. |
| Scheduled backup runner & alerting | **Proposed Future Infrastructure** | Not yet provisioned. |

> **Windows / POSIX note:** Both shell scripts verify `PGPASSFILE` permissions via `stat` and fail closed unless mode is strictly `600` or `400` (matching libpq POSIX rules). Run native backups/restores from a POSIX host/container with proper file permissions.

---

## 2. Standard Native Backup Procedure (`scripts/db-backup.sh`)

Run the hardened repository script directly (do not pass `DIRECT_URL` on the command line or print secret values):

```bash
# Required environment variables (NEVER log or echo credential values):
export PGHOST="<unpooled-direct-postgres-host>"
export PGPORT="5432"
export PGDATABASE="<database-name>"
export PGUSER="<backup-role>"
export PGSSLMODE="require"
export PGPASSFILE="/secure/path/.pgpass"             # chmod 600 (or 400) required
export PROVENTA_BACKUP_DIR="/var/backups/proventa"  # chmod 700 enforced by script

# Encryption for off-host storage (recommended; checked BEFORE dumping):
# Option A (Recommended): Multi-recipient file (primary + offline break-glass public age1 keys ONLY)
export PROVENTA_BACKUP_AGE_RECIPIENTS_FILE="/secure/path/age-recipients.txt"
# Option B (Backward-compatible): Single public key (do NOT set both Option A and Option B)
# export PROVENTA_BACKUP_AGE_PUBKEY="age1..."

# Explicit opt-in ONLY if backing up a protected Production host:
# export PROVENTA_ALLOW_PROD_BACKUP="YES"

bash scripts/db-backup.sh
```

**Actual enforced script behaviour (Phase 1.1 hardened):**
1. Enables `umask 077` immediately and registers `trap cleanup_partial EXIT` (plus `INT`/`TERM` traps) that removes **only** incomplete artifacts owned by the current failed run, prints the cleanup message **only when files were actually removed**, and releases the lock file descriptor.
2. Verifies `date`, `flock`, `pg_dump`, `pg_restore`, `sha256sum`, `stat`, and `find` exist on `PATH` **before** generating timestamps or touching disk (exits `2` if missing; never falls back to unsafe concurrency).
3. If encryption is configured (`PROVENTA_BACKUP_AGE_RECIPIENTS_FILE` or `PROVENTA_BACKUP_AGE_PUBKEY`, mutually exclusive), verifies `age` exists on `PATH` **before** dumping; for recipients files, rejects missing files, files containing `AGE-SECRET-KEY-` private keys, or files with zero `age1...` public recipients.
4. Requires `PGHOST`, `PGDATABASE`, `PGUSER`, and `PGPASSFILE` (exits `2` if missing); rejects `DIRECT_URL` CLI argument usage.
5. Verifies `PGPASSFILE` exists and permissions are strictly `600` or `400` (exits `2` otherwise, including if permissions cannot be read).
6. Refuses any `*-pooler*` host (exits `2`); requires `PROVENTA_ALLOW_PROD_BACKUP=YES` for `ep-gentle-butterfly-b3rhjylc` or `neon-aqua-coin`.
7. Creates `BACKUP_DIR` with `chmod 700` and acquires an exclusive non-blocking `flock -n 9` lock on `${BACKUP_DIR}/.proventa-backup.lock` (exits `2` immediately if another backup holds the lock; the lockfile itself is intentionally retained to preserve `flock` inode identity).
8. Uses a unique per-run archive name (`proventa_db_<UTC>_pid<PID>.dump*`) and refuses to overwrite any pre-existing artifact before invoking `pg_dump --format=custom --compress=9 --no-owner --no-privileges --file="${BACKUP_FILE}"`.
9. Validates archive readability with `pg_restore --list "${BACKUP_FILE}" > "${TOC_FILE}"`, computes `${BACKUP_FILE}.sha256`, and applies `chmod 600` to all output files.
10. Encrypts with `age -R` (multi-recipient) or `age -r` (single recipient) to `.dump.age`, writes `.dump.age.sha256`, applies `chmod 600`, removes plaintext `.dump` and `.dump.sha256`, and retains `.toc` (`chmod 600`).
11. When no encryption option is set: prints explicit warning `UNENCRYPTED_LOCAL_ARCHIVE` (never falsely claims encryption).
12. Performs **local ephemeral 30-day rotation only** (`find ... -mtime +30 -delete`). Tiered weekly/monthly off-host Cloudflare R2 archival is **not yet implemented**.

> **Locking dependency:** `flock` (`util-linux` on Debian/Ubuntu, BusyBox on Alpine) is mandatory. Stock Git Bash on Windows does not bundle `flock`; run `scripts/db-backup.sh` on a POSIX/Linux host or container.

### Multi-Recipient `age` Key Custody & Recovery SOP *(Design — Manual Setup Required)*
- **Never generate, store, or commit `AGE-SECRET-KEY-` files inside the repository.**
- Create an `age-recipients.txt` file containing **public `age1...` keys only**:
  - Recipient 1 (**Primary Operations**): encrypted secret manager / operator workstation used for routine DR drills.
  - Recipient 2 (**Offline Break-Glass**): generated offline on an air-gapped device and stored in sealed physical/offline custody separated from the primary operator (protects against primary key loss or operator unavailability).
- **Separation of duties:** The backup runner receives **only** the public recipients file (encrypt-only capability, zero decrypt access).
- **Rotation:** Generate a new keypair, add the new public key to `age-recipients.txt`, keep the old private key in offline archive custody until all backups encrypted under it expire, run a decrypt verification drill, then retire the old public key from new backups.

### Proposed Tiered Retention Policy *(Pending Off-Host R2 & CA/Legal Confirmation)*
- **Daily:** 30 days (encrypted private off-host R2 + local ephemeral copy).
- **Weekly:** 12 weeks (Sunday UTC snapshot).
- **Monthly:** Multi-year archival (**exact statutory retention period requires formal CA/legal confirmation** — not claimed compliant yet).

---

## 3. Safe Non-Destructive Restore Procedure (Empty Disposable DB ONLY)

**Ironclad Safety Rules:**
- **NEVER** restore over Production or an existing populated database.
- **ALWAYS** verify the target hostname is NOT `ep-gentle-butterfly-b3rhjylc`, `neon-aqua-coin`, or any `*-pooler*` host.
- **ALWAYS** fail closed if `.sha256` is missing or mismatches.
- **ALWAYS** confirm target database has `0` base tables before calling `pg_restore`.
- **NEVER** pass `DIRECT_URL` on command-line arguments; use `PGHOST`/`PGDATABASE`/`PGUSER`/`PGPASSFILE` (`0600`/`0400`).

### 3A. Decrypting & Verifying an Encrypted Archive (`.dump.age`)

When backups were created with `PROVENTA_BACKUP_AGE_PUBKEY`, `scripts/db-backup.sh` deletes the plaintext `.dump` and `.dump.sha256` and leaves `.dump.age`, `.dump.age.sha256`, and `.toc`. `scripts/db-restore.sh` intentionally **rejects** `*.age` and `*.gpg` files until decrypted and verified:

```bash
set -euo pipefail

ENC_ARCHIVE="/var/backups/proventa/proventa_db_YYYYMMDD_HHMMSSZ.dump.age"
DEC_ARCHIVE="${ENC_ARCHIVE%.age}"
AGE_IDENTITY="/secure/path/backup-age-identity.txt"  # chmod 600

# 1. Verify ciphertext checksum BEFORE decrypting
test -f "${ENC_ARCHIVE}.sha256"
sha256sum -c "${ENC_ARCHIVE}.sha256"

# 2. Decrypt to a restricted local file (chmod 600)
umask 077
age -d -i "${AGE_IDENTITY}" -o "${DEC_ARCHIVE}" "${ENC_ARCHIVE}"

# 3. Generate SHA-256 for the decrypted archive & run strict verification
sha256sum "${DEC_ARCHIVE}" > "${DEC_ARCHIVE}.sha256"
chmod 600 "${DEC_ARCHIVE}" "${DEC_ARCHIVE}.sha256"

# Strict verification (fails closed if checksum mismatches OR pg_restore is unavailable)
npx tsx scripts/verify-backup.ts "${DEC_ARCHIVE}" "${DEC_ARCHIVE}.sha256"
```

> **Note on `scripts/verify-backup.ts`:** Defaults to **strict mode** (requires valid SHA-256 **and** valid `pg_restore --list` TOC). If `pg_restore` is unavailable, `tocStatus` reports `TOOL_UNAVAILABLE`, `verified` is **`false`**, `verificationStatus` is `FAILED`, and the CLI exits `1`. If an encrypted archive (`*.age` / `*.gpg`) is passed directly, SHA-256 is still checked via `timingSafeEqual`, `tocStatus` reports `ENCRYPTED_DECRYPT_REQUIRED`, `verificationStatus` is `ENCRYPTED_CHECKSUM_ONLY` (if checksum matches), `verified` remains **`false`**, and the CLI exits `1` until decrypted. Setting `PROVENTA_REQUIRE_TOC=false` enables honest checksum-only inspection (`verificationStatus: "CHECKSUM_ONLY_UNVERIFIED_TOC"`), while still keeping `verified: false` and exiting `1`.

### 3B. Running the Hardened Restore Script (`scripts/db-restore.sh`)

```bash
export PGHOST="<empty-disposable-unpooled-host>"
export PGPORT="5432"
export PGDATABASE="<empty-disposable-db>"
export PGUSER="<restore-role>"
export PGSSLMODE="require"
export PGPASSFILE="/secure/path/.pgpass"   # chmod 600 (or 400) required

# Optional non-interactive confirmation (otherwise script prompts "type YES"):
# export PROVENTA_RESTORE_CONFIRM="YES"

bash scripts/db-restore.sh "${DEC_ARCHIVE}"
```

**Actual enforced script behaviour (Phase 1 hardened):**
1. Verifies `date`, `pg_restore`, `psql`, `sha256sum`, and `stat` exist on `PATH` (exits `2` if missing).
2. Rejects missing files and encrypted archives (`*.age`, `*.gpg`) (exits `2`).
3. **Before checksum/connect:** requires `PGHOST`, `PGDATABASE`, `PGUSER`, and `PGPASSFILE` (`0600`/`0400`) — zero `DIRECT_URL` CLI argument fallback — and unconditionally aborts (exits `2`) on `ep-gentle-butterfly-b3rhjylc`, `neon-aqua-coin`, and any `*-pooler*` host.
4. Fails closed if `${BACKUP_FILE}.sha256` is missing or `sha256sum -c` fails (exits `2`).
5. Runs pre-connect `pg_restore --list "${BACKUP_FILE}"` validation before touching any database (exits `2` on failure).
6. Checks target database emptiness across **all non-system schemas**, tables, partitioned tables, views, materialized views, foreign tables, sequences, user-defined types/enums/domains, and routines; aborts (exits `2`) if count is non-zero or query output is ambiguous/non-numeric.
7. Requires explicit `YES` confirmation (interactive prompt or `PROVENTA_RESTORE_CONFIRM=YES`).
8. Executes `pg_restore --no-owner --no-privileges --exit-on-error --single-transaction --dbname="${PGDATABASE}" "${BACKUP_FILE}"` — **no `--clean` overwrite flag**.
9. Logs restore duration in milliseconds and reminds the operator to run `scripts/dr-parity-check.sql` (on both source and target) and `prisma migrate status`.
10. Delete decrypted plaintext `${DEC_ARCHIVE}` and `${DEC_ARCHIVE}.sha256` after rehearsal completion.

---

## 4. Mandatory Post-Restore Integrity Verification (Read-Only)

Run against **both** source and restored databases and assert 100% parity:

```sql
-- 1. Table count (public schema)
SELECT count(*) AS table_count
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE';

-- 2. Custom & partial indexes parity (must include both non-Prisma indexes!)
SELECT indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname IN (
    'registry_properties_active_normalizedAddressKey_uq',
    'idx_property_tx_avm_eligibility'
  );

-- 3. Sequence, constraint & FK counts
SELECT conrelid::regclass, contype, count(*)
FROM pg_constraint
WHERE connamespace = 'public'::regnamespace
GROUP BY 1, 2
ORDER BY 1, 2;

-- 4. Migration ledger check
SELECT migration_name, finished_at, rolled_back_at
FROM _prisma_migrations
ORDER BY migration_name;

-- 5. Exact per-table row counts (generate & diff source vs restored)
SELECT table_name,
       (xpath('/row/cnt/text()', query_to_xml(format('SELECT count(*) AS cnt FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text::int AS row_count
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- 6. Critical PROVENTA FK orphan check (must all return 0)
SELECT count(*) AS orphan_tx_locality FROM "PropertyTransaction" t LEFT JOIN "Locality" l ON l.id = t."localityId" WHERE l.id IS NULL;
SELECT count(*) AS orphan_disc_project FROM "gujrera_project_disclosures" d LEFT JOIN "Project" p ON p.id = d."projectId" WHERE p.id IS NULL;
SELECT count(*) AS orphan_passport_user FROM "property_os_passports" pp LEFT JOIN "users" u ON u.id = pp."ownerUserId" WHERE u.id IS NULL;
```

Also run `prisma migrate status` (read-only) against the restored DB and verify zero pending or failed migrations.

---

## 5. Failure Handling & Rollback Safety Controls
- **Checksum mismatch:** Quarantine archive, alert operator, select previous verified backup — never bypass verification.
- **Partial restore failure:** `--single-transaction` rolls back automatically; drop the disposable target DB and investigate the logged SQL error before retry.
- **Version mismatch:** Use `pg_dump` / `pg_restore` major version `>=` server version (PostgreSQL 18.x).
- **Pooler timeout / SSL drop:** Switch strictly to unpooled `DIRECT_URL` with `PGSSLMODE=require`.
- **Production cutover rollback:** Never restore directly over a live Production database. Provision a fresh target, restore + verify parity first, then cut over connection strings under explicit owner approval.

---

## 6. RPO & RTO Measurement Methodology (**Not Yet Achieved / Measured**)
- **RPO (Recovery Point Objective):** `timestamp(incident) - timestamp(latest_verified_backup_archive)` (or PITR window where supported by Neon). Must be measured during scheduled backup runs; **do not claim an achieved RPO until measured**.
- **RTO (Recovery Time Objective):** `t(app_verified_serving_restored_db) - t(incident_declared)` = archive download + SHA-256 verify + `pg_restore` duration + post-restore SQL parity + health check + cutover. **Must be recorded from a live native rehearsal before Production launch.**

---

## 7. Script Implementation Status & Remaining External Infrastructure

### Completed Local Hardening (Stage F.1 commit `537f9c51` + Stage F.1.2 closure)
1. `scripts/db-backup.sh`: **IMPLEMENTED** — requires `PGHOST`/`PGDATABASE`/`PGUSER`/`PGPASSFILE` (`0600`/`0400`), zero `DIRECT_URL` CLI argv usage, refuses `*-pooler*`, enforces `PROVENTA_ALLOW_PROD_BACKUP=YES` for Production hosts, checks `age` before dumping when `PROVENTA_BACKUP_AGE_PUBKEY` is set, writes `.toc` + `.sha256` with `chmod 600`, and emits `UNENCRYPTED_LOCAL_ARCHIVE` warning when unencrypted.
2. `scripts/db-restore.sh`: **IMPLEMENTED** — requires `PGHOST`/`PGDATABASE`/`PGUSER`/`PGPASSFILE` (`0600`/`0400`), zero `DIRECT_URL` CLI argv usage, rejects encrypted `*.age`/`*.gpg` archives until decrypted, fails closed on missing/mismatched `.sha256` and invalid TOC, unconditionally rejects Production and `*-pooler*` hosts, requires an empty DB (`0` base tables), and executes `--exit-on-error --single-transaction` without `--clean`.
3. `scripts/verify-backup.ts`: **IMPLEMENTED & UNIT-TESTED** — replaces the legacy `sampleState` stub with real on-disk SHA-256 (`timingSafeEqual`) and strict-by-default `pg_restore --list` inspection. `TOOL_UNAVAILABLE` never returns `verified: true`.

### Proposed Future Infrastructure / Externally Gated Items (NOT Yet Implemented or Verified)
1. **Live native backup/restore rehearsal** (requires PostgreSQL 18.x client tools or Docker + isolated empty disposable DB; RPO/RTO remain **NOT YET MEASURED**).
2. **Off-host private encrypted Cloudflare R2 archival upload** in `scripts/db-backup.sh` (awaits approved R2 credentials & bucket policy; zero AWS).
3. **Production `age` key management & rotation** (off-host private identity storage and periodic decryption drill).
4. **Automated backup scheduling & alerting** (runner provisioning not yet authorised).
5. **Neon branching drill (`scripts/stage4b-neon-recovery-drill.mjs`)** (awaits `NEON_API_KEY` + `NEON_STAGING_PROJECT_ID`).
