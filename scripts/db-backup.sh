#!/usr/bin/env bash
# ==============================================================================
# PROVENTA — Hardened Native PostgreSQL Backup Script (Phase 1 Hardened)
#
# - Restrictive `umask 077` before creating any backup artifact.
# - Checks required binaries (incl. `flock`) BEFORE generating timestamps/files.
# - Exclusive `flock` lock on ${BACKUP_DIR}/.proventa-backup.lock prevents
#   concurrent backup collisions (fails closed if `flock` is unavailable or held).
# - Unique per-run archive base (UTC timestamp + PID) prevents cross-run path
#   collisions; trap cleanup deletes only this run's incomplete artifacts and
#   prints the cleanup message ONLY when files were actually removed.
# - Requires unpooled direct PostgreSQL endpoint (refuses Neon -pooler hosts).
# - Requires PGHOST, PGDATABASE, PGUSER, and PGPASSFILE (0600/0400).
# - Never accepts or passes DIRECT_URL on CLI process arguments.
# - Generates custom-format compressed pg_dump (-Fc -Z 9) + SHA-256 + TOC list.
# - Supports multi-recipient `age -R` (PROVENTA_BACKUP_AGE_RECIPIENTS_FILE) or
#   backward-compatible single-recipient `age -r` (PROVENTA_BACKUP_AGE_PUBKEY).
# - Rejects private keys inside recipients files; NEVER falsely claims
#   encryption when no encryption key/recipients file is configured.
# - Zero AWS. Off-host Cloudflare R2 archival is NOT yet wired.
# ==============================================================================

set -euo pipefail
umask 077

BACKUP_DIR="${PROVENTA_BACKUP_DIR:-/var/backups/proventa}"
LOCK_FILE=""
LOCK_HELD=0
ARTIFACTS_ARMED=0
BACKUP_FILE=""
CHECKSUM_FILE=""
TOC_FILE=""
ENC_FILE=""
ENC_CHECKSUM_FILE=""
COMPLETED=0

cleanup_partial() {
  local rc=$?
  if [ "${COMPLETED}" -ne 1 ] && [ "${rc}" -ne 0 ] && [ "${ARTIFACTS_ARMED}" -eq 1 ]; then
    local removed=0
    local f
    for f in \
      "${BACKUP_FILE}" \
      "${CHECKSUM_FILE}" \
      "${TOC_FILE}" \
      "${ENC_FILE}" \
      "${ENC_CHECKSUM_FILE}"; do
      if [ -n "${f}" ] && [ -e "${f}" ]; then
        rm -f -- "${f}"
        removed=$((removed + 1))
      fi
    done
    if [ "${removed}" -gt 0 ]; then
      echo "FAIL-CLOSED: Removed ${removed} incomplete backup artifact(s) for this failed run (exit=${rc})." >&2
    fi
  fi
  if [ "${LOCK_HELD}" -eq 1 ]; then
    exec 9>&- 2>/dev/null || true
    LOCK_HELD=0
  fi
}
trap cleanup_partial EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# 1. Verify required client tooling (incl. `flock`) BEFORE generating timestamps or artifacts
for bin in date flock pg_dump pg_restore sha256sum stat find; do
  if ! command -v "${bin}" >/dev/null 2>&1; then
    echo "FAIL-CLOSED: Required binary '${bin}' is not installed on PATH." >&2
    exit 2
  fi
done

USE_RECIPIENTS_FILE=0
USE_SINGLE_PUBKEY=0
if [ -n "${PROVENTA_BACKUP_AGE_RECIPIENTS_FILE:-}" ] && [ -n "${PROVENTA_BACKUP_AGE_PUBKEY:-}" ]; then
  echo "FAIL-CLOSED: Set either PROVENTA_BACKUP_AGE_RECIPIENTS_FILE or PROVENTA_BACKUP_AGE_PUBKEY, not both." >&2
  exit 2
fi
if [ -n "${PROVENTA_BACKUP_AGE_RECIPIENTS_FILE:-}" ]; then
  USE_RECIPIENTS_FILE=1
elif [ -n "${PROVENTA_BACKUP_AGE_PUBKEY:-}" ]; then
  USE_SINGLE_PUBKEY=1
fi

if [ "${USE_RECIPIENTS_FILE}" -eq 1 ] || [ "${USE_SINGLE_PUBKEY}" -eq 1 ]; then
  if ! command -v age >/dev/null 2>&1; then
    echo "FAIL-CLOSED: Encryption is configured, but 'age' binary is missing. Aborting before dump." >&2
    exit 2
  fi
fi

if [ "${USE_RECIPIENTS_FILE}" -eq 1 ]; then
  if [ ! -f "${PROVENTA_BACKUP_AGE_RECIPIENTS_FILE}" ]; then
    echo "FAIL-CLOSED: PROVENTA_BACKUP_AGE_RECIPIENTS_FILE '${PROVENTA_BACKUP_AGE_RECIPIENTS_FILE}' does not exist." >&2
    exit 2
  fi
  if grep -q "AGE-SECRET-KEY-" "${PROVENTA_BACKUP_AGE_RECIPIENTS_FILE}"; then
    echo "FAIL-CLOSED: Private key detected inside PROVENTA_BACKUP_AGE_RECIPIENTS_FILE. Only public age1 recipients are allowed." >&2
    exit 2
  fi
  RECIPIENT_COUNT=$(grep -cE '^[[:space:]]*age1[0-9a-z]+' "${PROVENTA_BACKUP_AGE_RECIPIENTS_FILE}" || true)
  if [ "${RECIPIENT_COUNT}" -lt 1 ]; then
    echo "FAIL-CLOSED: PROVENTA_BACKUP_AGE_RECIPIENTS_FILE contains zero valid age1 public recipients." >&2
    exit 2
  fi
fi

# 2. Enforce credential hygiene & unpooled connection metadata (zero URLs on argv)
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
  *-pooler*)
    echo "FAIL-CLOSED: Refusing pooled endpoint ('${TARGET_HOST}'). Use the unpooled direct host for pg_dump." >&2
    exit 2
    ;;
  *ep-gentle-butterfly-b3rhjylc*|*neon-aqua-coin*)
    if [ "${PROVENTA_ALLOW_PROD_BACKUP:-NO}" != "YES" ]; then
      echo "FAIL-CLOSED: Production host detected. Set PROVENTA_ALLOW_PROD_BACKUP=YES explicitly to proceed." >&2
      exit 2
    fi
    ;;
esac

# 3. Acquire exclusive per-directory backup lock (fail closed if another run holds it)
mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

LOCK_FILE="${BACKUP_DIR}/.proventa-backup.lock"
exec 9>"${LOCK_FILE}"
LOCK_HELD=1
if ! flock -n 9; then
  echo "FAIL-CLOSED: Another backup already holds lock '${LOCK_FILE}'. Concurrent execution blocked." >&2
  exit 2
fi

# 4. Generate unique per-run timestamp+PID artifact paths (never overwrite existing files)
TIMESTAMP=$(date -u +"%Y%m%d_%H%M%SZ")
ARCHIVE_BASE="proventa_db_${TIMESTAMP}_pid$$"
BACKUP_FILE="${BACKUP_DIR}/${ARCHIVE_BASE}.dump"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"
TOC_FILE="${BACKUP_FILE}.toc"
ENC_FILE="${BACKUP_FILE}.age"
ENC_CHECKSUM_FILE="${ENC_FILE}.sha256"

for existing in "${BACKUP_FILE}" "${CHECKSUM_FILE}" "${TOC_FILE}" "${ENC_FILE}" "${ENC_CHECKSUM_FILE}"; do
  if [ -e "${existing}" ]; then
    echo "FAIL-CLOSED: Refusing to overwrite pre-existing artifact '${existing}'." >&2
    exit 2
  fi
done

ARTIFACTS_ARMED=1
export PGPORT="${PGPORT:-5432}"
export PGSSLMODE="${PGSSLMODE:-require}"
START_MS=$(date +%s%3N 2>/dev/null || echo "0")

echo "[$(date -u)] Starting native PostgreSQL backup (custom format, host=${TARGET_HOST})..."

pg_dump \
  --format=custom \
  --compress=9 \
  --no-owner \
  --no-privileges \
  --file="${BACKUP_FILE}"

END_MS=$(date +%s%3N 2>/dev/null || echo "0")
DURATION_MS=0
if [ "${START_MS}" != "0" ] && [ "${END_MS}" != "0" ]; then
  DURATION_MS=$((END_MS - START_MS))
fi

# 4. Verify archive TOC readability & compute SHA-256
pg_restore --list "${BACKUP_FILE}" > "${TOC_FILE}"
sha256sum "${BACKUP_FILE}" > "${CHECKSUM_FILE}"
chmod 600 "${BACKUP_FILE}" "${CHECKSUM_FILE}" "${TOC_FILE}"

FINAL_ARCHIVE="${BACKUP_FILE}"
if [ "${USE_RECIPIENTS_FILE}" -eq 1 ]; then
  age -R "${PROVENTA_BACKUP_AGE_RECIPIENTS_FILE}" -o "${ENC_FILE}" "${BACKUP_FILE}"
  sha256sum "${ENC_FILE}" > "${ENC_CHECKSUM_FILE}"
  chmod 600 "${ENC_FILE}" "${ENC_CHECKSUM_FILE}"
  rm -f "${BACKUP_FILE}" "${CHECKSUM_FILE}"
  FINAL_ARCHIVE="${ENC_FILE}"
  echo "[$(date -u)] Archive encrypted with age multi-recipient (${RECIPIENT_COUNT} recipients) -> ${FINAL_ARCHIVE}"
elif [ "${USE_SINGLE_PUBKEY}" -eq 1 ]; then
  age -r "${PROVENTA_BACKUP_AGE_PUBKEY}" -o "${ENC_FILE}" "${BACKUP_FILE}"
  sha256sum "${ENC_FILE}" > "${ENC_CHECKSUM_FILE}"
  chmod 600 "${ENC_FILE}" "${ENC_CHECKSUM_FILE}"
  rm -f "${BACKUP_FILE}" "${CHECKSUM_FILE}"
  FINAL_ARCHIVE="${ENC_FILE}"
  echo "[$(date -u)] Archive encrypted with age single recipient -> ${FINAL_ARCHIVE}"
else
  echo "[$(date -u)] WARNING: UNENCRYPTED_LOCAL_ARCHIVE — set PROVENTA_BACKUP_AGE_RECIPIENTS_FILE (recommended) or PROVENTA_BACKUP_AGE_PUBKEY before off-host storage." >&2
fi

COMPLETED=1
echo "[$(date -u)] Backup complete (${DURATION_MS} ms): ${FINAL_ARCHIVE}"
echo "[$(date -u)] Off-host Cloudflare R2 archival is NOT yet wired (externally gated); do not delete verified remote archives."

# Local ephemeral rotation only (30 days). Tiered weekly/monthly retention requires off-host R2 lifecycle policy.
find "${BACKUP_DIR}" -maxdepth 1 -name "proventa_db_*.dump*" -mtime +30 -delete
echo "[$(date -u)] Local 30-day ephemeral rotation complete."
