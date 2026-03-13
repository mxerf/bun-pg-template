import type { Context } from "hono";
import { env } from "../lib/env";
import { logger } from "../lib/logger";

export function errorHandler(err: Error, c: Context) {
  const requestId = c.get("requestId") as string | undefined;

  logger.error(err.message, {
    requestId,
    stack: err.stack,
    path: c.req.path,
    method: c.req.method,
  });

  // Drizzle "not found" style errors
  if (err.message.includes("No result")) {
    return c.json(
      { error: "Not Found", message: "Resource not found", requestId },
      404,
    );
  }

  // Postgres unique constraint
  if (err.message.includes("unique constraint")) {
    return c.json(
      { error: "Conflict", message: "Resource already exists", requestId },
      409,
    );
  }

  const status = 500;
  const body: Record<string, unknown> = {
    error: "Internal Server Error",
    message:
      env.NODE_ENV === "production" ? "An unexpected error occurred" : err.message,
    requestId,
  };

  if (env.NODE_ENV !== "production") {
    body.stack = err.stack;
  }

  return c.json(body, status);
}
