# API и роуты

## Обзор

API построен на [Hono](https://hono.dev) с использованием [`@hono/zod-openapi`](https://github.com/honojs/middleware/tree/main/packages/zod-openapi) для типизированных роутов и автогенерации OpenAPI-спецификации.

**Swagger UI:** `http://localhost:3000/docs`
**OpenAPI JSON:** `http://localhost:3000/doc`

## OpenAPI-документация

Документация API **генерируется автоматически** из Zod-схем, описанных в роутах. Никаких отдельных файлов или ручного описания не нужно.

Как это работает:

1. Каждый роут описывается через `createRoute()` — метод, путь, параметры, request body и response body задаются Zod-схемами
2. `@hono/zod-openapi` на основе этих схем формирует полную OpenAPI 3.1 спецификацию
3. Спецификация доступна как JSON по адресу `/doc`
4. Swagger UI на `/docs` рендерит эту спеку в интерактивный интерфейс

При добавлении нового роута через `createRoute()` + `app.openapi()` он **автоматически** появляется в Swagger UI — без дополнительных действий. Поле `tags` группирует эндпоинты в UI.

```typescript
// Этот код одновременно:
// - задаёт типизацию request/response в TypeScript
// - генерирует OpenAPI-описание эндпоинта
// - валидирует входящие данные через Zod
const route = createRoute({
  method: "post",
  path: "/items",
  tags: ["Items"], // группировка в Swagger UI
  request: {
    body: {
      content: {
        "application/json": {
          schema: z.object({ name: z.string().min(1) }), // → request body schema
        },
      },
    },
  },
  responses: {
    201: {
      description: "Created",
      content: {
        "application/json": {
          schema: z.object({ id: z.number(), name: z.string() }), // → response schema
        },
      },
    },
  },
});
```

## Аутентификация

Все эндпоинты кроме `/health`, `/docs` и `/doc` требуют API-ключ. Передать можно двумя способами:

```bash
# Заголовок X-API-Key
curl -H "X-API-Key: <ваш-ключ>" http://localhost:3000/items

# Заголовок Authorization
curl -H "Authorization: Bearer <ваш-ключ>" http://localhost:3000/items
```

Без ключа — ответ `401 Unauthorized`.

## Middleware

Запрос проходит через цепочку middleware в таком порядке:

1. **Request ID** — генерирует UUID или берёт из заголовка `X-Request-Id`. Пробрасывает в ответ и логи.
2. **Logger** — логирует метод, путь, статус и время ответа. JSON в production, pretty в development.
3. **Secure Headers** — добавляет security-заголовки (X-Content-Type-Options, X-Frame-Options и др.).
4. **CORS** — ограничивает origins по списку из `CORS_ORIGIN`.
5. **Rate Limit** — ограничивает запросы по IP. Заголовки ответа: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`. При превышении — `429 Too Many Requests`.
6. **Auth** — проверяет API-ключ (пропускает публичные пути).
7. **Error Handler** — единый формат ошибок.

## Формат ответов

### Успех — единичный ресурс

```json
{
  "id": 1,
  "name": "Item",
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

### Успех — список с пагинацией

```json
{
  "data": [{ "id": 1, "name": "Item", ... }],
  "meta": {
    "total": 42,
    "page": 1,
    "perPage": 20,
    "pageCount": 3
  }
}
```

Параметры пагинации: `?page=1&perPage=20` (макс. `perPage` = 100).

### Ошибка

```json
{
  "error": "Not Found",
  "message": "Item not found",
  "requestId": "550e8400-e29b-41d4-a716-446655440000"
}
```

### Ошибка валидации (422)

```json
{
  "error": "Validation Error",
  "message": "Request validation failed",
  "details": { "fieldErrors": { "name": ["Required"] } },
  "requestId": "..."
}
```

## Встроенные эндпоинты

### `GET /health`

Без аутентификации. Возвращает статус сервиса и БД.

- `200` — всё работает
- `503` — БД недоступна

```json
{
  "status": "ok",
  "db": "connected",
  "uptime": 3600.5,
  "version": "0.0.1"
}
```

### CRUD `/items` (пример)

| Метод    | Путь         | Описание                       |
| -------- | ------------ | ------------------------------ |
| `GET`    | `/items`     | Список с пагинацией            |
| `GET`    | `/items/:id` | Получить по ID                 |
| `POST`   | `/items`     | Создать (`{ "name": "..." }`)  |
| `PUT`    | `/items/:id` | Обновить (`{ "name": "..." }`) |
| `DELETE` | `/items/:id` | Удалить                        |

## Создание нового роута

1. Создайте файл в `api/src/routes/`:

```typescript
import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import { db } from "../db";

const app = new OpenAPIHono();

const myRoute = createRoute({
  method: "get",
  path: "/my-resource",
  tags: ["MyResource"],
  responses: {
    200: {
      description: "OK",
      content: {
        "application/json": {
          schema: z.object({ message: z.string() }),
        },
      },
    },
  },
});

app.openapi(myRoute, async (c) => {
  return c.json({ message: "Hello" }, 200);
});

export default app;
```

2. Подключите в `api/src/index.ts`:

```typescript
import myRoutes from "./routes/my-resource";
app.route("/", myRoutes);
```

Роут автоматически появится в Swagger UI.
