#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ ! -f .env.release ]; then
  umask 077
  for name in SECRET_KEY DB_PASSWORD S3_SECRET_KEY; do
    echo "$name=$(openssl rand -hex 32)"
  done > .env.release
  echo DEMO_MODE=True >> .env.release
fi
exec docker compose --env-file .env.release -f docker-compose.prod.yml "$@"
