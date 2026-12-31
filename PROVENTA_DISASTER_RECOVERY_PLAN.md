# PROVENTA — Disaster Recovery & Business Continuity Plan

**Product:** PROVENTA — Real Estate Value Intelligence  
**Version:** 2.0 (Phase 1 No-Cost DR Hardening — Supersedes Legacy v1 Draft)  
**Target Database Engine:** **PostgreSQL 18.x** (matching `proventa-staging` & Stage G.1 rehearsal)  
**Cloud Policy:** **Zero AWS** (intended off-host backup archive: private encrypted **Cloudflare R2** bucket — **not yet provisioned or wired**)  
**Measured Production RPO:** **NOT YET DEFINED OR MEASURED** *(requires scheduled backup runner & owner SLA decision)*  
**Measured Production RTO:** **NOT YET MEASURED** *(requires full-scale off-host restore + cutover rehearsal)*

> **Important:** Previous drafts of this document cited unverified `< 1 Hour` RPO / `< 30 Minutes` RTO targets, a 6-hour cron schedule, `PostgreSQL 16+`, `AWS ECS` rollback, and statutory retention claims. Those obsolete claims have been removed.

---

## 1. Qualification Status (Honest Distinction)

| Stage | Status | Scope & Limitation |
|---|---|---|
| **Local Synthetic DR Qualification (Stage G.1)** | **COMPLETE — PASSED (Local Only)** | Ephemeral Docker `postgres:18-alpine` (PG **18.7**), `--internal` network, TLS active (`PGSSLMODE=require`), `age v1.4.0`, 5-table / 35-row synthetic dataset, 17/17 failure-path scenarios passed. Local timings (~1.7s backup / ~0.6s restore) are **synthetic only** — not Production SLAs. |
| **Phase 1 Repository Hardening** | **COMPLETE (Uncommitted, Pending Review)** | `umask 077`, `trap` partial-artifact cleanup, pre-timestamp tool checks, multi-recipient `age -R` support, stronger non-table/non-`public` empty-DB guard, earlier host/cred guards, encrypted-archive check in `verify-backup.ts`, reusable `scripts/dr-parity-check.sql`, `.gitattributes`. |
| **Staging-Scale Qualification (`202` Models / `18` Migrations)** | **NOT COMPLETE** | Local full-schema synthetic rehearsal and authorized temporary Neon staging branch TLS rehearsal remain pending. |
| **Production DR Qualification & Off-Host R2** | **NOT COMPLETE** | Requires dedicated private encrypted Cloudflare R2 backup bucket, append-only upload token, scheduled backup runner, failure alerting, governed `age` key custody, CA/legal retention confirmation, and measured end-to-end RPO/RTO. |

---

## 2. Backup & Encryption Strategy

- **Operational script:** `scripts/db-backup.sh` (PostgreSQL custom compressed archive `--format=custom --compress=9 --no-owner --no-privileges`).
- **Credential hygiene:** Requires `PGHOST`, `PGDATABASE`, `PGUSER`, and `PGPASSFILE` (strictly `0600`/`0400`). `DIRECT_URL` CLI arguments are disabled. Pooled `-pooler` endpoints are refused.
- **Artifact hygiene:** Runs under `umask 077`, validates required binaries before generating timestamps or creating files, and removes incomplete plaintext/partial artifacts via `trap EXIT` on failure.
- **Encryption:** Supports **multi-recipient `age -R`** via `PROVENTA_BACKUP_AGE_RECIPIENTS_FILE` (recommended: primary operator + offline break-glass recovery key) or backward-compatible single-recipient `PROVENTA_BACKUP_AGE_PUBKEY`. Rejects any `AGE-SECRET-KEY-` inside recipients files. Logs explicit `UNENCRYPTED_LOCAL_ARCHIVE` warning when neither is set.
- **Integrity:** Generates SHA-256 checksum (`.dump.age.sha256` when encrypted) and archive TOC (`.dump.toc`).
- **Backup cadence / scheduler:** **NOT YET PROVISIONED.** Automated scheduling, lockfile coordination, and failure alerting remain required before Production DR qualification.

### Retention Policy *(Pending CA / Legal Confirmation & Off-Host R2)*
- **Implemented locally today:** `scripts/db-backup.sh` performs **local ephemeral 30-day rotation only** (`find ... -mtime +30 -delete`).
- **Proposed tiered policy (NOT yet implemented off-host):** Daily (30 days), Weekly (12 weeks), Monthly (multi-year archival). **Statutory retention compliance (e.g., Companies Act, 2013 Section 128 or tax laws) is NOT claimed** and requires formal CA and legal counsel confirmation before configuring Cloudflare R2 lifecycle/object-lock rules.

---

## 3. Recovery & Verification Procedures

See `PROVENTA_POSTGRESQL_BACKUP_RESTORE_RUNBOOK.md` for exact step-by-step commands.

1. **Provision/identify empty PostgreSQL 18.x target** (never restore over Production or a populated DB).
2. **Verify encrypted archive checksum** (`sha256sum -c <archive>.dump.age.sha256`) and decrypt using the governed `age` private identity (`umask 077`).
3. **Run strict verifier:** `npx tsx scripts/verify-backup.ts <archive>.dump <archive>.dump.sha256` (validates SHA-256 via `timingSafeEqual` and `pg_restore --list`; `TOOL_UNAVAILABLE` and `ENCRYPTED_DECRYPT_REQUIRED` never return `verified: true`).
4. **Restore atomically:** `bash scripts/db-restore.sh <archive>.dump` (enforces non-Production, non-pooler, `PGPASSFILE` `0600`/`0400`, SHA-256, TOC, empty check across all user schemas/tables/views/sequences/types/routines, explicit `YES` confirmation, `--exit-on-error --single-transaction`, zero `--clean`).
5. **Post-restore parity:** Run `scripts/dr-parity-check.sql` against both source and restored databases, diff output line-by-line, and run `prisma migrate status` (read-only).
6. **Application health check:** Probe `GET /api/health` and confirm `status: "HEALTHY"` and `database.status: "CONNECTED"` before any approved cutover.

---

## 4. Application Rollback & Incident Response (Zero-AWS)
- **Application rollback:** Tag releases in Git and roll back via the active hosting platform (**Vercel** deployment rollback / previous verified deployment alias — **zero AWS ECS**). Do **not** restore a database snapshot directly over live Production.
- **Database rollback safety:** Provision a fresh target, restore + verify parity first, then cut over connection strings under explicit owner approval.
- **Security incident response:** Rotate `AUTH_SECRET` and compromised credentials immediately, revoke active sessions, inspect `security_events` / audit tables, and follow counsel-validated statutory reporting timelines (including applicable CERT-In directions).

---

## 5. External Dependencies & Owner Decisions Required
1. **Dedicated private encrypted Cloudflare R2 backup bucket** (`R2_BACKUP_BUCKET`, isolated from `proventa-uploads`), append-only upload token, object-lock/lifecycle rules, and off-host download/restore rehearsal.
2. **Authorized staging-scale rehearsal** (`202` models / `18` migrations) and Neon staging branch TLS qualification.
3. **Backup scheduler & alerting** (always-on runner with lockfile and failure alerts).
4. **Offline `age` key custody & break-glass governance** (named primary & backup custodians, physical offline storage, rotation schedule, quarterly decrypt drill).
5. **CA / legal sign-off** on retention periods and **named recovery owners / escalation matrix**.
6. **CI alignment decision:** `.github/workflows/ci-cd.yml` currently uses `postgres:16-alpine` and `prisma db push` — owner approval required before updating CI image/migration strategy.
