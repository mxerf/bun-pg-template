import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { count, eq } from "drizzle-orm";
import { db } from "../db";
import { items } from "../db/schema";
import { paginatedResponse, paginationQuery, parsePagination } from "../lib/pagination";
import type { AppEnv } from "../lib/types";

const app = new OpenAPIHono<AppEnv>();

// --- Schemas ---

const ItemSchema = z.object({
  id: z.number(),
  name: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const CreateItemSchema = z.object({
  name: z.string().min(1).max(255),
});

const UpdateItemSchema = z.object({
  name: z.string().min(1).max(255),
});

const IdParam = z.object({
  id: z.coerce.number().int().positive(),
});

const ErrorSchema = z.object({
  error: z.string(),
  message: z.string(),
  requestId: z.string().optional(),
});

// --- Routes ---

const listItems = createRoute({
  method: "get",
  path: "/items",
  tags: ["Items"],
  request: {
    query: paginationQuery,
  },
  responses: {
    200: {
      description: "List of items",
      content: {
        "application/json": {
          schema: z.object({
            data: z.array(ItemSchema),
            meta: z.object({
              total: z.number(),
              page: z.number(),
              perPage: z.number(),
              pageCount: z.number(),
            }),
          }),
        },
      },
    },
  },
});

const getItem = createRoute({
  method: "get",
  path: "/items/{id}",
  tags: ["Items"],
  request: {
    params: IdParam,
  },
  responses: {
    200: {
      description: "Item by ID",
      content: { "application/json": { schema: ItemSchema } },
    },
    404: {
      description: "Item not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const createItem = createRoute({
  method: "post",
  path: "/items",
  tags: ["Items"],
  request: {
    body: {
      content: { "application/json": { schema: CreateItemSchema } },
      required: true,
    },
  },
  responses: {
    201: {
      description: "Item created",
      content: { "application/json": { schema: ItemSchema } },
    },
  },
});

const updateItem = createRoute({
  method: "put",
  path: "/items/{id}",
  tags: ["Items"],
  request: {
    params: IdParam,
    body: {
      content: { "application/json": { schema: UpdateItemSchema } },
      required: true,
    },
  },
  responses: {
    200: {
      description: "Item updated",
      content: { "application/json": { schema: ItemSchema } },
    },
    404: {
      description: "Item not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const deleteItem = createRoute({
  method: "delete",
  path: "/items/{id}",
  tags: ["Items"],
  request: {
    params: IdParam,
  },
  responses: {
    200: {
      description: "Item deleted",
      content: {
        "application/json": {
          schema: z.object({ message: z.string() }),
        },
      },
    },
    404: {
      description: "Item not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

// --- Handlers ---

app.openapi(listItems, async (c) => {
  const query = c.req.valid("query");
  const { limit, offset } = parsePagination(query);

  const [data, [{ total }]] = await Promise.all([
    db.select().from(items).limit(limit).offset(offset).orderBy(items.id),
    db.select({ total: count() }).from(items),
  ]);

  return c.json(paginatedResponse(data, total, query), 200);
});

app.openapi(getItem, async (c) => {
  const { id } = c.req.valid("param");
  const [item] = await db.select().from(items).where(eq(items.id, id));

  if (!item) {
    return c.json(
      { error: "Not Found", message: "Item not found", requestId: c.get("requestId") },
      404,
    );
  }

  return c.json(item, 200);
});

app.openapi(createItem, async (c) => {
  const body = c.req.valid("json");
  const [item] = await db.insert(items).values(body).returning();
  return c.json(item, 201);
});

app.openapi(updateItem, async (c) => {
  const { id } = c.req.valid("param");
  const body = c.req.valid("json");

  const [item] = await db
    .update(items)
    .set({ ...body, updatedAt: new Date() })
    .where(eq(items.id, id))
    .returning();

  if (!item) {
    return c.json(
      { error: "Not Found", message: "Item not found", requestId: c.get("requestId") },
      404,
    );
  }

  return c.json(item, 200);
});

app.openapi(deleteItem, async (c) => {
  const { id } = c.req.valid("param");
  const [item] = await db.delete(items).where(eq(items.id, id)).returning();

  if (!item) {
    return c.json(
      { error: "Not Found", message: "Item not found", requestId: c.get("requestId") },
      404,
    );
  }

  return c.json({ message: "Item deleted" }, 200);
});

export default app;
