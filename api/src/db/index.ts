import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../lib/env";
import { logger } from "../lib/logger";
import * as schema from "./schema";

export const sql = postgres(env.DATABASE_URL, {
  max: 10,
  idle_timeout: 20,
});

export const db = drizzle(sql, { schema });

export async function waitForConnection(retries = 3, delay = 2000) {
  for (let i = 0; i < retries; i++) {
    try {
      await sql`SELECT 1`;
      logger.info("Database connected");
      return;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.warn(`Database connection attempt ${i + 1}/${retries} failed`, {
        error: message,
      });
      if (i < retries - 1) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw new Error("Failed to connect to database after retries");
}

export async function disconnect() {
  await sql.end();
  logger.info("Database disconnected");
}
