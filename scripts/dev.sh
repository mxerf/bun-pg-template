#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

cd "$ROOT_DIR"

if [ ! -f .env ]; then
  echo "Error: .env not found. Run 'bun run init' first."
  exit 1
fi

set -a; source .env; set +a

echo "Starting database..."
docker compose up -d db

echo "Waiting for database to be ready..."
until docker compose exec db pg_isready -U "${POSTGRES_USER:-app}" -d "${POSTGRES_DB:-app_db}" > /dev/null 2>&1; do
  sleep 1
done
echo "Database is ready."

echo "Running migrations..."
cd api && bun run drizzle-kit migrate 2>/dev/null || echo "No migrations to run (run 'bun run generate' first)"

echo "Starting API with hot reload..."
exec bun --watch src/index.ts
