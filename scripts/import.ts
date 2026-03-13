import { readFileSync } from "fs";
import { join } from "path";
import * as XLSX from "xlsx";

// Usage: bun scripts/import.ts <path-to-file.xlsx>
// Customize this script for your data model.

const file = process.argv[2];

if (!file) {
  console.error("Usage: bun scripts/import.ts <path-to-file.xlsx>");
  process.exit(1);
}

const filePath = file.startsWith("/") ? file : join(process.cwd(), file);

console.log(`Reading: ${filePath}`);

const workbook = XLSX.readFile(filePath);
const sheetName = workbook.SheetNames[0];
const sheet = workbook.Sheets[sheetName];
const rows = XLSX.utils.sheet_to_json(sheet) as Record<string, unknown>[];

console.log(`Found ${rows.length} rows in sheet "${sheetName}"`);

// --- Customize below ---
// Example: insert rows into the database
//
// import { db } from "../api/src/db";
// import { items } from "../api/src/db/schema";
//
// for (const row of rows) {
//   await db.insert(items).values({
//     name: String(row["Name"] || row["name"]),
//   });
// }

console.log("Import template ready. Edit scripts/import.ts to map your data.");
console.log("Sample row:", JSON.stringify(rows[0], null, 2));
