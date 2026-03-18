#!/bin/bash
set -euo pipefail

SCHEDULE="${BACKUP_CRON:-0 2 * * *}"

# Pass env vars to cron via inline wrapper (avoids writing secrets to disk)
CRON_ENV=$(env | grep -E '^(POSTGRES_|BACKUP_|S3_|AWS_)' | sed 's/"/\\"/g' | sed "s/\(.*\)=\(.*\)/export \1=\"\2\"/" | tr '\n' '; ')

echo "${SCHEDULE} ${CRON_ENV} /backup/backup.sh >> /var/log/backup.log 2>&1" > /etc/crontabs/root
chmod 600 /etc/crontabs/root

echo "[cron] Backup scheduled: ${SCHEDULE}"
echo "[cron] Storage: ${BACKUP_STORAGE:-local}"
echo "[cron] Retention: ${BACKUP_RETENTION_DAYS:-7} days"

crond -f -d 8
