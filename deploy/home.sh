#!/usr/bin/env bash
# Copy this code to your server and restart the app there. Usage: npm run deploy:home -- user@host
set -euo pipefail
cd "$(dirname "$0")/.."
host=${1:-$(cat .env.home-host 2>/dev/null || true)}
[[ -n $host ]] || { echo "Usage: npm run deploy:home -- user@host (or put user@host in .env.home-host)" >&2; exit 1; }
rsync -az --delete --exclude node_modules --exclude dist --exclude .git --exclude .vercel --exclude '.env*' ./ "$host:apps/body-as-a-temple/"
ssh "$host" 'cd ~/apps/body-as-a-temple/deploy && docker compose up -d --build --wait && docker image prune -f --filter label=app=body-as-a-temple >/dev/null && docker compose ps --format "{{.Name}} {{.Status}}"'
