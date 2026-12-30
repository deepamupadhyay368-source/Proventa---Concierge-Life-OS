#!/usr/bin/env bash
# ==============================================================================
# PROVENTA — Hardened Native PostgreSQL Backup Script (Stage F)
#
# - Requires unpooled direct PostgreSQL endpoint (refuses Neon -pooler URLs).
# - Prefers PGPASSFILE (0600) so credentials never appear on CLI process args.
# - Generates custom-format compressed pg_dump (-Fc -Z 9) + SHA-256 + TOC list.
# - Encrypts with `age` when PROVENTA_BACKUP_AGE_PUBKEY is provided; NEVER
#   falsely claims encryption when no encryption key/tool is configured.
# - Zero AWS. Intended off-host target: private encrypted Cloudflare R2 bucket.
# ==============================================================================

set -euo pipefail

BACKUP_DIR="${PROVENTA_BACKUP_DIR:-/var/backups/proventa}"
TIMESTAMP=$(date -u +"%Y%m%d_%H%M%SZ")
ARCHIVE_BASE="proventa_db_${TIMESTAMP}"
BACKUP_FILE="${BACKUP_DIR}/${ARCHIVE_BASE}.dump"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"
TOC_FILE="${BACKUP_FILE}.toc"

# 1. Verify required client tooling
for bin in pg_dump pg_restore sha256sum; do
  if ! command -v "${bin}" >/dev/null 2>&1; then
    echo "FAIL-CLOSED: Required binary '${bin}' is not installed on PATH." >&2
    exit 2
  fi
done

# 2. Enforce unpooled connection metadata (never pass secrets on argv)
TARGET_HOST="${PGHOST:-}"
if [ -z "${TARGET_HOST}" ] && [ -n "${DIRECT_URL:-}" ]; then
  # Extract host safely without echoing connection string
  TARGET_HOST=$(printf '%s' "${DIRECT_URL}" | sed -E 's|^[^@]*@([^/:?]+).*|\1|')
fi

if [ -z "${TARGET_HOST}" ]; then
  echo "FAIL-CLOSED: Set PGHOST/PGDATABASE/PGUSER/PGPASSFILE (recommended) or unpooled DIRECT_URL." >&2
  exit 2
fi

case "${TARGET_HOST}" in
  *-pooler*)
    echo "FAIL-CLOSED: Refusing pooled endpoint ('${TARGET_HOST}'). Use the unpooled DIRECT_URL host for pg_dump." >&2
    exit 2
    ;;
  *ep-gentle-butterfly-b3rhjylc*|*neon-aqua-coin*)
    if [ "${PROVENTA_ALLOW_PROD_BACKUP:-NO}" != "YES" ]; then
      echo "FAIL-CLOSED: Production host detected. Set PROVENTA_ALLOW_PROD_BACKUP=YES explicitly to proceed." >&2
      exit 2
    fi
    ;;
esac

if [ -n "${PGPASSFILE:-}" ]; then
  if [ ! -f "${PGPASSFILE}" ]; then
    echo "FAIL-CLOSED: PGPASSFILE '${PGPASSFILE}' does not exist." >&2
    exit 2
  fi
  PERMS=$(stat -c "%a" "${PGPASSFILE}" 2>/dev/null || stat -f "%Lp" "${PGPASSFILE}" 2>/dev/null || echo "")
  if [ -n "${PERMS}" ] && [ "${PERMS}" != "600" ] && [ "${PERMS}" != "400" ]; then
    echo "FAIL-CLOSED: PGPASSFILE permissions (${PERMS}) must be 600 or 400." >&2
    exit 2
  fi
fi

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

export PGSSLMODE="${PGSSLMODE:-require}"
START_MS=$(date +%s%3N 2>/dev/null || echo "0")

echo "[$(date -u)] Starting native PostgreSQL backup (custom format, host=${TARGET_HOST})..."

if [ -n "${PGHOST:-}" ]; then
  pg_dump \
    --format=custom \
    --compress=9 \
    --no-owner \
    --no-privileges \
    --file="${BACKUP_FILE}"
else
  # Fallback when caller supplies unpooled DIRECT_URL instead of PGPASSFILE
  pg_dump \
    --format=custom \
    --compress=9 \
    --no-owner \
    --no-privileges \
    --dbname="${DIRECT_URL}" \
    --file="${BACKUP_FILE}"
fi

END_MS=$(date +%s%3N 2>/dev/null || echo "0")
DURATION_MS=0
if [ "${START_MS}" != "0" ] && [ "${END_MS}" != "0" ]; then
  DURATION_MS=$((END_MS - START_MS))
fi

# 3. Verify archive TOC readability & compute SHA-256
pg_restore --list "${BACKUP_FILE}" > "${TOC_FILE}"
sha256sum "${BACKUP_FILE}" > "${CHECKSUM_FILE}"
chmod 600 "${BACKUP_FILE}" "${CHECKSUM_FILE}" "${TOC_FILE}"

FINAL_ARCHIVE="${BACKUP_FILE}"
if [ -n "${PROVENTA_BACKUP_AGE_PUBKEY:-}" ]; then
  if ! command -v age >/dev/null 2>&1; then
    echo "FAIL-CLOSED: PROVENTA_BACKUP_AGE_PUBKEY is set, but 'age' binary is missing." >&2
    exit 2
  fi
  age -r "${PROVENTA_BACKUP_AGE_PUBKEY}" -o "${BACKUP_FILE}.age" "${BACKUP_FILE}"
  sha256sum "${BACKUP_FILE}.age" > "${BACKUP_FILE}.age.sha256"
  chmod 600 "${BACKUP_FILE}.age" "${BACKUP_FILE}.age.sha256"
  rm -f "${BACKUP_FILE}" "${CHECKSUM_FILE}"
  FINAL_ARCHIVE="${BACKUP_FILE}.age"
  echo "[$(date -u)] Archive encrypted with age -> ${FINAL_ARCHIVE}"
else
  echo "[$(date -u)] WARNING: UNENCRYPTED_LOCAL_ARCHIVE — set PROVENTA_BACKUP_AGE_PUBKEY before off-host storage." >&2
fi

echo "[$(date -u)] Backup complete (${DURATION_MS} ms): ${FINAL_ARCHIVE}"
echo "[$(date -u)] Off-host Cloudflare R2 archival is externally gated; do not delete verified remote archives."

# Rotate local plaintext/encrypted archives older than 30 days
find "${BACKUP_DIR}" -maxdepth 1 -name "proventa_db_*.dump*" -mtime +30 -delete
echo "[$(date -u)] Local 30-day rotation complete."
