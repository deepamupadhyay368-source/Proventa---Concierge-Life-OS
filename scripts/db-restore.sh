#!/usr/bin/env bash
# ==============================================================================
# PROVENTA — Hardened Non-Destructive PostgreSQL Restore Script (Phase 1 Hardened)
#
# Safety Guarantees:
#  - Checks required binaries first.
#  - Enforces PGHOST, PGDATABASE, PGUSER, PGPASSFILE (0600/0400), non-Production,
#    and non-pooler guards BEFORE running checksum/TOC verification or connecting.
#  - Never accepts or passes DIRECT_URL on CLI process arguments.
#  - Rejects encrypted archives (*.age / *.gpg) until decrypted & verified.
#  - Always FAILS CLOSED if the .sha256 checksum file is missing or mismatches.
#  - Always ABORTS if the target database contains ANY non-table object, table,
#    view, sequence, type, routine, or custom non-public schema (or is ambiguous).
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
for bin in date pg_restore psql sha256sum stat; do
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

# 2. Enforce credential hygiene, non-Production, and unpooled target host BEFORE checksum/connect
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

# 3. Fail-closed checksum verification (missing checksum is NOT allowed)
if [ ! -f "${CHECKSUM_FILE}" ]; then
  echo "FAIL-CLOSED: Required checksum file '${CHECKSUM_FILE}' is missing. Restore aborted." >&2
  exit 2
fi

echo "[$(date -u)] Verifying SHA-256 integrity checksum..."
sha256sum -c "${CHECKSUM_FILE}" || {
  echo "FAIL-CLOSED: Checksum verification failed! Archive may be corrupted or tampered." >&2
  exit 2
}

# 4. Verify archive TOC before connecting to target database
pg_restore --list "${BACKUP_FILE}" >/dev/null || {
  echo "FAIL-CLOSED: pg_restore --list failed; archive is unreadable or invalid." >&2
  exit 2
}

export PGPORT="${PGPORT:-5432}"
export PGSSLMODE="${PGSSLMODE:-require}"

# 5. Confirm target database is genuinely EMPTY across all user schemas and object types.
# Optional narrow allowlist: PROVENTA_ALLOWLISTED_EXTENSIONS (default: empty = strict zero-object check).
# When explicitly set (e.g. "pgcrypto" for managed Postgres targets), ONLY objects strictly owned
# via pg_depend (deptype = 'e') by those exact installed extensions are excluded. Any user table,
# view, sequence, type, routine, schema, or non-allowlisted extension object still aborts fail-closed.
EXT_EXCLUDE_CLASS="TRUE"
EXT_EXCLUDE_TYPE="TRUE"
EXT_EXCLUDE_PROC="TRUE"
if [ -n "${PROVENTA_ALLOWLISTED_EXTENSIONS:-}" ]; then
  EXT_SQL_LIST=""
  IFS=',' read -r -a RAW_EXTS <<< "${PROVENTA_ALLOWLISTED_EXTENSIONS}"
  for raw_ext in "${RAW_EXTS[@]}"; do
    ext_name="$(printf '%s' "${raw_ext}" | tr -d '[:space:]')"
    [ -z "${ext_name}" ] && continue
    if ! printf '%s' "${ext_name}" | grep -qE '^[a-z][a-z0-9_]{0,62}$'; then
      echo "FAIL-CLOSED: Invalid extension identifier '${ext_name}' in PROVENTA_ALLOWLISTED_EXTENSIONS." >&2
      exit 2
    fi
    if [ -n "${EXT_SQL_LIST}" ]; then
      EXT_SQL_LIST="${EXT_SQL_LIST}, '${ext_name}'"
    else
      EXT_SQL_LIST="'${ext_name}'"
    fi
  done
  if [ -n "${EXT_SQL_LIST}" ]; then
    echo "[$(date -u)] Applying narrow pg_depend allowlist for extensions: ${EXT_SQL_LIST}"
    EXT_EXCLUDE_CLASS="NOT EXISTS (SELECT 1 FROM pg_depend d JOIN pg_extension e ON e.oid = d.refobjid WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'e' AND e.extname IN (${EXT_SQL_LIST}))"
    EXT_EXCLUDE_TYPE="NOT EXISTS (SELECT 1 FROM pg_depend d JOIN pg_extension e ON e.oid = d.refobjid WHERE d.classid = 'pg_type'::regclass AND d.objid = t.oid AND d.deptype = 'e' AND e.extname IN (${EXT_SQL_LIST}))"
    EXT_EXCLUDE_PROC="NOT EXISTS (SELECT 1 FROM pg_depend d JOIN pg_extension e ON e.oid = d.refobjid WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e' AND e.extname IN (${EXT_SQL_LIST}))"
  fi
fi

EMPTY_CHECK_SQL="SELECT (
  (SELECT count(*) FROM pg_namespace n
   WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast', 'public')
     AND n.nspname NOT LIKE 'pg_temp_%'
     AND n.nspname NOT LIKE 'pg_toast_temp_%')
  + (SELECT count(*) FROM pg_class c
     JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
       AND n.nspname NOT LIKE 'pg_temp_%'
       AND n.nspname NOT LIKE 'pg_toast_temp_%'
       AND c.relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
       AND ${EXT_EXCLUDE_CLASS})
  + (SELECT count(*) FROM pg_type t
     JOIN pg_namespace n ON n.oid = t.typnamespace
     WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
       AND n.nspname NOT LIKE 'pg_temp_%'
       AND n.nspname NOT LIKE 'pg_toast_temp_%'
       AND t.typtype IN ('e', 'd', 'r', 'm')
       AND ${EXT_EXCLUDE_TYPE})
  + (SELECT count(*) FROM pg_proc p
     JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
       AND n.nspname NOT LIKE 'pg_temp_%'
       AND n.nspname NOT LIKE 'pg_toast_temp_%'
       AND ${EXT_EXCLUDE_PROC})
);"

OBJECT_COUNT=$(psql -Atc "${EMPTY_CHECK_SQL}" | tr -d '[:space:]')

if ! printf '%s' "${OBJECT_COUNT}" | grep -qE '^[0-9]+$'; then
  echo "FAIL-CLOSED ABORT: Target emptiness check returned an ambiguous or non-numeric result ('${OBJECT_COUNT}')." >&2
  exit 2
fi

if [ "${OBJECT_COUNT}" != "0" ]; then
  echo "FAIL-CLOSED ABORT: Target database is NOT empty (${OBJECT_COUNT} user objects/schemas found). Never restore over an existing DB." >&2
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
echo "[$(date -u)] NEXT STEP: Run scripts/dr-parity-check.sql on source & target and prisma migrate status before declaring recovery verified."
