import { readFileSync, writeFileSync, existsSync } from "fs";
import { join } from "path";

const ROOT = join(import.meta.dir, "..");
const ENV_EXAMPLE = join(ROOT, ".env.example");
const ENV_FILE = join(ROOT, ".env");

function generateHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function main() {
  if (existsSync(ENV_FILE)) {
    console.log(".env already exists. Delete it first to regenerate.");
    return;
  }

  let env = readFileSync(ENV_EXAMPLE, "utf-8");

  const pgPassword = generateHex(32);
  const apiKey = generateHex(32);

  const pgUser = env.match(/POSTGRES_USER=(.*)/)?.[1] || "app";
  const pgDb = env.match(/POSTGRES_DB=(.*)/)?.[1] || "app_db";
  const pgHost = env.match(/POSTGRES_HOST=(.*)/)?.[1] || "localhost";
  const pgPort = env.match(/POSTGRES_PORT=(.*)/)?.[1] || "6432";
  const databaseUrl = `postgresql://${pgUser}:${pgPassword}@${pgHost}:${pgPort}/${pgDb}`;

  env = env.replace(
    /POSTGRES_PASSWORD=.*/,
    `POSTGRES_PASSWORD=${pgPassword}`,
  );
  env = env.replace(/API_KEY=.*/, `API_KEY=${apiKey}`);
  env = env.replace(/DATABASE_URL=.*/, `DATABASE_URL=${databaseUrl}`);

  writeFileSync(ENV_FILE, env);

  console.log(".env created with generated credentials:");
  console.log(`  POSTGRES_PASSWORD: ${pgPassword.slice(0, 8)}...`);
  console.log(`  API_KEY:           ${apiKey.slice(0, 8)}...`);
  console.log(`  DATABASE_URL:      postgresql://${pgUser}:***@${pgHost}:${pgPort}/${pgDb}`);

  console.log("\nInstalling dependencies...");

  const rootCode = await Bun.spawn(["bun", "install"], {
    cwd: ROOT,
    stdout: "inherit",
    stderr: "inherit",
  }).exited;

  if (rootCode !== 0) {
    console.error(`bun install (root) failed with exit code ${rootCode}`);
    process.exit(1);
  }

  const apiCode = await Bun.spawn(["bun", "install"], {
    cwd: join(ROOT, "api"),
    stdout: "inherit",
    stderr: "inherit",
  }).exited;

  if (apiCode !== 0) {
    console.error(`bun install (api) failed with exit code ${apiCode}`);
    process.exit(1);
  }

  console.log("\nDone! Next steps:");
  console.log("  1. Review .env and adjust if needed");
  console.log("  2. Run: bun run dev");
}

main().catch(console.error);
