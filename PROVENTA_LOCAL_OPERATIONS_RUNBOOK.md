# PROVENTA — Local Operations & Recovery Runbook

**Scope:** Local development, staging verification, and pre-production operational procedures.  
**Policy:** Zero AWS · Zero paid services required locally · Never run destructive commands against Production.

---

## 1. Run the Application Locally
```powershell
# 1. Generate Prisma Client (does not connect to DB)
npx prisma generate

# 2. Configure local disposable DATABASE_URL / DIRECT_URL and AUTH_SECRET (>= 32 chars)
# 3. Bootstrap a brand-new EMPTY local PostgreSQL 18 database:
node scripts/db/bootstrap-fresh-db.mjs

# 4. Run development server:
npm run dev
# Or production build + start:
npm run build
npm run start
```
> **Note:** On existing populated databases, use `prisma migrate deploy` (never `bootstrap-fresh-db.mjs`, never `prisma db push`).

## 2. Run the Standalone Durable Operations Worker
```powershell
npm run ops:worker
# Equivalent: npx tsx scripts/ops-worker.ts
```
Optional env vars:
- `OPS_QUEUE_NAME` (default: `default`)
- `OPS_WORKER_CONCURRENCY` (default: `2`, range `1..16`)
- `OPS_POLL_INTERVAL_MS` (default: `2000`, min `200`)
- `OPS_HEARTBEAT_INTERVAL_MS` (default: `30000`, min `5000`)

Send `SIGTERM` or `SIGINT` for graceful draining (stops claiming new jobs, finishes in-flight work up to 15s, marks `operational_heartbeats.status = 'STOPPED'`).

## 3. Run Scheduled / On-Demand Backups (Linux / Container)
```bash
# Required: PGHOST (unpooled, non-Production), PGDATABASE, PGUSER, PGPASSFILE (0600/0400)
# Recommended: AGE_RECIPIENTS_FILE (multi-recipient public keys only)
bash scripts/db-backup.sh
```
Safety guarantees: `umask 077`, kernel `flock -n 9` overlap lock, per-run `_pid$$` filenames, cleanup trap removes only the failed run's partial artifacts, refuses Production hosts and poolers.

## 4. Verify Backups
```powershell
npx tsx scripts/verify-backup.ts <path/to/backup.dump> [path/to/backup.dump.sha256]
```
- Plain dump without host `pg_restore` returns `TOOL_UNAVAILABLE` (`verified: false`, fail-closed).
- Encrypted `.age` archive returns `ENCRYPTED_CHECKSUM_ONLY` (`verified: false`) — decrypt in an isolated environment first to verify TOC!

## 5. Isolated Restore Rehearsal
```bash
# Target MUST be a brand-new EMPTY non-Production PostgreSQL 18 database
PROVENTA_RESTORE_CONFIRM=YES bash scripts/db-restore.sh <path/to/decrypted.dump>

# Optional narrow allowlist ONLY for verified provider-default extensions (e.g. pgcrypto):
PROVENTA_ALLOWLISTED_EXTENSIONS=pgcrypto PROVENTA_RESTORE_CONFIRM=YES bash scripts/db-restore.sh <path/to/decrypted.dump>

# Parity verification against source (expect 0 diff bytes):
psql -At -f scripts/dr-parity-check.sql > parity_tgt.txt
diff -u parity_src.txt parity_tgt.txt
```

## 6. Recover Failed Jobs & Inspect Dead-Letter Queue
Via authenticated admin API (`SUPER_ADMIN` / `FOUNDER` / `ADMIN` / `MODERATOR`):
- **Inspect queue, heartbeats, backup runs, DLQ, and alerts:** `GET /api/admin/ops`
- **Recover expired worker leases:** `POST /api/admin/ops` `{ "action": "RUN_LEASE_RECOVERY" }`
- **Replay a dead-letter job (atomically audited in `audit_logs`):** `POST /api/admin/ops` `{ "action": "REPLAY_DEAD_LETTER", "jobId": "<id>" }`
- **Retention dry-run:** `POST /api/admin/ops` `{ "action": "RUN_RETENTION_DRY_RUN", "minKeepCount": 3 }`

## 7. Review Operational Alerts & Health Probes
- **Liveness:** `GET /api/health/live` → `200 { status: "ALIVE" }`
- **Readiness:** `GET /api/health/ready` → `200 READY` / `503 NOT_READY`
- **Full status (honest, non-secret):** `GET /api/health`
- **Acknowledge alert:** `POST /api/admin/ops` `{ "action": "ACKNOWLEDGE_ALERT", "alertId": "<id>" }`
- **Resolve alert:** `POST /api/admin/ops` `{ "action": "RESOLVE_ALERT", "alertId": "<id>" }`
