# PROVENTA — Database Initialization, Migration & Extension Strategy

**Date:** 2026-12-30 · **Target Engine:** PostgreSQL **18.x** · **Zero AWS**  
**Schema Scale (Verified Phase 2):** `202` Prisma models / base tables · `100` ENUM types · `775` indexes (incl. `2` non-Prisma custom/partial indexes) · `2,312` constraints (`202` PK, `247` FK) · `18` committed additive migrations.

---

## 1. Empirical Historical Migration Finding (Phase 2 Verified)
- Sequential raw replay of all 18 committed migrations against a genuinely empty PostgreSQL 18.7 database applies **14** migrations cleanly and stops at migration #15:
  - `20261224_stage2a_canonical_data_foundation` → `ERROR: relation "Locality" does not exist`
- **Root cause:** 38 legacy tables (including `"Locality"` and `"PropertyTransaction"`) predate the committed migration history.
- **Policy:** Do **NOT** rewrite or delete historical applied migrations (doing so breaks migration checksums for existing staging and Production databases).

---

## 2. Separate Paths: Empty Database vs Populated Database

| Target Type | Authorised Command | Strictly Prohibited |
|---|---|---|
| **Brand-New Empty Database** (local dev, fresh DR target, disposable test DB) | `node scripts/db/bootstrap-fresh-db.mjs` *(generates DDL from `prisma/schema.prisma`, applies the 2 non-Prisma custom/partial indexes, runs `20261229_stageb_reconcile_historical_drift` idempotently, records all 18 migrations via `prisma migrate resolve --applied`, verifies `prisma migrate status`)* | Raw `prisma migrate deploy` (fails at #15); `prisma db push` in Production |
| **Existing Populated Database** (`proventa-staging` / Production) | **`prisma migrate deploy`** *(additive reviewed migrations only, after verified backup)* | `scripts/db/bootstrap-fresh-db.mjs` (refuses non-empty DBs); `prisma db push` (risks silent drift/data loss) |

### Non-Prisma Custom/Partial Indexes (Must Always Be Present)
1. `registry_properties_active_normalizedAddressKey_uq` (partial `UNIQUE` index `WHERE "deletedAt" IS NULL`)
2. `idx_property_tx_avm_eligibility` (composite coverage/AVM eligibility index on `"PropertyTransaction"`)

---

## 3. Drift Detection & Ongoing Migration Consistency
1. Run `prisma migrate status` (read-only) after every deployment or restore.
2. Run `scripts/dr-parity-check.sql` (read-only, verified `DIFF_BYTES=0` across `1,537` lines in Phase 2) against source and restored targets during every DR rehearsal.
3. For every new schema change: create a timestamped additive migration via `prisma migrate dev --create-only`, inspect SQL for zero destructive DDL, test on a disposable local/staging DB, and keep `scripts/db/bootstrap-fresh-db.mjs` aligned if new non-Prisma indexes are added.
4. Keep `.github/workflows/ci-cd.yml` (`postgres:16-alpine` + `prisma db push`) on the owner decision register before altering CI deployment semantics.

---

## 4. Managed-Extension Handling Policy (Phase 2 Finding: `ext_pgcrypto`)
- **Verified Phase 2 evidence:** `prisma/schema.prisma` and all 18 migrations require **`0` external extensions** (default `plpgsql:1.0` only).
- **Phase 2 restore-guard finding:** Installing `pgcrypto` into an otherwise empty PostgreSQL 18.7 database adds **`37` objects**, causing `scripts/db-restore.sh` `EMPTY_CHECK_SQL` to fail closed (`exit 2`, `37 user objects/schemas found`).
- **Strict Policy (Do NOT Weaken the Guard):**
  1. **Never** disable or skip `EMPTY_CHECK_SQL` globally.
  2. Before restoring onto a fresh managed Postgres target (e.g., temporary Neon staging branch), inspect `SELECT extname, extnamespace::regnamespace, extversion FROM pg_extension ORDER BY 1;` and `pg_namespace` read-only.
  3. Only if the owner explicitly approves a **narrowly scoped extension-object allowlist** for known managed-provider default extensions (with exact extension name + schema verified), update `EMPTY_CHECK_SQL` to exclude *only* objects owned via `pg_depend` (`deptype = 'e'`) by those explicitly allowlisted extensions — **never** arbitrary tables, views, functions, or schemas.

---

## 5. Recovery & Rollback Policy
- **Restore rule:** Always restore into a **brand-new empty database** via `scripts/db-restore.sh` (`--single-transaction --exit-on-error`, zero `--clean`), run `scripts/dr-parity-check.sql` + `prisma migrate status`, probe `GET /api/health`, then cut over connection strings under owner approval.
- **No destructive down-migrations over live Production.** Forward-fix additive migrations or cut back to the preserved previous deployment/database target.
