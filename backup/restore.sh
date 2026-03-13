#!/bin/bash
set -euo pipefail

SOURCE="${1:-}"

if [ -z "$SOURCE" ]; then
  echo "Usage: restore.sh <path-to-backup.sql.gz | s3://bucket/key>"
  exit 1
fi

echo "WARNING: This will overwrite the database '${POSTGRES_DB}'."
echo "Source: ${SOURCE}"

if [ "${NO_CONFIRM:-}" != "true" ]; then
  if [ -t 0 ]; then
    read -p "Continue? [y/N] " confirm
    if [ "$confirm" != "y" ] && [ "$confirm" != "Y" ]; then
      echo "Aborted."
      exit 0
    fi
  else
    echo "Non-interactive mode detected. Use NO_CONFIRM=true to skip confirmation."
    exit 1
  fi
fi

TMPFILE="/tmp/restore_$(date +%s).sql.gz"

if [[ "$SOURCE" == s3://* ]]; then
  echo "[restore] Downloading from S3..."
  aws s3 cp "$SOURCE" "$TMPFILE" \
    --endpoint-url "${S3_ENDPOINT:-}" \
    --region "${S3_REGION:-us-east-1}" \
    2>/dev/null || aws s3 cp "$SOURCE" "$TMPFILE" --region "${S3_REGION:-us-east-1}"
else
  cp "$SOURCE" "$TMPFILE"
fi

echo "[restore] Restoring database..."
gunzip -c "$TMPFILE" | PGPASSWORD="${POSTGRES_PASSWORD}" psql \
  -h "${POSTGRES_HOST:-db}" \
  -U "${POSTGRES_USER}" \
  -d "${POSTGRES_DB}" \
  --quiet

rm -f "$TMPFILE"
echo "[restore] Done."
