import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { sql } from "../db";
import type { AppEnv } from "../lib/types";

const app = new OpenAPIHono<AppEnv>();

const healthRoute = createRoute({
  method: "get",
  path: "/health",
  tags: ["System"],
  responses: {
    200: {
      description: "Service is healthy",
      content: {
        "application/json": {
          schema: z.object({
            status: z.string(),
            db: z.string(),
            uptime: z.number(),
            version: z.string(),
          }),
        },
      },
    },
    503: {
      description: "Service is unhealthy",
      content: {
        "application/json": {
          schema: z.object({
            status: z.string(),
            db: z.string(),
            uptime: z.number(),
            version: z.string(),
          }),
        },
      },
    },
  },
});

app.openapi(healthRoute, async (c) => {
  const uptime = process.uptime();
  const version = process.env.npm_package_version || "0.0.1";

  try {
    await sql`SELECT 1`;
    return c.json(
      {
        status: "ok",
        db: "connected",
        uptime,
        version,
      },
      200,
    );
  } catch {
    return c.json(
      {
        status: "error",
        db: "disconnected",
        uptime,
        version,
      },
      503,
    );
  }
});

export default app;
