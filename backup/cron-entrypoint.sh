#!/bin/bash
set -euo pipefail

SCHEDULE="${BACKUP_CRON:-0 2 * * *}"

# Export env vars for cron context (root-only readable)
env | grep -E '^(POSTGRES_|BACKUP_|S3_|AWS_)' > /etc/backup-env
chmod 600 /etc/backup-env

echo "${SCHEDULE} . /etc/backup-env; /backup/backup.sh >> /var/log/backup.log 2>&1" > /etc/crontabs/root

echo "[cron] Backup scheduled: ${SCHEDULE}"
echo "[cron] Storage: ${BACKUP_STORAGE:-local}"
echo "[cron] Retention: ${BACKUP_RETENTION_DAYS:-7} days"

crond -f -d 8
