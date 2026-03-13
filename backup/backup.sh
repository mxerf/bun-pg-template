#!/bin/bash
set -euo pipefail

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
FILENAME="${POSTGRES_DB}_${TIMESTAMP}.sql.gz"
TMPFILE="/tmp/${FILENAME}"

echo "[backup] Starting backup of ${POSTGRES_DB}..."

PGPASSWORD="${POSTGRES_PASSWORD}" pg_dump \
  -h "${POSTGRES_HOST:-db}" \
  -U "${POSTGRES_USER}" \
  -d "${POSTGRES_DB}" \
  --no-owner --no-acl \
  | gzip > "${TMPFILE}"

echo "[backup] Dump created: ${FILENAME} ($(du -h "${TMPFILE}" | cut -f1))"

STORAGE="${BACKUP_STORAGE:-local}"

if [ "$STORAGE" = "s3" ]; then
  source /backup/storage/s3.sh
  s3_upload "${TMPFILE}" "${FILENAME}"
  s3_rotate
else
  source /backup/storage/local.sh
  local_save "${TMPFILE}" "${FILENAME}"
  local_rotate
fi

rm -f "${TMPFILE}"
echo "[backup] Done."
