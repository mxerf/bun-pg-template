# Бэкапы и восстановление

## Обзор

Система бэкапов работает внутри контейнера `backup-cron` (production compose). Поддерживает два бэкенда хранения: локальная ФС и S3-совместимое хранилище.

## Настройка

В `.env`:

```bash
BACKUP_CRON="0 2 * * *"      # Расписание (по умолчанию 2:00 ночи)
BACKUP_RETENTION_DAYS=7       # Хранить N дней
BACKUP_STORAGE=local          # "local" или "s3"
```

### Для S3

```bash
BACKUP_STORAGE=s3
S3_BUCKET=my-backups
S3_ACCESS_KEY=AKIA...
S3_SECRET_KEY=...
S3_REGION=us-east-1
S3_PREFIX=backups/

# Для S3-совместимых (MinIO, Yandex Object Storage, Selectel):
S3_ENDPOINT=https://storage.yandexcloud.net
```

## Как работает

### Автоматические бэкапы

Контейнер `backup-cron`:

1. При старте регистрирует cron-задачу с расписанием из `BACKUP_CRON`
2. По расписанию запускает `backup.sh`
3. `backup.sh` выполняет `pg_dump` → gzip
4. Отправляет файл в выбранный storage backend
5. Удаляет бэкапы старше `BACKUP_RETENTION_DAYS`

Формат файла: `{POSTGRES_DB}_{YYYYMMDD_HHMMSS}.sql.gz`

### Local storage

Бэкапы сохраняются в `/backups/` внутри контейнера (volume `./backups` на хосте).

### S3 storage

Бэкапы загружаются в `s3://{S3_BUCKET}/{S3_PREFIX}{filename}`. Ротация — удаление файлов старше retention периода через `aws s3 ls` + `aws s3 rm`.

## Ручной бэкап

```bash
bun run backup
```

Запускает `backup.sh` внутри контейнера `backup-cron`. Работает только при запущенном prod compose.

## Восстановление

### Из локального файла

```bash
bun run restore

# Внутри контейнера:
/backup/restore.sh /backups/app_db_20240101_020000.sql.gz
```

### Из S3

```bash
# Внутри контейнера backup-cron:
docker compose -f docker-compose.prod.yml exec backup-cron \
  /backup/restore.sh s3://my-backups/backups/app_db_20240101_020000.sql.gz
```

Скрипт:

1. Скачивает файл (если S3)
2. Предупреждает о перезаписи БД
3. Ждёт подтверждения (можно пропустить через `NO_CONFIRM=true`)
4. Распаковывает и восстанавливает через `psql`

## Структура файлов

```
backup/
├── Dockerfile           # postgres:16-alpine + aws-cli
├── backup.sh            # Основной скрипт бэкапа
├── restore.sh           # Восстановление из файла или S3
├── cron-entrypoint.sh   # Настройка crontab + запуск crond
└── storage/
    ├── local.sh         # Сохранение на ФС + ротация
    └── s3.sh            # Загрузка в S3 + ротация
```
