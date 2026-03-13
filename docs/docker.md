# Docker и деплой

## Режимы работы

### Development

```bash
bun run dev
```

Что происходит:

1. Поднимается PostgreSQL в Docker (`docker-compose.yml`)
2. Ожидается healthcheck БД
3. Применяются миграции
4. API запускается на хосте с hot reload (`bun --watch`)

`docker-compose.yml` содержит **только** сервис `db`. API работает на хосте для быстрой итерации.

### Production

```bash
bun run deploy
```

Поднимает полный стек из `docker-compose.prod.yml`:

- **db** — PostgreSQL 16, без внешних портов, только внутренняя сеть
- **api** — собранный образ, порт `127.0.0.1:3000` (только localhost)
- **backup-cron** — автоматические бэкапы по расписанию

## API Dockerfile

`api/Dockerfile` — multi-stage сборка:

```
Stage 1 (install): bun install --frozen-lockfile --production
Stage 2 (release): копирует node_modules + src + drizzle миграции
```

- Базовый образ: `oven/bun:1-alpine`
- Запуск от пользователя `bun` (не root)
- Порт: 3000

## docker-compose.prod.yml

### Сервис `db`

- Образ: `postgres:16-alpine`
- Без проброса портов наружу
- Healthcheck: `pg_isready` каждые 10с
- Volume: `postgres_data` (именованный)
- Restart: `unless-stopped`

### Сервис `api`

- Build: `./api`
- Порт: `127.0.0.1:${API_PORT:-3000}:3000`
- Healthcheck: `wget --spider http://localhost:3000/health` каждые 30с
- Зависит от `db` (ждёт healthy)
- Restart: `unless-stopped`
- `NODE_ENV=production`

### Сервис `backup-cron`

- Build: `./backup`
- Подключает volume `./backups` для локальных бэкапов
- Зависит от `db`
- Restart: `unless-stopped`

## Деплой

### Базовый

```bash
bun run deploy
```

Проверяет `.env`, пересобирает и запускает контейнеры, ждёт healthcheck, применяет миграции.

### С полным сбросом

```bash
bun run deploy -- --fresh
```

- Создаёт бэкап (если БД запущена)
- Запрашивает подтверждение
- Удаляет volumes (все данные)
- Собирает и запускает заново

### С импортом данных

```bash
bun run deploy -- --data ./data/initial.xlsx
```

После деплоя и миграций запускает `scripts/import.ts` с указанным файлом.

### Без подтверждения (CI/CD)

```bash
bun run deploy -- --fresh --no-confirm
```

### Комбинация

```bash
bun run deploy -- --fresh --data ./data/initial.xlsx --no-confirm
```

## Полезные команды

```bash
# Логи всех prod-контейнеров
bun run logs

# Логи конкретного сервиса
docker compose -f docker-compose.prod.yml logs -f api

# Статус контейнеров
docker compose -f docker-compose.prod.yml ps

# Перезапуск API без пересборки
docker compose -f docker-compose.prod.yml restart api

# Пересборка только API
docker compose -f docker-compose.prod.yml up -d --build api
```
