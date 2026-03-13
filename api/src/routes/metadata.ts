import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { sql } from "../db";
import type { AppEnv } from "../lib/types";

const app = new OpenAPIHono<AppEnv>();

// --- Schemas ---

const ColumnSchema = z.object({
  name: z.string(),
  type: z.string(),
  nullable: z.boolean(),
  defaultValue: z.string().nullable(),
});

const ForeignKeySchema = z.object({
  column: z.string(),
  referencedTable: z.string(),
  referencedColumn: z.string(),
});

const IndexSchema = z.object({
  name: z.string(),
  columns: z.array(z.string()),
  unique: z.boolean(),
  primary: z.boolean(),
});

const TableSchema = z.object({
  name: z.string(),
  columns: z.array(ColumnSchema),
  foreignKeys: z.array(ForeignKeySchema),
  indexes: z.array(IndexSchema),
  rowCount: z.number(),
});

const MetadataSchema = z.object({
  database: z.string(),
  schema: z.string(),
  tables: z.array(TableSchema),
  version: z.string(),
});

// --- Route ---

const metadataRoute = createRoute({
  method: "get",
  path: "/metadata",
  tags: ["System"],
  responses: {
    200: {
      description: "Database metadata",
      content: { "application/json": { schema: MetadataSchema } },
    },
  },
});

// --- Handler ---

app.openapi(metadataRoute, async (c) => {
  // Get database name, version, and current schema
  const [{ current_database, version, current_schema }] = await sql`
    SELECT current_database()::text, version()::text, current_schema()::text
  `;

  // Get all user tables
  const tables = await sql`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
    ORDER BY table_name
  `;

  const result = [];

  for (const { table_name } of tables) {
    // Columns
    const columns = await sql`
      SELECT
        column_name,
        data_type,
        udt_name,
        is_nullable,
        column_default,
        character_maximum_length,
        numeric_precision
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = ${table_name}
      ORDER BY ordinal_position
    `;

    // Foreign keys
    const foreignKeys = await sql`
      SELECT
        kcu.column_name,
        ccu.table_name AS referenced_table,
        ccu.column_name AS referenced_column
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      JOIN information_schema.constraint_column_usage ccu
        ON tc.constraint_name = ccu.constraint_name
        AND tc.table_schema = ccu.table_schema
      WHERE tc.table_name = ${table_name}
        AND tc.table_schema = 'public'
        AND tc.constraint_type = 'FOREIGN KEY'
    `;

    // Indexes
    const indexes = await sql`
      SELECT
        i.relname AS index_name,
        ix.indisunique AS is_unique,
        ix.indisprimary AS is_primary,
        array_agg(a.attname ORDER BY array_position(ix.indkey, a.attnum)) AS columns
      FROM pg_index ix
      JOIN pg_class t ON t.oid = ix.indrelid
      JOIN pg_class i ON i.oid = ix.indexrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(ix.indkey)
      WHERE t.relname = ${table_name}
        AND n.nspname = 'public'
      GROUP BY i.relname, ix.indisunique, ix.indisprimary
      ORDER BY i.relname
    `;

    // Row count (estimate from pg_stat for speed, exact for small tables)
    const [{ estimate }] = await sql`
      SELECT reltuples::bigint AS estimate
      FROM pg_class
      WHERE relname = ${table_name}
    `;

    // Use exact count for small tables or if stats haven't been gathered
    let rowCount = Number(estimate);
    if (rowCount < 0 || rowCount < 10000) {
      const [{ count }] = await sql`
        SELECT count(*)::int AS count FROM ${sql(table_name)}
      `;
      rowCount = count;
    }

    result.push({
      name: table_name,
      columns: columns.map((col) => ({
        name: col.column_name,
        type: formatType(col),
        nullable: col.is_nullable === "YES",
        defaultValue: col.column_default,
      })),
      foreignKeys: foreignKeys.map((fk) => ({
        column: fk.column_name,
        referencedTable: fk.referenced_table,
        referencedColumn: fk.referenced_column,
      })),
      indexes: indexes.map((idx) => ({
        name: idx.index_name,
        columns: idx.columns,
        unique: idx.is_unique,
        primary: idx.is_primary,
      })),
      rowCount,
    });
  }

  return c.json(
    {
      database: current_database,
      schema: current_schema,
      tables: result,
      version,
    },
    200,
  );
});

function formatType(col: Record<string, unknown>): string {
  const udt = String(col.udt_name);
  const maxLen = col.character_maximum_length;
  const precision = col.numeric_precision;

  if (maxLen) return `${udt}(${maxLen})`;
  if (udt === "numeric" && precision) return `numeric(${precision})`;
  return udt;
}

export default app;
