#!/usr/bin/env bash
# Keep the Mandala Engine server up around the clock.
# Restarts automatically on crash or exit, with a short backoff.
#
# Usage:
#   ADMIN_PASSWORD=your-secret ./server/run-24x7.sh
#
# Env:
#   ADMIN_PASSWORD  admin panel password (unset = admin locked, site still runs)
#   PORT            listen port (default 4000)
#   PSG_DB          sqlite file location (default server/data/psg.sqlite)
#
# For a true system service, install scripts/mandala-engine.service instead.
set -u

cd "$(dirname "$0")"

BACKOFF=1
while true; do
  echo "[24x7] $(date -u +%FT%TZ) starting server…"
  bun run index.ts
  CODE=$?
  if [ "$CODE" -eq 0 ]; then
    echo "[24x7] server exited cleanly; restarting in ${BACKOFF}s"
  else
    echo "[24x7] server exited with code $CODE; restarting in ${BACKOFF}s"
  fi
  sleep "$BACKOFF"
  # Cap the backoff at 30s so a flapping server still recovers quickly.
  BACKOFF=$(( BACKOFF < 30 ? BACKOFF * 2 : 30 ))
done