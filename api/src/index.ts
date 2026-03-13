import { swaggerUI } from "@hono/swagger-ui";
import { OpenAPIHono } from "@hono/zod-openapi";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { disconnect, waitForConnection } from "./db";
import { env } from "./lib/env";
import { logger } from "./lib/logger";
import type { AppEnv } from "./lib/types";
import { auth } from "./middleware/auth";
import { errorHandler } from "./middleware/error-handler";
import { rateLimit } from "./middleware/rate-limit";
import { requestId } from "./middleware/request-id";
import exampleRoutes from "./routes/example";
import healthRoutes from "./routes/health";
import metadataRoutes from "./routes/metadata";

const app = new OpenAPIHono<AppEnv>({
  defaultHook: (result, c) => {
    if (!result.success) {
      return c.json(
        {
          error: "Validation Error",
          message: "Request validation failed",
          details: result.error.flatten(),
          requestId: c.get("requestId"),
        },
        422,
      );
    }
  },
});

// --- Middleware ---
app.use("*", requestId);
app.use("*", async (c, next) => {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;
  logger.info(`${c.req.method} ${c.req.path} ${c.res.status} ${ms}ms`, {
    requestId: c.get("requestId"),
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    duration: ms,
  });
});
app.use("*", secureHeaders());
app.use(
  "*",
  cors({
    origin: env.CORS_ORIGIN ? env.CORS_ORIGIN.split(",").map((o) => o.trim()) : [],
  }),
);
app.use("*", rateLimit);
app.use("*", auth);

// --- Error handler ---
app.onError(errorHandler);

// --- Routes ---
app.route("/", healthRoutes);
app.route("/", exampleRoutes);
app.route("/", metadataRoutes);

// --- OpenAPI docs ---
app.doc("/doc", {
  openapi: "3.1.0",
  info: {
    title: "DB Service API",
    version: "0.0.1",
  },
});

app.get("/docs", swaggerUI({ url: "/doc" }));

// --- Server ---
await waitForConnection();

const server = Bun.serve({
  fetch: app.fetch,
  port: env.API_PORT,
});

logger.info(`API server started on port ${env.API_PORT}`);

// --- Graceful shutdown ---
async function shutdown() {
  logger.info("Shutting down...");
  server.stop();
  await disconnect();
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
