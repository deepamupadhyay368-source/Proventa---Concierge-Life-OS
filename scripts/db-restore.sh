#!/usr/bin/env bash
# ==============================================================================
# PROVENTA — Hardened Non-Destructive PostgreSQL Restore Script (Stage F.1.2)
#
# Safety Guarantees:
#  - Requires PGHOST, PGDATABASE, PGUSER, and PGPASSFILE (0600/0400).
#  - Never accepts or passes DIRECT_URL on CLI process arguments.
#  - Rejects encrypted archives (*.age / *.gpg) until decrypted & verified.
#  - Always ABORTS on forbidden Production hosts (ep-gentle-butterfly-b3rhjylc, neon-aqua-coin).
#  - Always FAILS CLOSED if the .sha256 checksum file is missing or mismatches.
#  - Always REFUSES Neon -pooler endpoints (requires unpooled direct host).
#  - Always ABORTS if the target database is NOT empty (0 base tables required).
#  - Executes inside --single-transaction with --exit-on-error (no --clean overwrite).
# ==============================================================================

set -euo pipefail

if [ "$#" -ne 1 ]; then
  echo "Usage: $0 <path_to_backup_file.dump>" >&2
  exit 1
fi

BACKUP_FILE="$1"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"

# 1. Verify required client tooling
for bin in pg_restore psql sha256sum; do
  if ! command -v "${bin}" >/dev/null 2>&1; then
    echo "FAIL-CLOSED: Required binary '${bin}' is not installed on PATH." >&2
    exit 2
  fi
done

if [ ! -f "${BACKUP_FILE}" ]; then
  echo "FAIL-CLOSED: Backup file '${BACKUP_FILE}' does not exist." >&2
  exit 2
fi

case "${BACKUP_FILE}" in
  *.age|*.gpg)
    echo "FAIL-CLOSED: Encrypted archive ('${BACKUP_FILE}') must be decrypted and checksum-verified before restore." >&2
    exit 2
    ;;
esac

# 2. Fail-closed checksum verification (missing checksum is NOT allowed)
if [ ! -f "${CHECKSUM_FILE}" ]; then
  echo "FAIL-CLOSED: Required checksum file '${CHECKSUM_FILE}' is missing. Restore aborted." >&2
  exit 2
fi

echo "[$(date -u)] Verifying SHA-256 integrity checksum..."
sha256sum -c "${CHECKSUM_FILE}" || {
  echo "FAIL-CLOSED: Checksum verification failed! Archive may be corrupted or tampered." >&2
  exit 2
}

# 3. Verify archive TOC before connecting to target database
pg_restore --list "${BACKUP_FILE}" >/dev/null || {
  echo "FAIL-CLOSED: pg_restore --list failed; archive is unreadable or invalid." >&2
  exit 2
}

# 4. Enforce credential hygiene, non-Production, and unpooled target host (zero URLs on argv)
if [ -z "${PGHOST:-}" ] || [ -z "${PGDATABASE:-}" ] || [ -z "${PGUSER:-}" ]; then
  echo "FAIL-CLOSED: Set PGHOST, PGDATABASE, PGUSER, and PGPASSFILE (0600/0400). DIRECT_URL CLI arguments are disabled." >&2
  exit 2
fi

if [ -z "${PGPASSFILE:-}" ]; then
  echo "FAIL-CLOSED: PGPASSFILE is required (mode 600 or 400). Do not pass passwords or URLs on CLI arguments." >&2
  exit 2
fi

if [ ! -f "${PGPASSFILE}" ]; then
  echo "FAIL-CLOSED: PGPASSFILE '${PGPASSFILE}' does not exist." >&2
  exit 2
fi

PERMS=$(stat -c "%a" "${PGPASSFILE}" 2>/dev/null || stat -f "%Lp" "${PGPASSFILE}" 2>/dev/null || echo "")
if [ -z "${PERMS}" ] || { [ "${PERMS}" != "600" ] && [ "${PERMS}" != "400" ]; }; then
  echo "FAIL-CLOSED: PGPASSFILE permissions (${PERMS:-unknown}) must be strictly 600 or 400." >&2
  exit 2
fi

TARGET_HOST="${PGHOST}"

case "${TARGET_HOST}" in
  *ep-gentle-butterfly-b3rhjylc*|*neon-aqua-coin*)
    echo "FAIL-CLOSED ABORT: Forbidden Production host '${TARGET_HOST}'! Never restore over Production." >&2
    exit 2
    ;;
  *-pooler*)
    echo "FAIL-CLOSED: Refusing pooled endpoint ('${TARGET_HOST}'). Use an unpooled direct host." >&2
    exit 2
    ;;
esac

export PGPORT="${PGPORT:-5432}"
export PGSSLMODE="${PGSSLMODE:-require}"

# 5. Confirm target database is genuinely EMPTY (0 base tables)
TABLE_COUNT=$(psql -Atc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE';")

if [ "${TABLE_COUNT}" != "0" ]; then
  echo "FAIL-CLOSED ABORT: Target database is NOT empty (${TABLE_COUNT} base tables found). Never restore over an existing DB." >&2
  exit 2
fi

# 6. Explicit confirmation
CONFIRM="${PROVENTA_RESTORE_CONFIRM:-}"
if [ "${CONFIRM}" != "YES" ]; then
  read -r -p "Restore ${BACKUP_FILE} into EMPTY target host '${TARGET_HOST}'? (type YES): " CONFIRM
fi
if [ "${CONFIRM}" != "YES" ]; then
  echo "Restore aborted by operator."
  exit 0
fi

# 7. Atomic non-destructive restore
START_MS=$(date +%s%3N 2>/dev/null || echo "0")
echo "[$(date -u)] Initiating atomic pg_restore into empty target (${TARGET_HOST})..."

pg_restore \
  --no-owner \
  --no-privileges \
  --exit-on-error \
  --single-transaction \
  --dbname="${PGDATABASE}" \
  "${BACKUP_FILE}"

END_MS=$(date +%s%3N 2>/dev/null || echo "0")
DURATION_MS=0
if [ "${START_MS}" != "0" ] && [ "${END_MS}" != "0" ]; then
  DURATION_MS=$((END_MS - START_MS))
fi

echo "[$(date -u)] Restore completed atomically in ${DURATION_MS} ms."
echo "[$(date -u)] NEXT STEP: Run post-restore SQL parity checks & prisma migrate status before declaring recovery verified."
