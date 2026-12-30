# PROVENTA — POSTGRESQL NATIVE BACKUP & DISASTER RECOVERY RUNBOOK

**Version:** 1.0 (Stage F Design — **Rehearsal Pending Environment Prerequisites**)  
**Status:** Design Complete · **RPO/RTO Targets: NOT YET MEASURED**  
**Scope:** Native binary PostgreSQL backups (`pg_dump -Fc` / `pg_restore`) with zero AWS (intended off-host archive: private encrypted Cloudflare R2 bucket).

---

## 1. Prerequisites
- PostgreSQL client utilities matching server major version (**PostgreSQL 18.x**): `pg_dump`, `pg_restore`, `psql`.
- `sha256sum` (Linux/macOS `shasum -a 256`, Windows PowerShell `Get-FileHash -Algorithm SHA256`).
- Encryption tool for off-host archives: `age` or `gpg`.
- **Direct (unpooled)** PostgreSQL connection endpoint (`DIRECT_URL` — Neon `-pooler` endpoints MUST NOT be used for `pg_dump`/`pg_restore`).
- Credentials stored in a `0600` `.pgpass` file (`PGPASSFILE`), **never** hardcoded in scripts or passed in command-line URLs visible to `ps`.

---

## 2. Standard Native Backup Procedure (`pg_dump -Fc`)

```bash
set -euo pipefail

# Required environment variables (NEVER log or print secret values):
#   PGHOST, PGPORT=5432, PGUSER, PGDATABASE, PGSSLMODE=require, PGPASSFILE=/secure/.pgpass
#   BACKUP_DIR=/var/backups/proventa (chmod 700)

TS=$(date -u +"%Y%m%d_%H%M%SZ")
ARCHIVE="${BACKUP_DIR}/proventa_${PGDATABASE}_${TS}.dump"
START_MS=$(date +%s%3N)

# Full schema + data + sequences + indexes + constraints + FKs (portable ownership)
pg_dump \
  --format=custom \
  --compress=9 \
  --no-owner \
  --no-privileges \
  --verbose \
  --file="${ARCHIVE}"

END_MS=$(date +%s%3N)
sha256sum "${ARCHIVE}" > "${ARCHIVE}.sha256"

# Verify archive table-of-contents is readable before trusting backup
pg_restore --list "${ARCHIVE}" > "${ARCHIVE}.toc"

# Recommended encryption before off-host upload to private Cloudflare R2
# age -r "${PROVENTA_BACKUP_AGE_PUBKEY}" -o "${ARCHIVE}.age" "${ARCHIVE}"
# sha256sum "${ARCHIVE}.age" > "${ARCHIVE}.age.sha256"
echo "Backup complete in $((END_MS - START_MS)) ms -> ${ARCHIVE}"
```

### Recommended Retention Policy
- **Daily:** 30 days (encrypted private off-host R2 + local ephemeral copy).
- **Weekly:** 12 weeks (Sunday UTC snapshot).
- **Monthly:** 7 years (compliance/statutory archive; verify annual restore drill).

---

## 3. Safe Non-Destructive Restore Procedure (Empty Disposable DB ONLY)

**Ironclad Safety Rules:**
- **NEVER** restore over Production or an existing populated database.
- **ALWAYS** verify the target hostname is NOT `ep-gentle-butterfly-b3rhjylc` or `neon-aqua-coin`.
- **ALWAYS** fail closed if `.sha256` is missing or mismatches.
- **ALWAYS** confirm target database has `0` base tables before calling `pg_restore`.

```bash
set -euo pipefail

ARCHIVE="$1"
CHECKSUM="${ARCHIVE}.sha256"

# 1. Fail-closed host guard
case "${PGHOST}" in
  *ep-gentle-butterfly-b3rhjylc*|*neon-aqua-coin*)
    echo "FAIL-CLOSED ABORT: Forbidden Production host!" >&2
    exit 2
    ;;
esac

# 2. Fail-closed checksum verification (REQUIRED — do not skip if missing)
test -f "${CHECKSUM}" || { echo "FAIL-CLOSED: Missing checksum file!" >&2; exit 2; }
sha256sum -c "${CHECKSUM}" || { echo "FAIL-CLOSED: SHA-256 mismatch!" >&2; exit 2; }

# 3. Verify target database is genuinely EMPTY (0 base tables)
TBL_CNT=$(psql -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE';")
test "${TBL_CNT}" -eq 0 || { echo "FAIL-CLOSED: Target DB is NOT empty (${TBL_CNT} tables)!" >&2; exit 2; }

# 4. Restore atomically (stop on first error; no --clean overwrite needed on empty DB)
START_MS=$(date +%s%3N)
pg_restore \
  --no-owner \
  --no-privileges \
  --exit-on-error \
  --single-transaction \
  --dbname="${PGDATABASE}" \
  "${ARCHIVE}"
END_MS=$(date +%s%3N)
echo "Restore complete in $((END_MS - START_MS)) ms"
```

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

## 7. Known Gaps to Remediate in Existing Repo Scripts (Requires Approval Before Editing)
1. `scripts/db-backup.sh`: Add `PGPASSFILE` (avoid CLI URL), `age`/`gpg` encryption, `DIRECT_URL` enforcement, and private Cloudflare R2 upload step.
2. `scripts/db-restore.sh`: Fail closed on missing `.sha256`, add forbidden-Production-host guard, add empty-DB check, remove `--clean` default for DR rehearsals, add `--exit-on-error --single-transaction`.
3. `scripts/verify-backup.ts`: Replace hardcoded `sampleState` stub with real `pg_restore --list` + SHA-256 verification.
