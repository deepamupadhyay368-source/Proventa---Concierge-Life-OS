# PROVENTA — Database Bootstrap & Migration Technical Decision Record (TDR)

**Status:** **`PROPOSED — AWAITING EXPLICIT OWNER APPROVAL`** *(No strategy executed; no CI/CD workflow or historical migration modified.)*  
**Date:** 31 December 2026  
**Branch / Baseline:** `feat/proventa-master-p1-foundation` @ `82881b8604c017a5c32d0dbceb81a422a29ed848`  
**Target Engine:** PostgreSQL **18.x** · **Zero AWS**  

---

## 1. Problem Statement
Sequential replay of the `19` committed Prisma migrations against a **genuinely empty** PostgreSQL 18 database applies migrations #1–#14 and fails at migration #15:
- `prisma/migrations/20261224_stage2a_canonical_data_foundation/migration.sql` → `ERROR: relation "Locality" does not exist`
- **Root cause:** Migration #15 issues `ALTER TABLE` and foreign-key `REFERENCES` against legacy tables (`"Locality"`, `"SourceDocument"`, `"PropertyTransaction"`, `"JantriBenchmark"`, `"EvidenceAuditLog"`, `"project_candidates"`, `"collection_jobs"` — part of `38` legacy tables that predate the committed migration history).
- Historical migrations **must not** be edited or deleted because doing so invalidates SHA-256 checksums recorded in `_prisma_migrations` on existing staging and Production databases.

---

## 2. Options Evaluated

| Option | Fresh Empty DB | Existing Populated DB | CI/CD Workflow | Risks |
|---|---|---|---|---|
| **A. Dual-Path Bootstrap *(Recommended)*** | `node scripts/db/bootstrap-fresh-db.mjs` (refuses non-empty DBs & prod hosts; generates DDL from `prisma/schema.prisma`, applies 2 custom partial/composite indexes, executes Stage B idempotent SQL, records all `19` migrations via `prisma migrate resolve --applied`) | `prisma migrate deploy` (additive reviewed migrations only, after verified backup) | Migrate `.github/workflows/ci-cd.yml` from `postgres:16-alpine` + `prisma db push` to `postgres:18-alpine` + `bootstrap-fresh-db.mjs` *(only after owner approval)* | Two init paths; new non-Prisma indexes must be mirrored into `bootstrap-fresh-db.mjs` |
| **B. New Squashed Baseline Folder** | Single `0000_baseline` SQL snapshot | Requires separate legacy migration folder or manual baseline stamp | Single replay command | High drift/maintenance risk across two migration lineages |
| **C. Forward-Only Corrective Migration** | **Fails** (migration #15 executes *before* any newer timestamped migration) | Fixes drift on populated DBs only | Does not solve empty-DB replay | Insufficient alone for fresh DBs or DR restore tests |
| **D. `prisma db push`** | Syncs tables without migration history | **Unsafe** (can silently drop/alter data) | Masks migration/index bugs | Missing custom partial index (`registry_properties_active_normalizedAddressKey_uq`) and AVM composite index |

---

## 3. Recommended Strategy (Option A — Separate Owner Approval Gate)
1. **Fresh Empty Databases** (local dev, disposable test DB, fresh CI runner): `node scripts/db/bootstrap-fresh-db.mjs` (verified on local PG 18.7: `19` migrations up to date, `207` app tables + `1` `_prisma_migrations` = `208` `relkind='r'`).
2. **Existing Populated Databases** (`proventa-staging` / Production): **`prisma migrate deploy`** exclusively, preceded by a verified backup.
3. **CI/CD Alignment (Owner Gate Required):** Update `.github/workflows/ci-cd.yml` to run `postgres:18-alpine` + `node scripts/db/bootstrap-fresh-db.mjs` + `npx prisma migrate status` + `scripts/dr-parity-check.sql` (not yet edited in Master 5.1).
4. **Schema Parity Verification:** Always run `npx prisma migrate status` and `scripts/dr-parity-check.sql` (`DIFF_BYTES=0` baseline verified in Phase 2 & Focused Closure).
5. **Managed-Postgres Extension Guard:** Inspect `pg_extension` read-only on target Neon staging branches before restores; use narrow opt-in `PROVENTA_ALLOWLISTED_EXTENSIONS` only when verified (e.g., `pgcrypto` installs `37` objects).

---

## 4. Risks, Rollback & Recovery
- **Risk — Index Drift:** Mitigation: code-review checklist requires every non-Prisma index in a new migration to be added idempotently (`IF NOT EXISTS`) to `scripts/db/bootstrap-fresh-db.mjs`.
- **Risk — Accidental Run on Populated DB:** Mitigated by fail-closed `information_schema.tables` count > `0` abort and Production host blocklist in `bootstrap-fresh-db.mjs`.
- **Rollback & Recovery:** Never run destructive down-migrations on Production. Restore into a **brand-new empty database** via `scripts/db-restore.sh --single-transaction --exit-on-error`, verify parity with `scripts/dr-parity-check.sql` + `prisma migrate status`, probe `GET /api/health`, then cut over connection strings under explicit owner approval.

---

## 5. Explicit Owner Approval Gate
Before implementing Option A in CI/CD or executing any staging migration:
- [ ] Owner approves Option A as the official dual-path initialization contract.
- [ ] Owner approves read-only `pg_extension` & `prisma migrate status` inspection of `proventa-staging`.
- [ ] Owner approves updating `.github/workflows/ci-cd.yml` from `postgres:16-alpine` + `prisma db push` to `postgres:18-alpine` + `bootstrap-fresh-db.mjs`.
