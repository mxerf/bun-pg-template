# bun-pg-template

Шаблон для быстрого развёртывания PostgreSQL-микросервиса с REST API.

**Стек:** Bun + Hono + Drizzle ORM + PostgreSQL + Docker

## Возможности

- REST API с автогенерацией OpenAPI-документации (Swagger UI)
- Аутентификация по API-ключу
- Rate limiting, CORS, security headers
- Миграции через Drizzle Kit
- Structured logging с request ID
- Graceful shutdown
- Автоматические бэкапы (local / S3) по cron
- Импорт данных из Excel
- Docker Compose для dev и prod

## Быстрый старт

```bash
# 1. Создать проект из шаблона
bun create mxerf/bun-pg-template <project-name>
cd <project-name>
bun run init

# или через GitHub
git clone https://github.com/mxerf/bun-pg-template <project-name>
cd <project-name>
bun run init

# 2. Запустить в dev-режиме (БД в Docker, API на хосте с hot reload)
bun run dev

# 3. Проверить
curl http://localhost:3000/health
open http://localhost:3000/docs
```

## Команды

| Команда            | Описание                                                        |
| ------------------ | --------------------------------------------------------------- |
| `bun run init`     | Генерация `.env` с безопасными паролями, установка зависимостей |
| `bun run dev`      | Запуск БД + API с hot reload                                    |
| `bun run deploy`   | Деплой в продакшн (`--fresh`, `--data`, `--no-confirm`)         |
| `bun run generate` | Генерация миграции из изменений схемы                           |
| `bun run migrate`  | Применение миграций                                             |
| `bun run studio`   | Открыть Drizzle Studio (визуальный UI для БД)                   |
| `bun run import`   | Импорт данных из Excel                                          |
| `bun run logs`     | Логи prod-контейнеров                                           |
| `bun run backup`   | Ручной бэкап БД                                                 |
| `bun run restore`  | Восстановление БД из бэкапа                                     |

## Документация

- [Конфигурация (ENV)](docs/configuration.md)
- [API и роуты](docs/api.md)
- [База данных и миграции](docs/database.md)
- [Docker и деплой](docs/docker.md)
- [Бэкапы и восстановление](docs/backups.md)
- [Скрипты](docs/scripts.md)

## Структура проекта

```
├── api/                    # API-сервис
│   ├── src/
│   │   ├── index.ts        # Entrypoint: Hono + middleware + shutdown
│   │   ├── db/             # Схема и подключение к БД
│   │   ├── routes/         # Роуты (health, example CRUD)
│   │   ├── middleware/     # Auth, rate-limit, error-handler, request-id
│   │   └── lib/            # Env-валидация, logger, pagination
│   ├── drizzle/            # Сгенерированные миграции
│   ├── drizzle.config.ts   # Конфиг Drizzle Kit
│   └── Dockerfile
├── backup/                 # Бэкапы: скрипты + Dockerfile
│   ├── storage/            # Бэкенды хранения (local, s3)
│   └── Dockerfile
├── scripts/                # CLI-скрипты (init, dev, deploy, import)
├── data/                   # Файлы для импорта (xlsx/csv)
├── docker-compose.yml      # Dev: только PostgreSQL
└── docker-compose.prod.yml # Prod: db + api + backup-cron
```

## Как адаптировать под свой проект

1. Отредактируйте `api/src/db/schema.ts` — добавьте свои таблицы
2. Создайте роуты в `api/src/routes/` по образцу `example.ts`
3. Подключите новые роуты в `api/src/index.ts`
4. Сгенерируйте и примените миграции: `bun run generate && bun run migrate`
5. При необходимости настройте `scripts/import.ts` для импорта данных
