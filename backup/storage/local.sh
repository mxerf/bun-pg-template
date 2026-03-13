#!/bin/bash

BACKUP_DIR="/backups"

local_save() {
  local tmpfile="$1"
  local filename="$2"

  mkdir -p "${BACKUP_DIR}"
  cp "${tmpfile}" "${BACKUP_DIR}/${filename}"
  echo "[local] Saved to ${BACKUP_DIR}/${filename}"
}

local_rotate() {
  local days="${BACKUP_RETENTION_DAYS:-7}"

  local deleted
  deleted=$(find "${BACKUP_DIR}" -name "*.sql.gz" -mtime +"${days}" -print -delete | wc -l)

  if [ "$deleted" -gt 0 ]; then
    echo "[local] Rotated ${deleted} backup(s) older than ${days} days"
  fi
}
