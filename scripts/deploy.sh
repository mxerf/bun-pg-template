#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
COMPOSE="docker compose -f docker-compose.prod.yml"

cd "$ROOT_DIR"

# --- Parse flags ---
FRESH=false
DATA_FILE=""
NO_CONFIRM=false

while [[ $# -gt 0 ]]; do
  case $1 in
    --fresh)   FRESH=true; shift ;;
    --data)    DATA_FILE="$2"; shift 2 ;;
    --no-confirm) NO_CONFIRM=true; shift ;;
    *) echo "Unknown flag: $1"; exit 1 ;;
  esac
done

# --- Validate .env ---
if [ ! -f .env ]; then
  echo "Error: .env not found. Run 'bun run init' first."
  exit 1
fi

set -a; source .env; set +a

if [ "${POSTGRES_PASSWORD}" = "changeme" ]; then
  echo "Error: POSTGRES_PASSWORD is still 'changeme'. Run 'bun run init' to generate secure credentials."
  exit 1
fi

# --- Fresh deploy ---
if [ "$FRESH" = true ]; then
  echo "WARNING: --fresh will destroy all data!"

  # Auto-backup if DB is running
  if $COMPOSE ps db --status running 2>/dev/null | grep -q "running"; then
    echo "Creating backup before fresh deploy..."
    $COMPOSE exec backup-cron /backup/backup.sh 2>/dev/null || echo "Backup skipped (backup service not available)"
  fi

  if [ "$NO_CONFIRM" != true ]; then
    read -p "This will delete all data. Continue? [y/N] " confirm
    if [ "$confirm" != "y" ] && [ "$confirm" != "Y" ]; then
      echo "Aborted."
      exit 0
    fi
  fi

  echo "Tearing down with volumes..."
  $COMPOSE down -v
else
  $COMPOSE down 2>/dev/null || true
fi

# --- Build and start ---
echo "Building and starting services..."
$COMPOSE up -d --build

# --- Wait for healthy ---
echo "Waiting for services to be healthy..."
TIMEOUT=60
ELAPSED=0
until $COMPOSE exec api wget --spider -q http://localhost:3000/health 2>/dev/null; do
  if [ $ELAPSED -ge $TIMEOUT ]; then
    echo "Error: API did not become healthy within ${TIMEOUT}s"
    $COMPOSE logs api --tail 20
    exit 1
  fi
  sleep 2
  ELAPSED=$((ELAPSED + 2))
done
echo "API is healthy."

# --- Migrate ---
echo "Running migrations..."
$COMPOSE exec api bun run drizzle-kit migrate 2>/dev/null || echo "No migrations to apply"

# --- Import data ---
if [ -n "$DATA_FILE" ]; then
  echo "Importing data from ${DATA_FILE}..."
  bun run scripts/import.ts "$DATA_FILE"
fi

# --- Status ---
echo ""
echo "Deploy complete!"
echo "API: http://127.0.0.1:${API_PORT:-3000}"
echo "Health: http://127.0.0.1:${API_PORT:-3000}/health"
echo "Docs: http://127.0.0.1:${API_PORT:-3000}/docs"
$COMPOSE ps
