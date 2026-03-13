import { timingSafeEqual } from "node:crypto";
import { createMiddleware } from "hono/factory";
import { env } from "../lib/env";

const PUBLIC_PATHS = ["/health", "/docs", "/doc"];

function safeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export const auth = createMiddleware(async (c, next) => {
  const path = c.req.path;

  if (PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) {
    return next();
  }

  const apiKey =
    c.req.header("x-api-key") || c.req.header("authorization")?.replace(/^Bearer\s+/i, "");

  if (!apiKey || !safeCompare(apiKey, env.API_KEY)) {
    return c.json(
      {
        error: "Unauthorized",
        message: "Invalid or missing API key",
        requestId: c.get("requestId"),
      },
      401,
    );
  }

  await next();
});
