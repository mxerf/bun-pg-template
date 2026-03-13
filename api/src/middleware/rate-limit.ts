import { createMiddleware } from "hono/factory";
import { env } from "../lib/env";

const store = new Map<string, { count: number; resetAt: number }>();

// Cleanup expired entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of store) {
    if (now > value.resetAt) store.delete(key);
  }
}, 60_000);

export const rateLimit = createMiddleware(async (c, next) => {
  const forwarded = c.req.header("x-forwarded-for");
  const key = forwarded
    ? forwarded.split(",")[0].trim()
    : c.req.header("x-real-ip") || "unknown";

  const now = Date.now();
  const windowMs = env.RATE_LIMIT_WINDOW * 1000;
  const entry = store.get(key);

  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    c.header("X-RateLimit-Limit", String(env.RATE_LIMIT_MAX));
    c.header("X-RateLimit-Remaining", String(env.RATE_LIMIT_MAX - 1));
    return next();
  }

  entry.count++;

  const remaining = Math.max(0, env.RATE_LIMIT_MAX - entry.count);
  c.header("X-RateLimit-Limit", String(env.RATE_LIMIT_MAX));
  c.header("X-RateLimit-Remaining", String(remaining));
  c.header(
    "X-RateLimit-Reset",
    String(Math.ceil(entry.resetAt / 1000)),
  );

  if (entry.count >= env.RATE_LIMIT_MAX) {
    return c.json(
      {
        error: "Too Many Requests",
        message: "Rate limit exceeded",
        requestId: c.get("requestId"),
      },
      429,
    );
  }

  return next();
});
