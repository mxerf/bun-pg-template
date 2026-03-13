# База данных и миграции

## Подключение

Подключение к PostgreSQL через [postgres-js](https://github.com/porsager/postgres) + [Drizzle ORM](https://orm.drizzle.team).

Файл: `api/src/db/index.ts`

- Пул: до 10 соединений, idle timeout 20с
- При старте API — retry подключения (3 попытки, интервал 2с)
- При остановке — graceful disconnect через `sql.end()`

Экспорты:

- `db` — Drizzle instance для запросов
- `sql` — raw postgres-js client (для healthcheck, raw queries)
- `waitForConnection()` — ожидание подключения с retry
- `disconnect()` — закрытие соединений

## Схема

Файл: `api/src/db/schema.ts`

Пример таблицы `items`:

```typescript
import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const items = pgTable("items", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});
```

### Добавление новой таблицы

1. Добавьте определение в `schema.ts`:

```typescript
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
```

2. Сгенерируйте миграцию:

```bash
bun run generate
```

3. Примените:

```bash
bun run migrate
```

## Миграции

Миграции управляются через [Drizzle Kit](https://orm.drizzle.team/kit-docs/overview).

Конфиг: `api/drizzle.config.ts` — загружает `DATABASE_URL` из `../.env` через dotenv.

Сгенерированные файлы миграций хранятся в `api/drizzle/` и **коммитятся в git**.

### Команды

```bash
# Сгенерировать миграцию из изменений схемы
bun run generate

# Применить все непримененные миграции
bun run migrate

# Открыть визуальный UI для просмотра и редактирования данных
bun run studio
```

### Workflow

1. Измените `api/src/db/schema.ts`
2. `bun run generate` — создаст SQL-файл миграции
3. Проверьте сгенерированный SQL в `api/drizzle/`
4. `bun run migrate` — применит к БД
5. Закоммитьте миграцию вместе с изменениями схемы

## Запросы

Примеры использования Drizzle ORM в роутах:

```typescript
import { db } from "../db";
import { items } from "../db/schema";
import { eq, count } from "drizzle-orm";

// Select all
const allItems = await db.select().from(items);

// Select by ID
const [item] = await db.select().from(items).where(eq(items.id, 1));

// Insert
const [newItem] = await db.insert(items).values({ name: "New" }).returning();

// Update
const [updated] = await db
  .update(items)
  .set({ name: "Updated" })
  .where(eq(items.id, 1))
  .returning();

// Delete
await db.delete(items).where(eq(items.id, 1));

// Count
const [{ total }] = await db.select({ total: count() }).from(items);
```
