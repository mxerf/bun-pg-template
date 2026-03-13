# Скрипты

## Обзор

Скрипты делятся на два типа:

- **TypeScript** (`scripts/*.ts`) — кроссплатформенные, запускаются через Bun
- **Bash** (`scripts/*.sh`) — для оркестрации Docker и shell-операций

Все скрипты вызываются через `bun run <name>` из корня проекта.

## scripts/init.ts

**Инициализация проекта.** Запуск: `bun run init`

Что делает:

1. Проверяет, нет ли уже `.env` (не перезаписывает)
2. Копирует `.env.example` → `.env`
3. Генерирует криптостойкие значения:
   - `POSTGRES_PASSWORD` — 64-символьный hex
   - `API_KEY` — 64-символьный hex
4. Собирает `DATABASE_URL` из компонентов (user, password, host, port, db)
5. Запускает `bun install` в корне и `api/`

Пароли генерируются через `crypto.getRandomValues()` — безопасные и без спецсимволов (hex), что исключает проблемы с URL-кодированием в `DATABASE_URL`.

## scripts/dev.sh

**Запуск dev-окружения.** Запуск: `bun run dev`

Что делает:

1. Проверяет наличие `.env`
2. `docker compose up -d db` — поднимает PostgreSQL
3. Ждёт healthcheck БД
4. `drizzle-kit migrate` — применяет миграции
5. `bun --watch src/index.ts` — запускает API с hot reload

API работает на хосте (не в Docker) для быстрой итерации. БД — в Docker.

## scripts/deploy.sh

**Деплой в production.** Запуск: `bun run deploy [-- --flags]`

### Флаги

| Флаг            | Описание                                            |
| --------------- | --------------------------------------------------- |
| `--fresh`       | Полный сброс: бэкап → удаление volumes → пересборка |
| `--data <file>` | Импорт данных после деплоя                          |
| `--no-confirm`  | Без интерактивного подтверждения (для CI/CD)        |

### Процесс

1. Проверяет `.env` (наличие + пароль не `changeme`)
2. При `--fresh`:
   - Авто-бэкап если БД запущена
   - Подтверждение (если нет `--no-confirm`)
   - `docker compose down -v`
3. Иначе: `docker compose down`
4. `docker compose up -d --build`
5. Ожидание healthcheck API (таймаут 60с)
6. Применение миграций
7. При `--data`: запуск `import.ts`
8. Вывод статуса и URL

### Примеры

```bash
# Обычный деплой
bun run deploy

# Полный сброс с импортом данных
bun run deploy -- --fresh --data ./data/initial.xlsx

# Для CI/CD
bun run deploy -- --fresh --no-confirm
```

## scripts/import.ts

**Импорт данных из Excel.** Запуск: `bun run import <file>`

Шаблон для импорта из `.xlsx` файлов. Читает первый лист, парсит строки в JSON. Необходимо отредактировать под конкретную модель данных.

```bash
bun run import data/items.xlsx
```

Пример кастомизации (раскомментировать и адаптировать в `scripts/import.ts`):

```typescript
import { db } from "../api/src/db";
import { items } from "../api/src/db/schema";

for (const row of rows) {
  await db.insert(items).values({
    name: String(row["Name"]),
  });
}
```

## Inline-скрипты в package.json

Простые команды живут прямо в `package.json`:

| Скрипт     | Команда                                                  |
| ---------- | -------------------------------------------------------- |
| `migrate`  | `cd api && bun run drizzle-kit migrate`                  |
| `generate` | `cd api && bun run drizzle-kit generate`                 |
| `studio`   | `cd api && bun run drizzle-kit studio`                   |
| `logs`     | `docker compose -f docker-compose.prod.yml logs -f`      |
| `backup`   | `docker compose ... exec backup-cron /backup/backup.sh`  |
| `restore`  | `docker compose ... exec backup-cron /backup/restore.sh` |
